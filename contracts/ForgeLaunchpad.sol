// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

/// @title ForgeLaunchpad — permissionless token launches on LitVM LiteForge
/// @notice Anyone can launch a fixed-supply ERC-20 and, in the same
///         transaction, seed its first ForgeDEX pair against WzkLTC so it
///         is tradeable immediately. No owner, no launch fee, no vetting:
///         launched tokens are unaudited testnet assets created by
///         strangers and can be worthless or malicious. Do your own
///         research; nothing here is financial advice.

interface IERC20Launch {
    function balanceOf(address) external view returns (uint256);
    function transfer(address, uint256) external returns (bool);
}

interface IWzkLTCLaunch is IERC20Launch {
    function deposit() external payable;
}

interface IForgeFactory {
    function createPair(address, address) external returns (address);
    function getPair(address, address) external view returns (address);
}

interface IForgePair {
    function mint(address) external returns (uint256);
}

/// @notice Fixed-supply ERC-20 created by the launchpad. No mint after
///         construction, no owner, no taxes, no blacklist.
contract ForgeLaunchToken {
    string public name;
    string public symbol;
    uint8 public constant decimals = 18;
    uint256 public totalSupply;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    constructor(string memory _name, string memory _symbol, uint256 supply, address recipient) {
        name = _name;
        symbol = _symbol;
        totalSupply = supply;
        balanceOf[recipient] = supply;
        emit Transfer(address(0), recipient, supply);
    }

    function transfer(address to, uint256 value) external returns (bool) {
        _transfer(msg.sender, to, value);
        return true;
    }

    function approve(address spender, uint256 value) external returns (bool) {
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        require(allowed >= value, "allowance too low");
        if (allowed != type(uint256).max) allowance[from][msg.sender] = allowed - value;
        _transfer(from, to, value);
        return true;
    }

    function _transfer(address from, address to, uint256 value) internal {
        require(to != address(0), "transfer to zero");
        require(balanceOf[from] >= value, "balance too low");
        balanceOf[from] -= value;
        balanceOf[to] += value;
        emit Transfer(from, to, value);
    }
}

contract ForgeLaunchpad {
    address public immutable factory;
    address public immutable WETH; // WzkLTC

    struct Launch {
        address token;
        address creator;
        string name;
        string symbol;
        uint256 supply;
        string description;
        address pair; // ForgeDEX pair vs WzkLTC, zero if not seeded
        uint64 createdAt;
    }

    Launch[] private _launches;
    mapping(address => uint256) public launchIdOf; // token -> id + 1

    event TokenLaunched(uint256 indexed id, address indexed token, address indexed creator, string name, string symbol, uint256 supply, address pair);

    constructor(address _factory, address _weth) {
        factory = _factory;
        WETH = _weth;
    }

    function launchCount() external view returns (uint256) {
        return _launches.length;
    }

    function getLaunch(uint256 id) external view returns (Launch memory) {
        require(id < _launches.length, "launch does not exist");
        return _launches[id];
    }

    function _validate(string calldata name, string calldata symbol, uint256 supply, string calldata description) internal pure {
        require(bytes(name).length > 0 && bytes(name).length <= 64, "name length");
        require(bytes(symbol).length > 0 && bytes(symbol).length <= 12, "symbol length");
        require(supply > 0, "supply is zero");
        require(bytes(description).length <= 500, "description too long");
    }

    /// @notice Launch a token; full supply goes to the creator.
    function launch(
        string calldata name,
        string calldata symbol,
        uint256 supply,
        string calldata description
    ) external returns (uint256 id, address token) {
        _validate(name, symbol, supply, description);
        token = address(new ForgeLaunchToken(name, symbol, supply, msg.sender));
        id = _record(token, name, symbol, supply, description, address(0));
    }

    /// @notice Launch and seed the first DEX pair in one transaction.
    ///         `tokenForLP` of the supply plus all attached zkLTC become
    ///         the initial liquidity; LP tokens go to the creator, the
    ///         remaining supply goes to the creator too.
    function launchAndSeed(
        string calldata name,
        string calldata symbol,
        uint256 supply,
        string calldata description,
        uint256 tokenForLP
    ) external payable returns (uint256 id, address token, address pair) {
        _validate(name, symbol, supply, description);
        require(msg.value > 0, "seed zkLTC required");
        require(tokenForLP > 0 && tokenForLP < supply, "tokenForLP out of range");
        token = address(new ForgeLaunchToken(name, symbol, supply, address(this)));
        pair = IForgeFactory(factory).createPair(token, WETH);
        IWzkLTCLaunch(WETH).deposit{value: msg.value}();
        require(IERC20Launch(token).transfer(pair, tokenForLP), "token seed failed");
        require(IERC20Launch(WETH).transfer(pair, msg.value), "WzkLTC seed failed");
        IForgePair(pair).mint(msg.sender);
        require(IERC20Launch(token).transfer(msg.sender, supply - tokenForLP), "supply transfer failed");
        id = _record(token, name, symbol, supply, description, pair);
    }

    function _record(
        address token,
        string calldata name,
        string calldata symbol,
        uint256 supply,
        string calldata description,
        address pair
    ) internal returns (uint256 id) {
        id = _launches.length;
        _launches.push(Launch({
            token: token,
            creator: msg.sender,
            name: name,
            symbol: symbol,
            supply: supply,
            description: description,
            pair: pair,
            createdAt: uint64(block.timestamp)
        }));
        launchIdOf[token] = id + 1;
        emit TokenLaunched(id, token, msg.sender, name, symbol, supply, pair);
    }
}
