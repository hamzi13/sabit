// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.24;

/// @title Sabit
/// @notice Records sealed stock predictions and verifies when tipsters reveal them.
contract Sabit {
    enum Direction {
        UP,
        DOWN
    }

    struct Tipster {
        string name;
        bool isAI;
        bool registered;
    }

    struct Call {
        address tipster;
        string stock;
        bytes32 commitHash;
        uint64 sealedAt;
        uint64 deadline;
        uint64 revealDeadline;
        bool revealed;
        Direction direction;
        uint16 targetBps;
    }

    error NotRegistered();
    error SlotTaken();
    error TooEarly();
    error WindowClosed();
    error HashMismatch();
    error NotTipster();
    error AlreadyRevealed();
    error BadInput();
    /// @notice The ticker must have 1 to 10 uppercase ASCII letters or digits.
    error BadStock();
    /// @notice The display name fails the length or character rules.
    error BadName();
    /// @notice Another wallet already has this name, ignoring letter case.
    error NameTaken();
    /// @notice The call's deadline is more than seven days from this block.
    error BadDeadline();

    /// @notice Records a wallet's current display name and AI flag after registration or an update.
    /// @param tipster The wallet that registered the profile.
    /// @param name The display name as supplied by the wallet.
    /// @param isAI Whether the wallet identifies as an AI tipster.
    event TipsterRegistered(address indexed tipster, string name, bool isAI);
    event CallSealed(
        uint256 indexed callId,
        address indexed tipster,
        string stock,
        bytes32 commitHash,
        uint64 deadline,
        uint64 revealDeadline
    );
    event CallRevealed(
        uint256 indexed callId,
        address indexed tipster,
        Direction direction,
        uint16 targetBps
    );

    /// @notice The fixed number of seconds added to each call's deadline for reveals.
    uint64 public immutable revealWindow;

    /// @notice The maximum number of seconds between a seal and its call deadline.
    uint64 public constant MAX_DEADLINE_AHEAD = 7 days;

    /// @notice Each wallet's current name, AI flag and registration status.
    mapping(address tipster => Tipster profile) public tipsters;

    /// @dev Maps the hash of a lowercase name to the wallet currently using it.
    mapping(bytes32 => address) private nameOwner;
    Call[] private _calls;
    mapping(address tipster => uint256[] callIds) private _tipsterCallIds;
    mapping(bytes32 dayKey => bool taken) private _usedSlots;

    /// @notice Sets the reveal window once when the contract is deployed.
    /// @param revealWindowSeconds Seconds between a call's deadline and the last allowed reveal.
    constructor(uint64 revealWindowSeconds) {
        revealWindow = revealWindowSeconds;
    }

    /// @notice Registers or updates the sender's profile and releases their old name when renamed.
    /// @dev Names are unique across wallets, ignoring letter case. The original spelling is saved for display.
    /// @param name A 1 to 32 character name using ASCII letters, digits, spaces, hyphens, underscores or periods.
    /// The first and last characters must be something other than a space.
    /// @param isAI Whether the sender identifies as an AI tipster.
    function register(string calldata name, bool isAI) external {
        (bytes32 key, bool valid) = _nameKey(name);
        if (!valid) revert BadName();
        address owner = nameOwner[key];
        if (owner != address(0) && owner != msg.sender) revert NameTaken();

        Tipster storage profile = tipsters[msg.sender];
        if (profile.registered) {
            (bytes32 oldKey,) = _nameKey(profile.name);
            if (oldKey != key) delete nameOwner[oldKey];
        }
        nameOwner[key] = msg.sender;
        tipsters[msg.sender] = Tipster({name: name, isAI: isAI, registered: true});
        emit TipsterRegistered(msg.sender, name, isAI);
    }

    /// @notice Checks if a name meets the format rules and is available to claim.
    /// @param name The display name to check, ignoring letter case.
    /// @return available True if the name is valid and no wallet uses it.
    function isNameAvailable(string calldata name) external view returns (bool available) {
        (bytes32 key, bool valid) = _nameKey(name);
        return valid && nameOwner[key] == address(0);
    }

    /// @notice Looks up the wallet using a display name, ignoring letter case.
    /// @param name The display name to look up.
    /// @return owner The wallet using the name, or the zero address if the name is invalid or available.
    function ownerOfName(string calldata name) external view returns (address owner) {
        (bytes32 key, bool valid) = _nameKey(name);
        return valid ? nameOwner[key] : address(0);
    }

    /// @notice Saves a public stock ticker and a hash of the sender's hidden prediction.
    /// @dev Each wallet can seal once per stock ticker and UTC day of the deadline.
    /// @param stock A ticker of 1 to 10 uppercase ASCII letters or digits, such as OGDC.
    /// @param commitHash The hash produced by computeCommitHash.
    /// @param deadline Unix timestamp in seconds, between 60 seconds and seven days after this block, inclusive.
    /// @return callId The new call's ID, starting at zero.
    function sealCall(string calldata stock, bytes32 commitHash, uint64 deadline) external returns (uint256 callId) {
        if (!tipsters[msg.sender].registered) revert NotRegistered();
        _checkStock(stock);
        if (deadline > block.timestamp + MAX_DEADLINE_AHEAD) revert BadDeadline();

        uint256 revealDeadline = uint256(deadline) + revealWindow;
        if (deadline < block.timestamp + 60 || revealDeadline > type(uint64).max) revert BadInput();

        bytes32 dayKey = keccak256(abi.encode(msg.sender, stock, deadline / 1 days));
        if (_usedSlots[dayKey]) revert SlotTaken();
        _usedSlots[dayKey] = true;

        callId = _calls.length;
        Call storage prediction = _calls.push();
        prediction.tipster = msg.sender;
        prediction.stock = stock;
        prediction.commitHash = commitHash;
        prediction.sealedAt = uint64(block.timestamp);
        prediction.deadline = deadline;
        prediction.revealDeadline = uint64(revealDeadline);
        _tipsterCallIds[msg.sender].push(callId);

        emit CallSealed(callId, msg.sender, stock, commitHash, deadline, uint64(revealDeadline));
    }

    /// @notice Opens the sender's sealed call from its deadline through its reveal deadline, inclusive.
    /// @param callId The ID assigned when the call was sealed.
    /// @param direction The predicted direction, UP or DOWN.
    /// @param targetBps The predicted move in basis points, where 500 represents 5 percent.
    /// @param salt The secret 32-byte value used to compute the original hash.
    function revealCall(uint256 callId, Direction direction, uint16 targetBps, bytes32 salt) external {
        Call storage prediction = _getCall(callId);
        if (prediction.tipster != msg.sender) revert NotTipster();
        if (prediction.revealed) revert AlreadyRevealed();
        if (block.timestamp < prediction.deadline) revert TooEarly();
        if (block.timestamp > prediction.revealDeadline) revert WindowClosed();
        if (computeCommitHash(prediction.stock, direction, targetBps, salt, msg.sender) != prediction.commitHash) {
            revert HashMismatch();
        }

        prediction.direction = direction;
        prediction.targetBps = targetBps;
        prediction.revealed = true;
        emit CallRevealed(callId, msg.sender, direction, targetBps);
    }

    /// @notice Returns a call's seal, timestamps and reveal data. Check revealed before reading the prediction fields.
    /// @param callId The ID assigned when the call was sealed.
    /// @return prediction The stored call.
    function getCall(uint256 callId) external view returns (Call memory prediction) {
        return _getCall(callId);
    }

    /// @notice Returns the number of calls ever sealed, including expired calls.
    /// @return count The total call count.
    function callCount() external view returns (uint256 count) {
        return _calls.length;
    }

    /// @notice Returns a tipster's call IDs in the order they were sealed.
    /// @param tipster The wallet whose call IDs to read.
    /// @return callIds The IDs for that wallet, or an empty array if it has no calls.
    function getCallsByTipster(address tipster) external view returns (uint256[] memory callIds) {
        return _tipsterCallIds[tipster];
    }

    /// @notice Checks if a call missed its chance to reveal.
    /// @param callId The ID assigned when the call was sealed.
    /// @return expired True if the reveal deadline has passed and the call is still sealed.
    function isExpired(uint256 callId) external view returns (bool expired) {
        Call storage prediction = _getCall(callId);
        return !prediction.revealed && block.timestamp > prediction.revealDeadline;
    }

    /// @notice Computes the same hash the contract checks during reveal.
    /// @param stock The same uppercase ASCII ticker that will be stored with the seal.
    /// @param direction The predicted direction, UP or DOWN.
    /// @param targetBps The predicted move in basis points.
    /// @param salt A secret random 32-byte value kept until reveal.
    /// @param tipster The wallet that will seal and reveal this call.
    /// @return commitHash The hash to pass to sealCall.
    function computeCommitHash(
        string memory stock,
        Direction direction,
        uint16 targetBps,
        bytes32 salt,
        address tipster
    ) public pure returns (bytes32 commitHash) {
        return keccak256(abi.encode(stock, direction, targetBps, salt, tipster));
    }

    /// @dev Looks up an existing call in storage and rejects IDs that were never assigned.
    /// @param callId The ID to look up.
    /// @return prediction The stored call, which can be updated by revealCall.
    function _getCall(uint256 callId) private view returns (Call storage prediction) {
        if (callId >= _calls.length) revert BadInput();
        return _calls[callId];
    }

    /// @dev Rejects tickers outside the 1 to 10 byte limit or containing anything besides A–Z and 0–9.
    /// @param stock The ticker supplied when sealing a call.
    function _checkStock(string calldata stock) private pure {
        bytes calldata data = bytes(stock);
        if (data.length == 0 || data.length > 10) revert BadStock();

        for (uint256 i; i < data.length; ++i) {
            bytes1 character = data[i];
            if (!((character >= "A" && character <= "Z") || (character >= "0" && character <= "9"))) {
                revert BadStock();
            }
        }
    }

    /// @dev Validates a name and replaces A–Z with a–z in a temporary copy before hashing.
    /// @param name The original display name, copied into memory for this check.
    /// @return key The hash of the lowercase name, or zero if the name is invalid.
    /// @return valid True if the name meets the format rules.
    function _nameKey(string memory name) internal pure returns (bytes32 key, bool valid) {
        bytes memory data = bytes(name);
        if (data.length == 0 || data.length > 32 || data[0] == " " || data[data.length - 1] == " ") {
            return (bytes32(0), false);
        }

        for (uint256 i; i < data.length; ++i) {
            bytes1 character = data[i];
            if (character >= "A" && character <= "Z") {
                data[i] = bytes1(uint8(character) + 32); // ASCII lowercase letters are 32 values above uppercase.
            } else if (
                !(character >= "a" && character <= "z") && !(character >= "0" && character <= "9") &&
                character != " " && character != "-" && character != "_" && character != "."
            ) {
                return (bytes32(0), false);
            }
        }
        return (keccak256(data), true);
    }
}
