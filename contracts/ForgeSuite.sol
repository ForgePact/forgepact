// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

/// @title ForgeSuite companions — invoice, retainer, certificate, reputation
/// @notice Four small contracts that sit next to the original ForgePact
///         escrow without modifying it:
///         - ForgeInvoice: a freelancer issues an on-chain invoice and
///           shares a link; whoever opens it pays straight into a real
///           ForgePact escrow agreement (this contract acts as buyer proxy
///           and forwards approve/refund/withdraw rights to the payer).
///         - ForgeRetainer: recurring payments funded up front, claimed
///           period by period.
///         - ForgeCertificate: ERC-721 proof-of-completion for settled
///           agreements, metadata generated on-chain.
///         - ForgeReputation: a transparent score computed from live
///           escrow state, formula documented in the contract.

interface IForgePact {
    function createAgreement(
        address seller, string calldata title, string calldata description,
        string[] calldata milestoneTitles, uint256[] calldata amounts,
        uint64[] calldata deadlines, uint64[] calldata reviewPeriods
    ) external returns (uint256);
    function fundAgreement(uint256 id) external payable;
    function approveMilestone(uint256 id, uint256 index) external;
    function refundMilestone(uint256 id, uint256 index) external;
    function withdraw() external returns (uint256);
    function getAgreement(uint256 id) external view returns (
        address buyer, address seller, string memory title, string memory description,
        uint256 totalAmount, uint64 createdAt, uint8 status, uint256 milestoneCount
    );
    function getMilestones(uint256 id) external view returns (
        string[] memory titles, uint256[] memory amounts, uint64[] memory deadlines,
        uint64[] memory reviewPeriods, uint64[] memory deliveredAts,
        uint8[] memory states, string[] memory notes
    );
    function getUserAgreements(address user) external view returns (uint256[] memory, uint256[] memory);
    function withdrawable(address) external view returns (uint256);
}

contract ForgeInvoice {
    IForgePact public immutable escrow;

    struct Invoice {
        address seller;
        string title;
        string description;
        uint256 amount;
        uint64 deadline;
        uint64 reviewPeriod;
        uint64 createdAt;
        address payer; // zero until paid
        uint256 agreementId; // ForgePact agreement created on payment
        bool paid;
        bool cancelled;
    }

    Invoice[] private _invoices;
    mapping(address => uint256[]) private _bySeller;

    event InvoiceCreated(uint256 indexed id, address indexed seller, string title, uint256 amount);
    event InvoicePaid(uint256 indexed id, address indexed payer, uint256 agreementId, uint256 amount);
    event InvoiceCancelled(uint256 indexed id);

    constructor(address _escrow) {
        escrow = IForgePact(_escrow);
    }

    function invoiceCount() external view returns (uint256) {
        return _invoices.length;
    }

    function getInvoice(uint256 id) external view returns (Invoice memory) {
        require(id < _invoices.length, "invoice does not exist");
        return _invoices[id];
    }

    function invoicesOf(address seller) external view returns (uint256[] memory) {
        return _bySeller[seller];
    }

    /// @notice Issue an invoice. Share the link `#/invoice/<id>`; the payer
    ///         funds a one-milestone escrow agreement for exactly `amount`.
    function createInvoice(
        string calldata title,
        string calldata description,
        uint256 amount,
        uint64 deadline,
        uint64 reviewPeriod
    ) external returns (uint256 id) {
        require(bytes(title).length > 0 && bytes(title).length <= 120, "title length");
        require(bytes(description).length <= 1000, "description too long");
        require(amount > 0, "amount is zero");
        require(deadline > block.timestamp, "deadline in the past");
        require(reviewPeriod >= 60 && reviewPeriod <= 90 days, "review period out of range");
        id = _invoices.length;
        _invoices.push(Invoice({
            seller: msg.sender, title: title, description: description,
            amount: amount, deadline: deadline, reviewPeriod: reviewPeriod,
            createdAt: uint64(block.timestamp), payer: address(0),
            agreementId: 0, paid: false, cancelled: false
        }));
        _bySeller[msg.sender].push(id);
        emit InvoiceCreated(id, msg.sender, title, amount);
    }

    function cancelInvoice(uint256 id) external {
        Invoice storage inv = _get(id);
        require(msg.sender == inv.seller, "only seller can cancel");
        require(!inv.paid && !inv.cancelled, "invoice not open");
        inv.cancelled = true;
        emit InvoiceCancelled(id);
    }

    /// @notice Pay the invoice: creates + funds the escrow agreement in one
    ///         transaction. The payer keeps buyer rights through this
    ///         contract (approve / refund / withdraw forwarding below).
    function payInvoice(uint256 id) external payable returns (uint256 agreementId) {
        Invoice storage inv = _get(id);
        require(!inv.paid && !inv.cancelled, "invoice not open");
        require(msg.sender != inv.seller, "seller cannot pay own invoice");
        require(msg.value == inv.amount, "pay exact amount");
        require(inv.deadline > block.timestamp, "invoice deadline passed");
        string[] memory titles = new string[](1);
        titles[0] = inv.title;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = inv.amount;
        uint64[] memory deadlines = new uint64[](1);
        deadlines[0] = inv.deadline;
        uint64[] memory reviews = new uint64[](1);
        reviews[0] = inv.reviewPeriod;
        agreementId = escrow.createAgreement(inv.seller, inv.title, inv.description, titles, amounts, deadlines, reviews);
        escrow.fundAgreement{value: msg.value}(agreementId);
        inv.payer = msg.sender;
        inv.agreementId = agreementId;
        inv.paid = true;
        emit InvoicePaid(id, msg.sender, agreementId, msg.value);
    }

    /// @notice Payer approves delivery (forwarded to the escrow).
    function approveInvoice(uint256 id) external {
        Invoice storage inv = _get(id);
        require(inv.paid && msg.sender == inv.payer, "only payer can approve");
        escrow.approveMilestone(inv.agreementId, 0);
    }

    /// @notice Payer refunds after the deadline if never delivered.
    function refundInvoice(uint256 id) external {
        Invoice storage inv = _get(id);
        require(inv.paid && msg.sender == inv.payer, "only payer can refund");
        escrow.refundMilestone(inv.agreementId, 0);
    }

    /// @notice Pull any refund credited to this proxy out to the payer.
    function withdrawRefund(uint256 id) external returns (uint256 amount) {
        Invoice storage inv = _get(id);
        require(inv.paid && msg.sender == inv.payer, "only payer can withdraw");
        amount = escrow.withdraw();
        (bool ok, ) = msg.sender.call{value: amount}("");
        require(ok, "transfer failed");
    }

    function _get(uint256 id) internal view returns (Invoice storage) {
        require(id < _invoices.length, "invoice does not exist");
        return _invoices[id];
    }

    receive() external payable {} // escrow withdraw lands here, forwarded out
}

