// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

/// @title ForgeEscrowV2 — companion escrow for the ForgePact suite
/// @notice The original ForgePact escrow (native zkLTC, no owner) stays
///         untouched and verified. This companion adds what it cannot do:
///         ERC-20 denominated agreements (Forge Token, launchpad tokens,
///         any ERC-20), team split payments (a released milestone divides
///         automatically across recipients by basis points), and optional
///         dispute resolution by an arbiter both sides choose up front.
///         Same rules otherwise: exact funding, pull payment, seller claim
///         after the review period, buyer refund after the deadline for
///         undelivered milestones, no owner and no admin key.

interface IERC20Escrow {
    function transfer(address, uint256) external returns (bool);
    function transferFrom(address, address, uint256) external returns (bool);
    function balanceOf(address) external view returns (uint256);
}

contract ForgeEscrowV2 {
    enum MilestoneState { Pending, Delivered, Released, Refunded, Disputed }
    enum AgreementStatus { Created, Active, Completed, Closed, Cancelled }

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
        address token; // address(0) = native zkLTC
        address arbiter; // address(0) = no dispute resolution
        string title;
        string description;
        uint256 totalAmount;
        uint64 createdAt;
        AgreementStatus status;
        Milestone[] milestones;
        address[] splitRecipients; // empty = 100% to seller
        uint16[] splitBps; // must sum to 10000 when present
    }

    uint256 public constant MAX_MILESTONES = 20;
    uint256 public constant MAX_SPLITS = 10;
    uint64 public constant MIN_REVIEW_PERIOD = 60;
    uint64 public constant MAX_REVIEW_PERIOD = 90 days;

    Agreement[] private _agreements;
    mapping(address => uint256[]) private _buyerAgreements;
    mapping(address => uint256[]) private _sellerAgreements;

    mapping(address => uint256) public withdrawableNative;
    mapping(address => mapping(address => uint256)) public withdrawableToken;

    uint256 public activeAgreements;
    uint256 public milestonesCompleted;
    uint256 public disputesOpened;
    uint256 public disputesResolved;

    event AgreementCreated(uint256 indexed id, address indexed buyer, address indexed seller, address token, address arbiter, string title, uint256 totalAmount);
    event AgreementFunded(uint256 indexed id, uint256 amount);
    event AgreementCancelled(uint256 indexed id);
    event MilestoneDelivered(uint256 indexed id, uint256 indexed milestone, string note);
    event MilestoneApproved(uint256 indexed id, uint256 indexed milestone, uint256 amount);
    event MilestoneClaimed(uint256 indexed id, uint256 indexed milestone, uint256 amount);
    event MilestoneRefunded(uint256 indexed id, uint256 indexed milestone, uint256 amount);
    event DisputeOpened(uint256 indexed id, uint256 indexed milestone, address indexed openedBy);
    event DisputeResolved(uint256 indexed id, uint256 indexed milestone, bool releasedToSeller, uint256 amount);
    event Withdrawal(address indexed user, address indexed token, uint256 amount);

    uint256 private _lock = 1;
    modifier nonReentrant() {
        require(_lock == 1, "reentrant call");
        _lock = 2;
        _;
        _lock = 1;
    }

    function createAgreement(
        address seller,
        address token,
        address arbiter,
        string calldata title,
        string calldata description,
        string[] calldata milestoneTitles,
        uint256[] calldata amounts,
        uint64[] calldata deadlines,
        uint64[] calldata reviewPeriods,
        address[] calldata splitRecipients,
        uint16[] calldata splitBps
    ) external returns (uint256 id) {
        require(seller != address(0) && seller != msg.sender, "invalid seller");
        require(arbiter != msg.sender && arbiter != seller, "arbiter must be neutral");
        require(bytes(title).length > 0 && bytes(title).length <= 120, "title length");
        require(bytes(description).length <= 1000, "description too long");
        uint256 count = milestoneTitles.length;
        require(count >= 1 && count <= MAX_MILESTONES, "milestone count");
        require(amounts.length == count && deadlines.length == count && reviewPeriods.length == count, "array length mismatch");
        require(splitRecipients.length == splitBps.length, "split length mismatch");
        require(splitRecipients.length <= MAX_SPLITS, "too many splits");
        if (splitRecipients.length > 0) {
            uint256 sum = 0;
            for (uint256 i = 0; i < splitRecipients.length; i++) {
                require(splitRecipients[i] != address(0), "split recipient zero");
                require(splitBps[i] > 0, "split bps zero");
                sum += splitBps[i];
            }
            require(sum == 10000, "split bps must sum to 10000");
        }

        id = _agreements.length;
        Agreement storage a = _agreements.push();
        a.buyer = msg.sender;
        a.seller = seller;
        a.token = token;
        a.arbiter = arbiter;
        a.title = title;
        a.description = description;
        a.createdAt = uint64(block.timestamp);
        a.status = AgreementStatus.Created;
        for (uint256 i = 0; i < splitRecipients.length; i++) {
            a.splitRecipients.push(splitRecipients[i]);
            a.splitBps.push(splitBps[i]);
        }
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
        emit AgreementCreated(id, msg.sender, seller, token, arbiter, title, total);
    }

    /// @notice Fund exactly the total: native zkLTC via msg.value, or ERC-20
    ///         via transferFrom (approve this contract first).
    function fundAgreement(uint256 id) external payable nonReentrant {
        Agreement storage a = _get(id);
        require(msg.sender == a.buyer, "only buyer can fund");
        require(a.status == AgreementStatus.Created, "not awaiting funding");
        a.status = AgreementStatus.Active;
        activeAgreements += 1;
        if (a.token == address(0)) {
            require(msg.value == a.totalAmount, "fund exact total");
        } else {
            require(msg.value == 0, "token agreement takes no native");
            uint256 before = IERC20Escrow(a.token).balanceOf(address(this));
            require(IERC20Escrow(a.token).transferFrom(msg.sender, address(this), a.totalAmount), "token funding failed");
            require(IERC20Escrow(a.token).balanceOf(address(this)) - before == a.totalAmount, "fee-on-transfer tokens unsupported");
        }
        emit AgreementFunded(id, a.totalAmount);
    }

    function cancelAgreement(uint256 id) external {
        Agreement storage a = _get(id);
        require(msg.sender == a.buyer, "only buyer can cancel");
        require(a.status == AgreementStatus.Created, "already funded");
        a.status = AgreementStatus.Cancelled;
        emit AgreementCancelled(id);
    }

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

    function approveMilestone(uint256 id, uint256 index) external {
        Agreement storage a = _get(id);
        require(msg.sender == a.buyer, "only buyer can approve");
        Milestone storage m = _milestone(a, index);
        require(m.state == MilestoneState.Delivered, "milestone not delivered");
        _release(a, m);
        emit MilestoneApproved(id, index, m.amount);
        _settleCheck(a);
    }

    function claimMilestone(uint256 id, uint256 index) external {
        Agreement storage a = _get(id);
        require(msg.sender == a.seller, "only seller can claim");
        Milestone storage m = _milestone(a, index);
        require(m.state == MilestoneState.Delivered, "milestone not delivered");
        require(block.timestamp >= uint256(m.deliveredAt) + m.reviewPeriod, "review period not over");
        _release(a, m);
        emit MilestoneClaimed(id, index, m.amount);
        _settleCheck(a);
    }

    function refundMilestone(uint256 id, uint256 index) external {
        Agreement storage a = _get(id);
        require(msg.sender == a.buyer, "only buyer can refund");
        require(a.status == AgreementStatus.Active, "agreement not active");
        Milestone storage m = _milestone(a, index);
        require(m.state == MilestoneState.Pending, "milestone already delivered or settled");
        require(block.timestamp > m.deadline, "deadline not passed");
        m.state = MilestoneState.Refunded;
        _credit(a, a.buyer, m.amount);
        emit MilestoneRefunded(id, index, m.amount);
        _settleCheck(a);
    }

    /// @notice Either side can dispute a delivered milestone when an arbiter
    ///         was agreed up front. While disputed, approve/claim are frozen.
    function openDispute(uint256 id, uint256 index) external {
        Agreement storage a = _get(id);
        require(msg.sender == a.buyer || msg.sender == a.seller, "only buyer or seller");
        require(a.arbiter != address(0), "no arbiter agreed");
        Milestone storage m = _milestone(a, index);
        require(m.state == MilestoneState.Delivered, "milestone not delivered");
        m.state = MilestoneState.Disputed;
        disputesOpened += 1;
        emit DisputeOpened(id, index, msg.sender);
    }

    /// @notice The agreed arbiter decides: release (with splits) or refund.
    function resolveDispute(uint256 id, uint256 index, bool releaseToSeller) external {
        Agreement storage a = _get(id);
        require(msg.sender == a.arbiter, "only arbiter can resolve");
        Milestone storage m = _milestone(a, index);
        require(m.state == MilestoneState.Disputed, "milestone not disputed");
        disputesResolved += 1;
        if (releaseToSeller) {
            _release(a, m);
        } else {
            m.state = MilestoneState.Refunded;
            _credit(a, a.buyer, m.amount);
        }
        emit DisputeResolved(id, index, releaseToSeller, m.amount);
        _settleCheck(a);
    }

    function withdraw() external nonReentrant returns (uint256 amount) {
        amount = withdrawableNative[msg.sender];
        require(amount > 0, "nothing to withdraw");
        withdrawableNative[msg.sender] = 0;
        (bool ok, ) = msg.sender.call{value: amount}("");
        require(ok, "transfer failed");
        emit Withdrawal(msg.sender, address(0), amount);
    }

    function withdrawToken(address token) external nonReentrant returns (uint256 amount) {
        require(token != address(0), "use withdraw()");
        amount = withdrawableToken[token][msg.sender];
        require(amount > 0, "nothing to withdraw");
        withdrawableToken[token][msg.sender] = 0;
        require(IERC20Escrow(token).transfer(msg.sender, amount), "token transfer failed");
        emit Withdrawal(msg.sender, token, amount);
    }

    // --- views ---
    function agreementCount() external view returns (uint256) {
        return _agreements.length;
    }

    function getAgreement(uint256 id) external view returns (
        address buyer, address seller, address token, address arbiter,
        string memory title, string memory description,
        uint256 totalAmount, uint64 createdAt, AgreementStatus status, uint256 milestoneCount
    ) {
        Agreement storage a = _get(id);
        return (a.buyer, a.seller, a.token, a.arbiter, a.title, a.description,
                a.totalAmount, a.createdAt, a.status, a.milestones.length);
    }

    function getMilestones(uint256 id) external view returns (
        string[] memory titles, uint256[] memory amounts, uint64[] memory deadlines,
        uint64[] memory reviewPeriods, uint64[] memory deliveredAts,
        MilestoneState[] memory states, string[] memory notes
    ) {
        Agreement storage a = _get(id);
        uint256 n = a.milestones.length;
        titles = new string[](n); amounts = new uint256[](n); deadlines = new uint64[](n);
        reviewPeriods = new uint64[](n); deliveredAts = new uint64[](n);
        states = new MilestoneState[](n); notes = new string[](n);
        for (uint256 i = 0; i < n; i++) {
            Milestone storage m = a.milestones[i];
            titles[i] = m.title; amounts[i] = m.amount; deadlines[i] = m.deadline;
            reviewPeriods[i] = m.reviewPeriod; deliveredAts[i] = m.deliveredAt;
            states[i] = m.state; notes[i] = m.deliveryNote;
        }
    }

    function getSplits(uint256 id) external view returns (address[] memory recipients, uint16[] memory bps) {
        Agreement storage a = _get(id);
        return (a.splitRecipients, a.splitBps);
    }

    function getUserAgreements(address user) external view returns (uint256[] memory asBuyer, uint256[] memory asSeller) {
        return (_buyerAgreements[user], _sellerAgreements[user]);
    }

    function stats() external view returns (uint256 agreements, uint256 active, uint256 completed, uint256 opened, uint256 resolved) {
        return (_agreements.length, activeAgreements, milestonesCompleted, disputesOpened, disputesResolved);
    }

    // --- internals ---
    function _get(uint256 id) internal view returns (Agreement storage) {
        require(id < _agreements.length, "agreement does not exist");
        return _agreements[id];
    }

    function _milestone(Agreement storage a, uint256 index) internal view returns (Milestone storage) {
        require(index < a.milestones.length, "milestone does not exist");
        return a.milestones[index];
    }

    function _credit(Agreement storage a, address to, uint256 amount) internal {
        if (a.token == address(0)) withdrawableNative[to] += amount;
        else withdrawableToken[a.token][to] += amount;
    }

    /// @dev Release with team splits; rounding dust goes to the first
    ///      recipient so the full milestone amount is always credited.
    function _release(Agreement storage a, Milestone storage m) internal {
        m.state = MilestoneState.Released;
        milestonesCompleted += 1;
        if (a.splitRecipients.length == 0) {
            _credit(a, a.seller, m.amount);
            return;
        }
        uint256 distributed = 0;
        for (uint256 i = 1; i < a.splitRecipients.length; i++) {
            uint256 share = (m.amount * a.splitBps[i]) / 10000;
            distributed += share;
            _credit(a, a.splitRecipients[i], share);
        }
        _credit(a, a.splitRecipients[0], m.amount - distributed);
    }

    function _settleCheck(Agreement storage a) internal {
        bool allReleased = true;
        for (uint256 i = 0; i < a.milestones.length; i++) {
            MilestoneState s = a.milestones[i].state;
            if (s == MilestoneState.Pending || s == MilestoneState.Delivered || s == MilestoneState.Disputed) return;
            if (s == MilestoneState.Refunded) allReleased = false;
        }
        a.status = allReleased ? AgreementStatus.Completed : AgreementStatus.Closed;
        activeAgreements -= 1;
    }

    receive() external payable {
        revert("use fundAgreement()");
    }
}
