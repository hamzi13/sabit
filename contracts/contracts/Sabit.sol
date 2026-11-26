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

    /// @notice Each wallet's current name, AI flag and registration status.
    mapping(address tipster => Tipster profile) public tipsters;

    Call[] private _calls;
    mapping(address tipster => uint256[] callIds) private _tipsterCallIds;
    mapping(bytes32 dayKey => bool taken) private _usedSlots;

    /// @notice Sets the reveal window once when the contract is deployed.
    /// @param revealWindowSeconds Seconds between a call's deadline and the last allowed reveal.
    constructor(uint64 revealWindowSeconds) {
        revealWindow = revealWindowSeconds;
    }

    /// @notice Registers the sender or updates their existing profile.
    /// @param name A display name of 1 to 32 characters.
    /// @param isAI Whether the sender identifies as an AI tipster.
    function register(string calldata name, bool isAI) external {
        _checkStringLength(name, 32);
        tipsters[msg.sender] = Tipster({name: name, isAI: isAI, registered: true});
    }

    /// @notice Saves a public stock ticker and a hash of the sender's hidden prediction.
    /// @dev Each wallet can seal once per exact stock ticker and UTC day of the deadline.
    /// @param stock A ticker of 1 to 10 characters, such as OGDC.
    /// @param commitHash The hash produced by computeCommitHash.
    /// @param deadline Unix timestamp in seconds, at least 60 seconds after this block.
    /// @return callId The new call's ID, starting at zero.
    function sealCall(string calldata stock, bytes32 commitHash, uint64 deadline) external returns (uint256 callId) {
        if (!tipsters[msg.sender].registered) revert NotRegistered();
        _checkStringLength(stock, 10);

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
    /// @param stock The same ticker string that will be stored with the seal.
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

    /// @dev Rejects empty strings, malformed UTF-8 and strings over the Unicode code point limit.
    /// @param value The name or ticker to check.
    /// @param maxCharacters The maximum number of Unicode code points allowed.
    function _checkStringLength(string calldata value, uint256 maxCharacters) private pure {
        bytes calldata data = bytes(value);
        if (data.length == 0) revert BadInput();

        uint256 characters;
        uint256 offset;
        while (offset < data.length) {
            if (++characters > maxCharacters) revert BadInput();

            uint8 first = uint8(data[offset++]);
            if (first < 0x80) continue; // ASCII takes one byte.
            if (first < 0xc2 || first > 0xf4) revert BadInput();

            uint256 remaining = first < 0xe0 ? 1 : (first < 0xf0 ? 2 : 3);
            if (offset + remaining > data.length) revert BadInput();

            // These lead bytes each have a restricted range for the second byte.
            uint8 second = uint8(data[offset]);
            if (
                (first == 0xe0 && second < 0xa0) ||
                (first == 0xed && second > 0x9f) ||
                (first == 0xf0 && second < 0x90) ||
                (first == 0xf4 && second > 0x8f)
            ) revert BadInput();

            while (remaining > 0) {
                if ((uint8(data[offset++]) & 0xc0) != 0x80) revert BadInput();
                --remaining;
            }
        }
    }
}