/// @notice Recurring retainer: buyer funds all periods up front, seller
///         claims each period as it elapses. Buyer can cancel future
///         (not-yet-due) periods and reclaim them; due periods stay
///         claimable by the seller. Pull payment for refunds.
contract ForgeRetainer {
    struct Retainer {
        address buyer;
        address seller;
        string title;
        uint256 amountPerPeriod;
        uint64 periodSeconds;
        uint32 periods;
        uint32 claimed;
        uint64 startAt;
        bool cancelled;
        uint32 claimableCap; // periods seller may still claim after cancel
    }

    Retainer[] private _retainers;
    mapping(address => uint256) public withdrawable;
    mapping(address => uint256[]) private _byBuyer;
    mapping(address => uint256[]) private _bySeller;

    event RetainerCreated(uint256 indexed id, address indexed buyer, address indexed seller, uint256 amountPerPeriod, uint32 periods);
    event PeriodClaimed(uint256 indexed id, uint32 period, uint256 amount);
    event RetainerCancelled(uint256 indexed id, uint256 refunded);
    event Withdrawal(address indexed user, uint256 amount);

    uint256 private _lock = 1;
    modifier nonReentrant() {
        require(_lock == 1, "reentrant call");
        _lock = 2;
        _;
        _lock = 1;
    }

    function retainerCount() external view returns (uint256) {
        return _retainers.length;
    }

    function getRetainer(uint256 id) external view returns (Retainer memory) {
        require(id < _retainers.length, "retainer does not exist");
        return _retainers[id];
    }

    function retainersOf(address user) external view returns (uint256[] memory asBuyer, uint256[] memory asSeller) {
        return (_byBuyer[user], _bySeller[user]);
    }

    function duePeriods(uint256 id) public view returns (uint32) {
        Retainer storage r = _get(id);
        uint256 elapsed = (block.timestamp - r.startAt) / r.periodSeconds;
        uint32 due = elapsed >= r.periods ? r.periods : uint32(elapsed);
        if (r.cancelled && due > r.claimableCap) due = r.claimableCap;
        return due;
    }

    function createRetainer(
        address seller,
        string calldata title,
        uint256 amountPerPeriod,
        uint64 periodSeconds,
        uint32 periods
    ) external payable returns (uint256 id) {
        require(seller != address(0) && seller != msg.sender, "invalid seller");
        require(bytes(title).length > 0 && bytes(title).length <= 120, "title length");
        require(amountPerPeriod > 0, "amount is zero");
        require(periodSeconds >= 60 && periodSeconds <= 366 days, "period out of range");
        require(periods >= 1 && periods <= 120, "periods out of range");
        require(msg.value == amountPerPeriod * periods, "fund exact total");
        id = _retainers.length;
        _retainers.push(Retainer({
            buyer: msg.sender, seller: seller, title: title,
            amountPerPeriod: amountPerPeriod, periodSeconds: periodSeconds,
            periods: periods, claimed: 0, startAt: uint64(block.timestamp),
            cancelled: false, claimableCap: periods
        }));
        _byBuyer[msg.sender].push(id);
        _bySeller[seller].push(id);
        emit RetainerCreated(id, msg.sender, seller, amountPerPeriod, periods);
    }

    /// @notice Claim every period that has elapsed and not yet been claimed.
    function claim(uint256 id) external nonReentrant returns (uint256 amount) {
        Retainer storage r = _get(id);
        require(msg.sender == r.seller, "only seller can claim");
        uint32 due = duePeriods(id);
        require(due > r.claimed, "no period due yet");
        uint32 count = due - r.claimed;
        r.claimed = due;
        amount = r.amountPerPeriod * count;
        (bool ok, ) = msg.sender.call{value: amount}("");
        require(ok, "transfer failed");
        emit PeriodClaimed(id, due, amount);
    }

    /// @notice Buyer cancels: not-yet-due periods refund to buyer's pull
    ///         balance; already-due periods remain claimable by seller.
    function cancel(uint256 id) external {
        Retainer storage r = _get(id);
        require(msg.sender == r.buyer, "only buyer can cancel");
        require(!r.cancelled, "already cancelled");
        uint32 due = duePeriods(id);
        r.cancelled = true;
        r.claimableCap = due;
        uint256 refund = r.amountPerPeriod * (r.periods - due);
        withdrawable[r.buyer] += refund;
        emit RetainerCancelled(id, refund);
    }

    function withdraw() external nonReentrant returns (uint256 amount) {
        amount = withdrawable[msg.sender];
        require(amount > 0, "nothing to withdraw");
        withdrawable[msg.sender] = 0;
        (bool ok, ) = msg.sender.call{value: amount}("");
        require(ok, "transfer failed");
        emit Withdrawal(msg.sender, amount);
    }

    function _get(uint256 id) internal view returns (Retainer storage) {
        require(id < _retainers.length, "retainer does not exist");
        return _retainers[id];
    }

    receive() external payable {
        revert("use createRetainer()");
    }
}

