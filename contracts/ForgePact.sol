// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

/// @title ForgePact
/// @notice Milestone escrow for work agreements on LitVM.
///
///         A buyer and a seller agree on a set of milestones. The buyer
///         locks the full amount in this contract. The seller marks each
///         milestone delivered; the buyer approves it and the payment is
///         released. If the buyer goes quiet, the seller can claim after
///         the review period. If a milestone is never delivered by its
///         deadline, the buyer can take that portion back.
///
///         There is no owner and no admin key. Nobody — including whoever
///         deployed this contract — can move escrowed funds outside the
///         rules above. Released money is credited to a withdrawable
///         balance (pull payment), so a receiver that rejects transfers
///         can never block an agreement.
contract ForgePact {
    enum MilestoneState {
        Pending,    // funded, not yet delivered
        Delivered,  // seller says done, waiting on buyer or review clock
        Released,   // paid to seller
        Refunded    // returned to buyer
    }

    enum AgreementStatus {
        Created,    // exists, not yet funded
        Active,     // funded, work in progress
        Completed,  // every milestone released to the seller
        Closed,     // every milestone settled, at least one refunded
        Cancelled   // cancelled by buyer before funding
    }

    struct Milestone {
        string title;
        uint256 amount;
        uint64 deadline;
        uint64 reviewPeriod;
        uint64 deliveredAt;
        MilestoneState state;
        string deliveryNote;
    }

    struct Agreement {
        address buyer;
        address seller;
        string title;
        string description;
        uint256 totalAmount;
        uint64 createdAt;
        AgreementStatus status;
        Milestone[] milestones;
    }

    uint256 public constant MAX_MILESTONES = 20;
    uint64 public constant MIN_REVIEW_PERIOD = 60; // seconds; testnet-friendly floor
    uint64 public constant MAX_REVIEW_PERIOD = 90 days;

    Agreement[] private _agreements;
    mapping(address => uint256[]) private _buyerAgreements;
    mapping(address => uint256[]) private _sellerAgreements;

    /// @notice Pull-payment balances: released/refunded money waiting here.
    mapping(address => uint256) public withdrawable;

    // Platform statistics, maintained incrementally so the dashboard
    // reads real numbers in one call.
    uint256 public totalVolume;          // lifetime zkLTC funded into escrow
    uint256 public totalReleased;        // lifetime paid to sellers
    uint256 public totalRefunded;        // lifetime returned to buyers
    uint256 public milestonesCompleted;  // milestones released
    uint256 public activeAgreements;     // funded and not fully settled

    event AgreementCreated(uint256 indexed id, address indexed buyer, address indexed seller, string title, uint256 totalAmount, uint256 milestoneCount);
    event AgreementFunded(uint256 indexed id, address indexed buyer, uint256 amount);
    event AgreementCancelled(uint256 indexed id);
    event MilestoneDelivered(uint256 indexed id, uint256 indexed milestone, string note);
    event MilestoneApproved(uint256 indexed id, uint256 indexed milestone, uint256 amount);
    event MilestoneClaimed(uint256 indexed id, uint256 indexed milestone, uint256 amount);
    event MilestoneRefunded(uint256 indexed id, uint256 indexed milestone, uint256 amount);
    event Withdrawal(address indexed user, uint256 amount);

    uint256 private _lock = 1;
    modifier nonReentrant() {
        require(_lock == 1, "reentrant call");
        _lock = 2;
        _;
        _lock = 1;
    }

    // ------------------------------------------------------------------
    // Create + fund
    // ------------------------------------------------------------------

    /// @notice Create an agreement with predefined milestones. Funding is a
    ///         separate step so the seller can inspect the terms first.
    function createAgreement(
        address seller,
        string calldata title,
        string calldata description,
        string[] calldata milestoneTitles,
        uint256[] calldata amounts,
        uint64[] calldata deadlines,
        uint64[] calldata reviewPeriods
    ) external returns (uint256 id) {
        require(seller != address(0), "seller is zero address");
        require(seller != msg.sender, "buyer and seller must differ");
        require(bytes(title).length > 0 && bytes(title).length <= 120, "title length");
        require(bytes(description).length <= 1000, "description too long");
        uint256 count = milestoneTitles.length;
        require(count >= 1 && count <= MAX_MILESTONES, "milestone count");
        require(amounts.length == count && deadlines.length == count && reviewPeriods.length == count, "array length mismatch");

        id = _agreements.length;
        Agreement storage a = _agreements.push();
        a.buyer = msg.sender;
        a.seller = seller;
        a.title = title;
        a.description = description;
        a.createdAt = uint64(block.timestamp);
        a.status = AgreementStatus.Created;

        uint256 total = 0;
        for (uint256 i = 0; i < count; i++) {
            require(bytes(milestoneTitles[i]).length > 0 && bytes(milestoneTitles[i]).length <= 120, "milestone title length");
            require(amounts[i] > 0, "milestone amount is zero");
            require(deadlines[i] > block.timestamp, "deadline in the past");
            require(reviewPeriods[i] >= MIN_REVIEW_PERIOD && reviewPeriods[i] <= MAX_REVIEW_PERIOD, "review period out of range");
            total += amounts[i];
            a.milestones.push(Milestone({
                title: milestoneTitles[i],
                amount: amounts[i],
                deadline: deadlines[i],
                reviewPeriod: reviewPeriods[i],
                deliveredAt: 0,
                state: MilestoneState.Pending,
                deliveryNote: ""
            }));
        }
        a.totalAmount = total;

        _buyerAgreements[msg.sender].push(id);
        _sellerAgreements[seller].push(id);
        emit AgreementCreated(id, msg.sender, seller, title, total, count);
    }

    /// @notice Lock the full agreement amount in escrow. Exact amount only —
    ///         no partial funding, no overpayment to account for.
    function fundAgreement(uint256 id) external payable {
        Agreement storage a = _get(id);
        require(msg.sender == a.buyer, "only buyer can fund");
        require(a.status == AgreementStatus.Created, "not awaiting funding");
        require(msg.value == a.totalAmount, "fund exact total");
        a.status = AgreementStatus.Active;
        totalVolume += msg.value;
        activeAgreements += 1;
        emit AgreementFunded(id, msg.sender, msg.value);
    }

    /// @notice Buyer may cancel before funding. Once funded, the money only
    ///         moves by the milestone rules.
    function cancelAgreement(uint256 id) external {
        Agreement storage a = _get(id);
        require(msg.sender == a.buyer, "only buyer can cancel");
        require(a.status == AgreementStatus.Created, "already funded");
        a.status = AgreementStatus.Cancelled;
        emit AgreementCancelled(id);
    }

    // ------------------------------------------------------------------
    // Milestone lifecycle
    // ------------------------------------------------------------------

    /// @notice Seller marks a milestone delivered, with a note pointing at
    ///         the work (a link, a commit hash, a file reference).
    function markDelivered(uint256 id, uint256 index, string calldata note) external {
        Agreement storage a = _get(id);
        require(msg.sender == a.seller, "only seller can deliver");
        require(a.status == AgreementStatus.Active, "agreement not active");
        Milestone storage m = _milestone(a, index);
        require(m.state == MilestoneState.Pending, "milestone not pending");
        require(bytes(note).length <= 500, "note too long");
        m.state = MilestoneState.Delivered;
        m.deliveredAt = uint64(block.timestamp);
        m.deliveryNote = note;
        emit MilestoneDelivered(id, index, note);
    }

    /// @notice Buyer approves a delivered milestone; payment is credited to
    ///         the seller's withdrawable balance.
    function approveMilestone(uint256 id, uint256 index) external {
        Agreement storage a = _get(id);
        require(msg.sender == a.buyer, "only buyer can approve");
        Milestone storage m = _milestone(a, index);
        require(m.state == MilestoneState.Delivered, "milestone not delivered");
        _release(a, id, index, m);
        emit MilestoneApproved(id, index, m.amount);
    }

    /// @notice If the buyer stays silent past the review period, the seller
    ///         claims the payment directly. Delivered work cannot be held
    ///         hostage by an absent client.
    function claimMilestone(uint256 id, uint256 index) external {
        Agreement storage a = _get(id);
        require(msg.sender == a.seller, "only seller can claim");
        Milestone storage m = _milestone(a, index);
        require(m.state == MilestoneState.Delivered, "milestone not delivered");
        require(block.timestamp >= uint256(m.deliveredAt) + m.reviewPeriod, "review period not over");
        _release(a, id, index, m);
        emit MilestoneClaimed(id, index, m.amount);
    }

    /// @notice Buyer reclaims a milestone that was never delivered by its
    ///         deadline. A delivered milestone can never be refunded.
    function refundMilestone(uint256 id, uint256 index) external {
        Agreement storage a = _get(id);
        require(msg.sender == a.buyer, "only buyer can refund");
        require(a.status == AgreementStatus.Active, "agreement not active");
        Milestone storage m = _milestone(a, index);
        require(m.state == MilestoneState.Pending, "milestone already delivered or settled");
        require(block.timestamp > m.deadline, "deadline not passed");
        m.state = MilestoneState.Refunded;
        withdrawable[a.buyer] += m.amount;
        totalRefunded += m.amount;
        emit MilestoneRefunded(id, index, m.amount);
        _settleCheck(a);
    }

    /// @notice Withdraw everything credited to you.
    function withdraw() external nonReentrant returns (uint256 amount) {
        amount = withdrawable[msg.sender];
        require(amount > 0, "nothing to withdraw");
        withdrawable[msg.sender] = 0;
        (bool ok, ) = msg.sender.call{value: amount}("");
        require(ok, "transfer failed");
        emit Withdrawal(msg.sender, amount);
    }

    // ------------------------------------------------------------------
    // Views
    // ------------------------------------------------------------------

    function agreementCount() external view returns (uint256) {
        return _agreements.length;
    }

    function getAgreement(uint256 id)
        external
        view
        returns (
            address buyer,
            address seller,
            string memory title,
            string memory description,
            uint256 totalAmount,
            uint64 createdAt,
            AgreementStatus status,
            uint256 milestoneCount
        )
    {
        Agreement storage a = _get(id);
        return (a.buyer, a.seller, a.title, a.description, a.totalAmount, a.createdAt, a.status, a.milestones.length);
    }

    function getMilestone(uint256 id, uint256 index)
        external
        view
        returns (
            string memory title,
            uint256 amount,
            uint64 deadline,
            uint64 reviewPeriod,
            uint64 deliveredAt,
            MilestoneState state,
            string memory deliveryNote
        )
    {
        Milestone storage m = _milestone(_get(id), index);
        return (m.title, m.amount, m.deadline, m.reviewPeriod, m.deliveredAt, m.state, m.deliveryNote);
    }

    /// @notice All milestones of an agreement as parallel arrays, for the UI.
    function getMilestones(uint256 id)
        external
        view
        returns (
            string[] memory titles,
            uint256[] memory amounts,
            uint64[] memory deadlines,
            uint64[] memory reviewPeriods,
            uint64[] memory deliveredAts,
            MilestoneState[] memory states,
            string[] memory notes
        )
    {
        Agreement storage a = _get(id);
        uint256 n = a.milestones.length;
        titles = new string[](n);
        amounts = new uint256[](n);
        deadlines = new uint64[](n);
        reviewPeriods = new uint64[](n);
        deliveredAts = new uint64[](n);
        states = new MilestoneState[](n);
        notes = new string[](n);
        for (uint256 i = 0; i < n; i++) {
            Milestone storage m = a.milestones[i];
            titles[i] = m.title;
            amounts[i] = m.amount;
            deadlines[i] = m.deadline;
            reviewPeriods[i] = m.reviewPeriod;
            deliveredAts[i] = m.deliveredAt;
            states[i] = m.state;
            notes[i] = m.deliveryNote;
        }
    }

    function getUserAgreements(address user)
        external
        view
        returns (uint256[] memory asBuyer, uint256[] memory asSeller)
    {
        return (_buyerAgreements[user], _sellerAgreements[user]);
    }

    function stats()
        external
        view
        returns (
            uint256 agreements,
            uint256 active,
            uint256 volume,
            uint256 released,
            uint256 refunded,
            uint256 completedMilestones
        )
    {
        return (_agreements.length, activeAgreements, totalVolume, totalReleased, totalRefunded, milestonesCompleted);
    }

    /// @notice zkLTC currently locked in unsettled milestones.
    function totalEscrowed() external view returns (uint256) {
        return totalVolume - totalReleased - totalRefunded;
    }

    // ------------------------------------------------------------------
    // Internals
    // ------------------------------------------------------------------

    function _get(uint256 id) internal view returns (Agreement storage) {
        require(id < _agreements.length, "agreement does not exist");
        return _agreements[id];
    }

    function _milestone(Agreement storage a, uint256 index) internal view returns (Milestone storage) {
        require(index < a.milestones.length, "milestone does not exist");
        return a.milestones[index];
    }

    function _release(Agreement storage a, uint256 id, uint256 index, Milestone storage m) internal {
        m.state = MilestoneState.Released;
        withdrawable[a.seller] += m.amount;
        totalReleased += m.amount;
        milestonesCompleted += 1;
        _settleCheck(a);
        // id/index used by callers' events; referenced to keep signature clear
        (id, index);
    }

    /// @dev When every milestone is settled the agreement closes: Completed
    ///      if the seller was paid for all of them, Closed otherwise.
    function _settleCheck(Agreement storage a) internal {
        bool allReleased = true;
        for (uint256 i = 0; i < a.milestones.length; i++) {
            MilestoneState s = a.milestones[i].state;
            if (s == MilestoneState.Pending || s == MilestoneState.Delivered) return;
            if (s == MilestoneState.Refunded) allReleased = false;
        }
        a.status = allReleased ? AgreementStatus.Completed : AgreementStatus.Closed;
        activeAgreements -= 1;
    }

    /// @notice No plain transfers: money only enters through fundAgreement,
    ///         so accounting can never drift.
    receive() external payable {
        revert("use fundAgreement()");
    }
}
