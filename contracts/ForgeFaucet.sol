// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

/// @title ForgeFaucet — zkLTC testnet faucet + daily check-in streaks
/// @notice Companion to ForgePact on LitVM LiteForge. Two simple mechanics:
///         1. Faucet: claim 0.01 zkLTC once per 24 hours per address.
///         2. Daily check-in: check in once per day; a 7-day streak earns a
///            0.1 zkLTC bonus, then the streak resets to day 1.
///
/// @dev What counts as a "day": a rolling 24-hour window, not a calendar
///      day. A new check-in unlocks 20 hours after the previous one (so a
///      slightly earlier routine never punishes you), and the streak
///      survives as long as you check in within 48 hours of the previous
///      check-in. Miss that window and the streak resets to day 1.
///
///      The pool is funded by the project (refilled from the official
///      LiteForge faucet) and anyone may top it up. There is deliberately
///      no owner and no withdrawal function: zkLTC that enters the pool can
///      only leave through the claim rules below. Claims revert when the
///      pool cannot cover them — the UI shows the live pool balance and
///      points to the official faucet when it runs dry.
///
///      Testnet only. Per-address cooldowns cannot stop multi-wallet
///      (Sybil) claims; that is accepted for a testnet faucet and stated
///      openly in the docs.
contract ForgeFaucet {
    uint256 public constant FAUCET_AMOUNT = 0.01 ether; // zkLTC, 18 decimals
    uint256 public constant FAUCET_COOLDOWN = 24 hours;
    uint256 public constant STREAK_BONUS = 0.1 ether;
    uint256 public constant STREAK_TARGET = 7;
    uint256 public constant CHECKIN_UNLOCK = 20 hours; // earliest next check-in
    uint256 public constant CHECKIN_WINDOW = 48 hours; // streak survives within this
    uint256 public constant POINTS_PER_CHECKIN = 10;

    struct User {
        uint64 lastClaimAt;    // last faucet claim
        uint64 lastCheckInAt;  // last daily check-in
        uint32 streak;         // current consecutive-day streak (0-6; resets after bonus)
        uint32 totalCheckIns;
        uint32 points;
        uint256 totalClaimed;  // faucet + bonus, lifetime
    }

    mapping(address => User) public users;

    uint256 public totalFaucetClaims;
    uint256 public totalCheckIns;
    uint256 public totalBonusesPaid;
    uint256 public totalPaidOut;

    uint256 private _lock = 1;
    modifier nonReentrant() {
        require(_lock == 1, "reentrant call");
        _lock = 2;
        _;
        _lock = 1;
    }

    event FaucetClaimed(address indexed user, uint256 amount, uint64 nextClaimAt);
    event CheckedIn(address indexed user, uint32 streak, uint32 points, uint64 nextCheckInAt);
    event StreakBonusClaimed(address indexed user, uint256 amount);
    event PoolFunded(address indexed from, uint256 amount, uint256 poolBalance);

    /// @notice Anyone may refill the pool. Funds can only leave via claims.
    receive() external payable {
        emit PoolFunded(msg.sender, msg.value, address(this).balance);
    }

    function fundPool() external payable {
        require(msg.value > 0, "send zkLTC to fund");
        emit PoolFunded(msg.sender, msg.value, address(this).balance);
    }

    function poolBalance() external view returns (uint256) {
        return address(this).balance;
    }

    /// @notice Claim 0.01 zkLTC, once per 24 hours per address.
    function claimFaucet() external nonReentrant {
        User storage u = users[msg.sender];
        require(
            u.lastClaimAt == 0 || block.timestamp >= uint256(u.lastClaimAt) + FAUCET_COOLDOWN,
            "faucet cooldown: one claim per 24 hours"
        );
        require(address(this).balance >= FAUCET_AMOUNT, "pool empty: use the official faucet");
        u.lastClaimAt = uint64(block.timestamp);
        u.totalClaimed += FAUCET_AMOUNT;
        totalFaucetClaims += 1;
        totalPaidOut += FAUCET_AMOUNT;
        emit FaucetClaimed(msg.sender, FAUCET_AMOUNT, uint64(block.timestamp + FAUCET_COOLDOWN));
        (bool ok, ) = msg.sender.call{value: FAUCET_AMOUNT}("");
        require(ok, "transfer failed");
    }

    /// @notice Daily check-in. Day 7 of a streak pays the 0.1 zkLTC bonus
    ///         (if the pool covers it) and resets the streak to start over.
    ///         If the pool cannot cover the bonus, the check-in still counts
    ///         and the streak stays at 7 so the bonus can be claimed later
    ///         via claimStreakBonus() once the pool is refilled.
    function checkIn() external nonReentrant {
        User storage u = users[msg.sender];
        uint256 nowTs = block.timestamp;
        if (u.lastCheckInAt != 0) {
            require(nowTs >= uint256(u.lastCheckInAt) + CHECKIN_UNLOCK, "already checked in today");
            if (nowTs > uint256(u.lastCheckInAt) + CHECKIN_WINDOW && u.streak < STREAK_TARGET) {
                u.streak = 0; // missed a day: streak resets
            }
        }
        if (u.streak < STREAK_TARGET) {
            u.streak += 1;
        }
        u.lastCheckInAt = uint64(nowTs);
        u.totalCheckIns += 1;
        u.points += uint32(POINTS_PER_CHECKIN);
        totalCheckIns += 1;
        emit CheckedIn(msg.sender, u.streak, u.points, uint64(nowTs + CHECKIN_UNLOCK));

        if (u.streak == STREAK_TARGET && address(this).balance >= STREAK_BONUS) {
            _payBonus(u);
        }
    }

    /// @notice Claim a completed 7-day streak bonus that could not be paid
    ///         at check-in time because the pool was short.
    function claimStreakBonus() external nonReentrant {
        User storage u = users[msg.sender];
        require(u.streak == STREAK_TARGET, "no completed streak to claim");
        require(address(this).balance >= STREAK_BONUS, "pool cannot cover the bonus yet");
        _payBonus(u);
    }

    function _payBonus(User storage u) internal {
        u.streak = 0; // reset: next check-in starts day 1 again
        u.totalClaimed += STREAK_BONUS;
        totalBonusesPaid += 1;
        totalPaidOut += STREAK_BONUS;
        emit StreakBonusClaimed(msg.sender, STREAK_BONUS);
        (bool ok, ) = msg.sender.call{value: STREAK_BONUS}("");
        require(ok, "transfer failed");
    }

    /// @notice Everything the UI needs for one user, in one call.
    function userState(address who) external view returns (
        uint64 lastClaimAt,
        uint64 nextClaimAt,
        uint64 lastCheckInAt,
        uint64 nextCheckInAt,
        uint32 streak,
        uint32 totalCheckIns_,
        uint32 points,
        uint256 totalClaimed,
        bool bonusReady
    ) {
        User storage u = users[who];
        lastClaimAt = u.lastClaimAt;
        nextClaimAt = u.lastClaimAt == 0 ? 0 : u.lastClaimAt + uint64(FAUCET_COOLDOWN);
        lastCheckInAt = u.lastCheckInAt;
        nextCheckInAt = u.lastCheckInAt == 0 ? 0 : u.lastCheckInAt + uint64(CHECKIN_UNLOCK);
        streak = u.streak;
        totalCheckIns_ = u.totalCheckIns;
        points = u.points;
        totalClaimed = u.totalClaimed;
        bonusReady = u.streak == STREAK_TARGET;
    }
}