/// @notice ERC-721 proof-of-completion. Buyer or seller of a settled
///         ForgePact agreement can mint one certificate per agreement;
///         metadata is generated on-chain from the agreement itself.
contract ForgeCertificate {
    string public constant name = "ForgePact Certificate";
    string public constant symbol = "FPCT";
    IForgePact public immutable escrow;

    uint256 public totalSupply;
    mapping(uint256 => address) private _ownerOf;
    mapping(address => uint256) public balanceOf;
    mapping(uint256 => address) public getApproved;
    mapping(uint256 => uint256) public agreementOf; // tokenId -> agreementId
    mapping(uint256 => mapping(address => bool)) public mintedFor;

    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId);
    event CertificateMinted(uint256 indexed tokenId, uint256 indexed agreementId, address indexed minter);

    constructor(address _escrow) {
        escrow = IForgePact(_escrow);
    }

    function ownerOf(uint256 tokenId) public view returns (address) {
        address owner = _ownerOf[tokenId];
        require(owner != address(0), "token does not exist");
        return owner;
    }

    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return interfaceId == 0x01ffc9a7 || interfaceId == 0x80ac58cd || interfaceId == 0x5b5e139f;
    }

    function mintCertificate(uint256 agreementId) external returns (uint256 tokenId) {
        (address buyer, address seller, , , , , uint8 status, ) = escrow.getAgreement(agreementId);
        require(status == 2 || status == 3, "agreement not settled"); // Completed or Closed
        require(msg.sender == buyer || msg.sender == seller, "only buyer or seller");
        require(!mintedFor[agreementId][msg.sender], "already minted");
        mintedFor[agreementId][msg.sender] = true;
        tokenId = ++totalSupply;
        _ownerOf[tokenId] = msg.sender;
        balanceOf[msg.sender] += 1;
        agreementOf[tokenId] = agreementId;
        emit Transfer(address(0), msg.sender, tokenId);
        emit CertificateMinted(tokenId, agreementId, msg.sender);
    }

    function approve(address to, uint256 tokenId) external {
        address owner = ownerOf(tokenId);
        require(msg.sender == owner, "only owner can approve");
        getApproved[tokenId] = to;
        emit Approval(owner, to, tokenId);
    }

    function transferFrom(address from, address to, uint256 tokenId) external {
        require(ownerOf(tokenId) == from, "from is not owner");
        require(msg.sender == from || msg.sender == getApproved[tokenId], "not authorized");
        require(to != address(0), "transfer to zero");
        getApproved[tokenId] = address(0);
        balanceOf[from] -= 1;
        balanceOf[to] += 1;
        _ownerOf[tokenId] = to;
        emit Transfer(from, to, tokenId);
    }

    function tokenURI(uint256 tokenId) external view returns (string memory) {
        ownerOf(tokenId);
        uint256 agreementId = agreementOf[tokenId];
        (, , string memory title, , uint256 total, , uint8 status, uint256 milestones) =
            escrow.getAgreement(agreementId);
        string memory statusText = status == 2 ? "Completed" : "Closed";
        return string(abi.encodePacked(
            'data:application/json;utf8,{"name":"ForgePact Certificate #', _toString(tokenId),
            '","description":"Proof of a settled milestone escrow agreement on LitVM LiteForge testnet.",',
            '"attributes":[',
            '{"trait_type":"Agreement","value":', _toString(agreementId), '},',
            '{"trait_type":"Title","value":"', title, '"},',
            '{"trait_type":"Status","value":"', statusText, '"},',
            '{"trait_type":"Milestones","value":', _toString(milestones), '},',
            '{"trait_type":"Total wei","value":', _toString(total), '}',
            ']}'
        ));
    }

    function _toString(uint256 value) internal pure returns (string memory) {
        if (value == 0) return "0";
        uint256 temp = value;
        uint256 digits = 0;
        while (temp != 0) { digits++; temp /= 10; }
        bytes memory buffer = new bytes(digits);
        while (value != 0) {
            buffer[--digits] = bytes1(uint8(48 + (value % 10)));
            value /= 10;
        }
        return string(buffer);
    }
}

/// @notice Transparent reputation from live escrow state. Formula:
///         +25 per completed agreement as seller, +10 per released
///         milestone as seller, -15 per refunded milestone as seller,
///         +5 per released milestone as buyer (paid for delivered work),
///         floored at 0. Read-only; anyone can recompute it from the
///         same public state.
contract ForgeReputation {
    IForgePact public immutable escrow;

    constructor(address _escrow) {
        escrow = IForgePact(_escrow);
    }

    function score(address user) external view returns (
        uint256 reputation,
        uint256 completedAsSeller,
        uint256 releasedAsSeller,
        uint256 refundedAsSeller,
        uint256 releasedAsBuyer,
        uint256 agreementsAsBuyer,
        uint256 agreementsAsSeller,
        uint256 volumeAsSeller
    ) {
        (uint256[] memory asBuyer, uint256[] memory asSeller) = escrow.getUserAgreements(user);
        agreementsAsBuyer = asBuyer.length;
        agreementsAsSeller = asSeller.length;
        int256 total = 0;
        for (uint256 i = 0; i < asSeller.length; i++) {
            (, , , , uint256 amount, , uint8 status, ) = escrow.getAgreement(asSeller[i]);
            if (status == 2) { completedAsSeller++; total += 25; }
            if (status == 1 || status == 2 || status == 3) volumeAsSeller += amount;
            (, uint256[] memory amounts, , , , uint8[] memory states, ) = escrow.getMilestones(asSeller[i]);
            for (uint256 j = 0; j < states.length; j++) {
                if (states[j] == 2) { releasedAsSeller++; total += 10; }
                if (states[j] == 3) { refundedAsSeller++; total -= 15; }
                amounts; // silence unused warning path
            }
        }
        for (uint256 i = 0; i < asBuyer.length; i++) {
            (, , , , , uint8[] memory states, ) = escrow.getMilestones(asBuyer[i]);
            for (uint256 j = 0; j < states.length; j++) {
                if (states[j] == 2) { releasedAsBuyer++; total += 5; }
            }
        }
        reputation = total > 0 ? uint256(total) : 0;
    }
}
