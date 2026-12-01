// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

// src/QorePQC.sol

/// @notice Fail-closed access to QoreChain's post-quantum precompiles.
///
/// pqcVerify    0x0000000000000000000000000000000000000a01
///              pqcVerify(bytes pubkey, bytes signature, bytes message) returns (bool)
/// pqcKeyStatus 0x0000000000000000000000000000000000000a02
///              pqcKeyStatus(address) returns (bool registered, uint8 algorithmId, bytes pubkey, bool possessionProven)
///
/// A call to an inactive precompile succeeds with empty return data, so every helper here
/// treats an empty, short, over-long, mis-offset or non-canonical answer as a failure and
/// reverts. Nothing in this library can read "no answer" as "verified".
library QorePQC {
    address internal constant PQC_VERIFY = 0x0000000000000000000000000000000000000a01;
    address internal constant PQC_KEY_STATUS = 0x0000000000000000000000000000000000000a02;

    uint8 internal constant ML_DSA_87 = 1;
    uint256 internal constant PUBKEY_LEN = 2592;
    uint256 internal constant SIG_LEN = 4627;

    error PrecompileUnavailable(address precompile);
    error MalformedAnswer(address precompile);
    error NoPqcKey(address who);
    error KeyNotProven(address who);
    error WrongAlgorithm(uint8 algorithmId);
    error WrongKeyLength(uint256 length);
    error WrongSignatureLength(uint256 length);

    /// The account's registered ML-DSA-87 key. Reverts unless the chain answered with a
    /// well-formed record for a registered, proof-of-possession-proven ML-DSA-87 key.
    function provenKey(address who) internal view returns (bytes memory key) {
        (bool ok, bytes memory ret) = PQC_KEY_STATUS.staticcall(abi.encodeWithSignature("pqcKeyStatus(address)", who));
        if (!ok || ret.length == 0) revert PrecompileUnavailable(PQC_KEY_STATUS);
        // head: registered, algorithmId, offset, proven (4 words) + length word = 160 bytes minimum
        if (ret.length < 160) revert MalformedAnswer(PQC_KEY_STATUS);

        uint256 registered;
        uint256 alg;
        uint256 offset;
        uint256 proven;
        uint256 keyLen;
        assembly {
            registered := mload(add(ret, 0x20))
            alg := mload(add(ret, 0x40))
            offset := mload(add(ret, 0x60))
            proven := mload(add(ret, 0x80))
        }
        // canonical bools, canonical offset to the tail
        if (registered > 1 || proven > 1 || alg > 0xff || offset != 0x80) revert MalformedAnswer(PQC_KEY_STATUS);
        assembly {
            keyLen := mload(add(ret, add(0x20, offset)))
        }
        // the declared length must fit inside the returned data
        if (keyLen > ret.length || offset + 0x20 + keyLen > ret.length) revert MalformedAnswer(PQC_KEY_STATUS);

        if (registered == 0) revert NoPqcKey(who);
        if (alg != ML_DSA_87) revert WrongAlgorithm(uint8(alg));
        if (keyLen != PUBKEY_LEN) revert WrongKeyLength(keyLen);
        if (proven == 0) revert KeyNotProven(who);

        key = new bytes(keyLen);
        assembly {
            let src := add(ret, add(0x40, offset))
            let dst := add(key, 0x20)
            for { let i := 0 } lt(i, keyLen) { i := add(i, 0x20) } { mstore(add(dst, i), mload(add(src, i))) }
        }
    }

    /// True only when the precompile answered with exactly one canonical boolean word that is 1.
    function verify(bytes memory key, bytes calldata sig, bytes memory message) internal view returns (bool) {
        if (sig.length != SIG_LEN) revert WrongSignatureLength(sig.length);
        (bool ok, bytes memory ret) =
            PQC_VERIFY.staticcall(abi.encodeWithSignature("pqcVerify(bytes,bytes,bytes)", key, sig, message));
        if (!ok || ret.length == 0) revert PrecompileUnavailable(PQC_VERIFY);
        if (ret.length != 32) revert MalformedAnswer(PQC_VERIFY);
        uint256 word = abi.decode(ret, (uint256));
        if (word > 1) revert MalformedAnswer(PQC_VERIFY);
        return word == 1;
    }
}

// src/CodicilEstate.sol

interface IERC20Min {
    function balanceOf(address) external view returns (uint256);
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

/// @title CodicilEstate
/// @notice A sealed letter and bequest that open only after the owner goes quiet.
///
/// Authority model: nothing here uses msg.sender as authority. Every state change carries an
/// ML-DSA-87 signature that is checked by the pqcVerify precompile against a key read with
/// pqcKeyStatus. Anyone may relay a call. The signed bytes follow QoreSign message signing v1:
///
///     "qorechain-msg-v1|" + chainId + "|" + text
///
/// The contract rebuilds `text` itself from the call arguments, so a signature cannot be
/// reused for a different action, estate, epoch, cycle, contract, or chain.
///
/// There is no owner, admin, proxy, upgrade path, or ecrecover.
contract CodicilEstate {
    // ------------------------------------------------------------------ types

    enum State {
        None,
        Living, // covers the computed phases living / quiet / releasable
        Released,
        Settled,
        Revoked
    }

    struct Estate {
        address owner;
        address heir;
        bytes32 heirKeyHash; // keccak256(heir ML-DSA-87 pubkey), pinned at seal time
        address[3] guardians;
        bytes32[3] guardianKeyHash; // pinned at seal time
        uint64 quietSeconds;
        uint64 graceSeconds;
        uint64 lastCheckIn;
        uint64 holdUntil;
        uint32 epoch;
        uint8 holdsUsed; // bitmask, one hold per guardian per cycle
        uint8 sharesPosted; // bitmask
        bool demoPace; // quietSeconds < 1 day
        State state;
        bytes32 sealedHash; // keccak256 of the sealed bundle (letter ciphertext + envelopes)
        uint64 ownerNonce;
    }

    struct Terms {
        address heir;
        address[3] guardians;
        uint64 quietSeconds;
        uint64 graceSeconds;
        bytes bundle;
    }

    // -------------------------------------------------------------- constants

    uint64 public constant MIN_QUIET = 120;
    uint64 public constant MAX_QUIET = 5 * 365 days;
    uint64 public constant MIN_GRACE = 60;
    uint64 public constant MAX_GRACE = 365 days;
    uint64 public constant DEMO_THRESHOLD = 1 days;
    uint64 public constant MAX_EXPIRY_HORIZON = 30 days;
    uint256 public constant MAX_BUNDLE = 32768;
    uint256 public constant MAX_SHARE = 8192;
    uint8 public constant SHARES_NEEDED = 2;

    // ---------------------------------------------------------------- storage

    /// The chain id string that QoreX and the SDK put in the signed bytes (cosmos chain id).
    string public chainId;
    /// The one ERC-20 a bequest may hold besides native QOR (testnet fUSD).
    address public immutable FUSD;

    mapping(bytes32 => Estate) internal _estates;
    mapping(bytes32 => mapping(address => uint256)) public bequestToken; // token 0 = native QOR
    /// Only the hash is stored; the sealed share itself travels in the ShareReleased event (8 gas per byte instead of 22,100 per 32-byte slot).
    mapping(bytes32 => mapping(uint8 => bytes32)) internal _releasedShareHash;

    uint256 private _lock = 1;

    // ----------------------------------------------------------------- events

    event Sealed(
        bytes32 indexed id,
        address indexed owner,
        address indexed heir,
        uint32 epoch,
        uint64 quiet,
        uint64 grace,
        bool demoPace,
        bytes bundle
    );
    event CheckedIn(bytes32 indexed id, uint64 at, uint64 nonce);
    event Held(bytes32 indexed id, uint8 guardian, uint64 until);
    event ShareReleased(bytes32 indexed id, uint8 guardian, uint32 epoch, bytes sealedShare);
    event Released(bytes32 indexed id, uint32 epoch);
    event Claimed(bytes32 indexed id, address indexed to, address token, uint256 amount);
    event Amended(bytes32 indexed id, uint32 epoch, bytes bundle);
    event HeirRepinned(bytes32 indexed id, bytes32 newKeyHash);
    event Revoked(bytes32 indexed id);
    event Deposited(bytes32 indexed id, address token, uint256 amount, address from);

    // ----------------------------------------------------------------- errors

    error NotQuietYet(uint64 opensAt);
    error BadPqcSignature();
    error NoPqcKey(address who);
    error KeyNotProven(address who);
    error HeirKeyChanged();
    error GuardianKeyChanged(uint8 i);
    error StaleEpoch();
    error NonceUsed();
    error Expired();
    error AlreadyHeld();
    error AlreadyPosted();
    error WrongState();
    error BadParams();
    error NothingToClaim();
    error Reentrancy();
    error TransferFailed();

    constructor(string memory chainId_, address fusd_) {
        if (bytes(chainId_).length == 0 || bytes(chainId_).length > 64) revert BadParams();
        chainId = chainId_;
        FUSD = fusd_;
    }

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrancy();
        _lock = 2;
        _;
        _lock = 1;
    }

    // ------------------------------------------------------------------- seal

    /// Seal a new estate. `owner` signs the exact terms; every other party must already hold a
    /// registered, possession-proven ML-DSA-87 key, whose hash is pinned here.
    function seal(bytes32 salt, address owner, Terms calldata t, uint64 nonce, uint64 expiry, bytes calldata ownerSig)
        external
        returns (bytes32 id)
    {
        id = keccak256(abi.encode(owner, salt));
        if (_estates[id].state != State.None) revert WrongState();
        _checkExpiry(expiry);
        if (nonce == 0) revert BadParams();
        _validateTerms(owner, t);

        bytes memory ownerKey = QorePQC.provenKey(owner);
        (bytes32 heirHash, bytes32[3] memory gHashes) = _pinKeys(t);
        bytes32 termsHash = _termsHash(t, heirHash, gHashes);
        _verifyWith(ownerKey, _sealText(id, owner, t.heir, t.quietSeconds, t.graceSeconds, termsHash, nonce, expiry), ownerSig);

        Estate storage e = _estates[id];
        e.owner = owner;
        e.heir = t.heir;
        e.heirKeyHash = heirHash;
        e.guardians = t.guardians;
        e.guardianKeyHash = gHashes;
        e.quietSeconds = t.quietSeconds;
        e.graceSeconds = t.graceSeconds;
        e.lastCheckIn = uint64(block.timestamp);
        e.epoch = 1;
        e.demoPace = t.quietSeconds < DEMO_THRESHOLD;
        e.state = State.Living;
        e.sealedHash = keccak256(t.bundle);
        e.ownerNonce = nonce;

        emit Sealed(id, owner, t.heir, 1, t.quietSeconds, t.graceSeconds, e.demoPace, t.bundle);
    }

    // ---------------------------------------------------------------- check in

    /// The owner says "I'm here". Resets the clock, the holds and any shares already posted.
    function checkIn(bytes32 id, uint64 nonce, uint64 expiry, bytes calldata ownerSig) external {
        Estate storage e = _live(id);
        _checkExpiry(expiry);
        if (nonce <= e.ownerNonce) revert NonceUsed();
        _verifyWith(QorePQC.provenKey(e.owner), _checkInText(id, e.epoch, e.owner, nonce, expiry), ownerSig);

        e.ownerNonce = nonce;
        e.lastCheckIn = uint64(block.timestamp);
        e.holdUntil = 0;
        e.holdsUsed = 0;
        e.sharesPosted = 0;
        emit CheckedIn(id, e.lastCheckIn, nonce);
    }

    // -------------------------------------------------------------------- hold

    /// A guardian asks for more time ("she is in hospital, wait"). Once per guardian per cycle,
    /// only while the estate is quiet and not yet releasable. Each hold adds one grace period.
    function hold(bytes32 id, uint32 epoch, uint8 i, uint64 expiry, bytes calldata guardianSig) external {
        Estate storage e = _live(id);
        if (epoch != e.epoch) revert StaleEpoch();
        if (i > 2) revert BadParams();
        _checkExpiry(expiry);
        uint64 opens = opensAt(id);
        if (block.timestamp < uint256(e.lastCheckIn) + e.quietSeconds || block.timestamp >= opens) {
            if (block.timestamp < opens) revert NotQuietYet(opens);
            revert WrongState();
        }
        uint8 bit = uint8(1) << i;
        if (e.holdsUsed & bit != 0) revert AlreadyHeld();
        bytes memory key = _guardianKey(e, i);
        _verifyWith(key, _holdText(id, e, i, expiry), guardianSig);

        e.holdsUsed |= bit;
        e.holdUntil = opens + e.graceSeconds;
        emit Held(id, i, e.holdUntil);
    }

    // ------------------------------------------------------------ release share

    /// A guardian posts its share, already re-sealed to the heir in the guardian's browser.
    /// Reverts with NotQuietYet(opensAt) before the owner's quiet time plus grace has passed.
    /// The second distinct share moves the estate to Released.
    function releaseShare(
        bytes32 id,
        uint32 epoch,
        uint8 i,
        bytes calldata sealedShare,
        uint64 expiry,
        bytes calldata guardianSig
    ) external {
        Estate storage e = _live(id);
        if (epoch != e.epoch) revert StaleEpoch();
        if (i > 2 || sealedShare.length == 0 || sealedShare.length > MAX_SHARE) revert BadParams();
        _checkExpiry(expiry);
        uint64 opens = opensAt(id);
        if (block.timestamp < opens) revert NotQuietYet(opens);
        uint8 bit = uint8(1) << i;
        if (e.sharesPosted & bit != 0) revert AlreadyPosted();
        bytes memory key = _guardianKey(e, i);
        _verifyWith(key, _shareText(id, e, i, keccak256(sealedShare), expiry), guardianSig);

        e.sharesPosted |= bit;
        _releasedShareHash[id][i] = keccak256(sealedShare);
        emit ShareReleased(id, i, e.epoch, sealedShare);
        if (_popcount(e.sharesPosted) >= SHARES_NEEDED) {
            e.state = State.Released;
            emit Released(id, e.epoch);
        }
    }

    // ------------------------------------------------------------------- claim

    /// The heir, signing with the ML-DSA-87 key pinned at seal time, claims one bequest asset.
    function claim(bytes32 id, address to, address token, uint64 expiry, bytes calldata heirSig)
        external
        nonReentrant
    {
        Estate storage e = _estates[id];
        if (e.state != State.Released) revert WrongState();
        if (to == address(0)) revert BadParams();
        if (token != address(0) && token != FUSD) revert BadParams();
        _checkExpiry(expiry);
        uint256 amount = bequestToken[id][token];
        if (amount == 0) revert NothingToClaim();

        bytes memory key = QorePQC.provenKey(e.heir);
        if (keccak256(key) != e.heirKeyHash) revert HeirKeyChanged();
        _verifyWith(key, _claimText(id, e, to, token, expiry), heirSig);

        bequestToken[id][token] = 0;
        if (bequestToken[id][address(0)] == 0 && bequestToken[id][FUSD] == 0) e.state = State.Settled;
        emit Claimed(id, to, token, amount);
        _pay(token, to, amount);
    }

    // ------------------------------------------------------------------- amend

    /// The owner changes heir, guardians, timing or sealed bundle. Bumps the epoch, so every
    /// share from older epochs is dead, and counts as a check-in.
    function amend(bytes32 id, Terms calldata t, uint64 nonce, uint64 expiry, bytes calldata ownerSig) external {
        Estate storage e = _live(id);
        _checkExpiry(expiry);
        if (nonce <= e.ownerNonce) revert NonceUsed();
        _validateTerms(e.owner, t);

        (bytes32 heirHash, bytes32[3] memory gHashes) = _pinKeys(t);
        bytes32 termsHash = _termsHash(t, heirHash, gHashes);
        uint32 newEpoch = e.epoch + 1;
        _verifyWith(
            QorePQC.provenKey(e.owner),
            _amendText(id, newEpoch, e.owner, t.heir, t.quietSeconds, t.graceSeconds, termsHash, nonce, expiry),
            ownerSig
        );

        e.heir = t.heir;
        e.heirKeyHash = heirHash;
        e.guardians = t.guardians;
        e.guardianKeyHash = gHashes;
        e.quietSeconds = t.quietSeconds;
        e.graceSeconds = t.graceSeconds;
        e.demoPace = t.quietSeconds < DEMO_THRESHOLD;
        e.epoch = newEpoch;
        e.holdsUsed = 0;
        e.sharesPosted = 0;
        e.holdUntil = 0;
        e.lastCheckIn = uint64(block.timestamp);
        e.sealedHash = keccak256(t.bundle);
        e.ownerNonce = nonce;
        emit Amended(id, newEpoch, t.bundle);
    }

    // ------------------------------------------------------------------ revoke

    /// The owner closes the estate before release and takes the bequest back.
    function revoke(bytes32 id, uint64 nonce, uint64 expiry, bytes calldata ownerSig) external nonReentrant {
        Estate storage e = _live(id);
        _checkExpiry(expiry);
        if (nonce <= e.ownerNonce) revert NonceUsed();
        _verifyWith(QorePQC.provenKey(e.owner), _revokeText(id, e.epoch, e.owner, nonce, expiry), ownerSig);

        e.ownerNonce = nonce;
        e.state = State.Revoked;
        uint256 nativeAmt = bequestToken[id][address(0)];
        uint256 fusdAmt = bequestToken[id][FUSD];
        bequestToken[id][address(0)] = 0;
        bequestToken[id][FUSD] = 0;
        emit Revoked(id);
        if (nativeAmt != 0) _pay(address(0), e.owner, nativeAmt);
        if (fusdAmt != 0) _pay(FUSD, e.owner, fusdAmt);
    }

    // ------------------------------------------------------------- repin heir

    /// If the heir's ML-DSA-87 key was rotated after sealing (a lost phone), two of the three
    /// guardians may co-sign pinning the heir's current key. The heir address never changes,
    /// so this cannot redirect the bequest. Only once the estate is releasable or released.
    function repinHeir(
        bytes32 id,
        uint32 epoch,
        uint8 i1,
        bytes calldata sig1,
        uint8 i2,
        bytes calldata sig2,
        uint64 expiry
    ) external {
        Estate storage e = _estates[id];
        if (e.state != State.Living && e.state != State.Released) revert WrongState();
        if (epoch != e.epoch) revert StaleEpoch();
        if (i1 > 2 || i2 > 2 || i1 == i2) revert BadParams();
        _checkExpiry(expiry);
        if (e.state == State.Living && block.timestamp < opensAt(id)) revert NotQuietYet(opensAt(id));

        bytes32 newHash = keccak256(QorePQC.provenKey(e.heir));
        if (newHash == e.heirKeyHash) revert BadParams();
        _verifyWith(_guardianKey(e, i1), _repinText(id, e, i1, newHash, expiry), sig1);
        _verifyWith(_guardianKey(e, i2), _repinText(id, e, i2, newHash, expiry), sig2);

        e.heirKeyHash = newHash;
        emit HeirRepinned(id, newHash);
    }

    // ----------------------------------------------------------------- deposit

    /// Anyone may add to a bequest while the estate is living. Token 0 is native QOR.
    function deposit(bytes32 id, address token, uint256 amount) external payable nonReentrant {
        Estate storage e = _estates[id];
        if (e.state != State.Living) revert WrongState();
        if (amount == 0) revert BadParams();
        if (token == address(0)) {
            if (msg.value != amount) revert BadParams();
        } else {
            if (token != FUSD || msg.value != 0) revert BadParams();
            uint256 beforeBal = IERC20Min(token).balanceOf(address(this));
            _pull(token, msg.sender, amount);
            amount = IERC20Min(token).balanceOf(address(this)) - beforeBal; // credit what arrived
            if (amount == 0) revert TransferFailed();
        }
        bequestToken[id][token] += amount;
        emit Deposited(id, token, amount, msg.sender);
    }

    // -------------------------------------------------------------------- views

    function opensAt(bytes32 id) public view returns (uint64) {
        Estate storage e = _estates[id];
        uint64 t = e.lastCheckIn + e.quietSeconds + e.graceSeconds;
        return e.holdUntil > t ? e.holdUntil : t;
    }

    function stateOf(bytes32 id) external view returns (string memory) {
        Estate storage e = _estates[id];
        if (e.state == State.None) return "none";
        if (e.state == State.Released) return "released";
        if (e.state == State.Settled) return "settled";
        if (e.state == State.Revoked) return "revoked";
        if (block.timestamp < uint256(e.lastCheckIn) + e.quietSeconds) return "living";
        if (block.timestamp < opensAt(id)) return "quiet";
        return "releasable";
    }

    function getEstate(bytes32 id) external view returns (Estate memory) {
        return _estates[id];
    }

    /// keccak256 of the share posted by guardian i in the current cycle, or zero. The heir reads the bytes from the event and checks this hash.
    function releasedShareHashOf(bytes32 id, uint8 i) external view returns (bytes32) {
        if (i > 2 || _estates[id].sharesPosted & (uint8(1) << i) == 0) return bytes32(0);
        return _releasedShareHash[id][i];
    }

    function estateIdOf(address owner, bytes32 salt) external pure returns (bytes32) {
        return keccak256(abi.encode(owner, salt));
    }

    // ---------------------------------------------------- deterministic texts
    // Public so clients (and tests) can compare their own text builder to the chain's.

    function sealText(
        bytes32 id,
        address owner,
        address heir,
        uint64 quiet,
        uint64 grace,
        bytes32 termsHash,
        uint64 nonce,
        uint64 expiry
    ) external view returns (bytes memory) {
        return _sealText(id, owner, heir, quiet, grace, termsHash, nonce, expiry);
    }

    function checkInText(bytes32 id, uint32 epoch, address owner, uint64 nonce, uint64 expiry)
        external
        view
        returns (bytes memory)
    {
        return _checkInText(id, epoch, owner, nonce, expiry);
    }

    function holdTextFor(bytes32 id, uint8 i, uint64 expiry) external view returns (bytes memory) {
        return _holdText(id, _estates[id], i, expiry);
    }

    function shareTextFor(bytes32 id, uint8 i, bytes32 shareHash, uint64 expiry) external view returns (bytes memory) {
        return _shareText(id, _estates[id], i, shareHash, expiry);
    }

    function claimTextFor(bytes32 id, address to, address token, uint64 expiry) external view returns (bytes memory) {
        return _claimText(id, _estates[id], to, token, expiry);
    }

    function revokeText(bytes32 id, uint32 epoch, address owner, uint64 nonce, uint64 expiry)
        external
        view
        returns (bytes memory)
    {
        return _revokeText(id, epoch, owner, nonce, expiry);
    }

    function repinTextFor(bytes32 id, uint8 i, bytes32 newHash, uint64 expiry) external view returns (bytes memory) {
        return _repinText(id, _estates[id], i, newHash, expiry);
    }

    function amendText(
        bytes32 id,
        uint32 newEpoch,
        address owner,
        address heir,
        uint64 quiet,
        uint64 grace,
        bytes32 termsHash,
        uint64 nonce,
        uint64 expiry
    ) external view returns (bytes memory) {
        return _amendText(id, newEpoch, owner, heir, quiet, grace, termsHash, nonce, expiry);
    }

    function termsHashOf(Terms calldata t, bytes32 heirKeyHash, bytes32[3] calldata gHashes)
        external
        pure
        returns (bytes32)
    {
        return _termsHash(t, heirKeyHash, gHashes);
    }

    // ------------------------------------------------------------ text builders

    function _head(string memory action, bytes32 id) private view returns (bytes memory) {
        return bytes.concat(
            "codicil/v1|", bytes(action), "|estate:0x", _hex(abi.encodePacked(id)), "|contract:0x", _hex(abi.encodePacked(address(this))), "|"
        );
    }

    function _sealText(
        bytes32 id,
        address owner,
        address heir,
        uint64 quiet,
        uint64 grace,
        bytes32 termsHash,
        uint64 nonce,
        uint64 expiry
    ) private view returns (bytes memory) {
        return bytes.concat(
            _head("seal", id),
            "owner:",
            bech32(owner),
            "|heir:",
            bech32(heir),
            "|quiet:",
            _dec(quiet),
            "|grace:",
            _dec(grace),
            "|terms:0x",
            _hex(abi.encodePacked(termsHash)),
            "|nonce:",
            _dec(nonce),
            "|expires:",
            _dec(expiry)
        );
    }

    function _checkInText(bytes32 id, uint32 epoch, address owner, uint64 nonce, uint64 expiry)
        private
        view
        returns (bytes memory)
    {
        return bytes.concat(
            _head("checkin", id),
            "owner:",
            bech32(owner),
            "|epoch:",
            _dec(epoch),
            "|nonce:",
            _dec(nonce),
            "|expires:",
            _dec(expiry)
        );
    }

    function _revokeText(bytes32 id, uint32 epoch, address owner, uint64 nonce, uint64 expiry)
        private
        view
        returns (bytes memory)
    {
        return bytes.concat(
            _head("revoke", id),
            "owner:",
            bech32(owner),
            "|epoch:",
            _dec(epoch),
            "|nonce:",
            _dec(nonce),
            "|expires:",
            _dec(expiry)
        );
    }

    function _amendText(
        bytes32 id,
        uint32 newEpoch,
        address owner,
        address heir,
        uint64 quiet,
        uint64 grace,
        bytes32 termsHash,
        uint64 nonce,
        uint64 expiry
    ) private view returns (bytes memory) {
        return bytes.concat(
            _head("amend", id),
            "owner:",
            bech32(owner),
            "|epoch:",
            _dec(newEpoch),
            "|heir:",
            bech32(heir),
            "|quiet:",
            _dec(quiet),
            "|grace:",
            _dec(grace),
            "|terms:0x",
            _hex(abi.encodePacked(termsHash)),
            "|nonce:",
            _dec(nonce),
            "|expires:",
            _dec(expiry)
        );
    }

    function _holdText(bytes32 id, Estate storage e, uint8 i, uint64 expiry) private view returns (bytes memory) {
        return bytes.concat(
            _head("hold", id),
            "guardian:",
            bech32(e.guardians[i]),
            "|index:",
            _dec(i),
            "|epoch:",
            _dec(e.epoch),
            "|cycle:",
            _dec(e.lastCheckIn),
            "|expires:",
            _dec(expiry)
        );
    }

    function _shareText(bytes32 id, Estate storage e, uint8 i, bytes32 shareHash, uint64 expiry)
        private
        view
        returns (bytes memory)
    {
        return bytes.concat(
            _head("share", id),
            "guardian:",
            bech32(e.guardians[i]),
            "|index:",
            _dec(i),
            "|epoch:",
            _dec(e.epoch),
            "|cycle:",
            _dec(e.lastCheckIn),
            "|share:0x",
            _hex(abi.encodePacked(shareHash)),
            "|expires:",
            _dec(expiry)
        );
    }

    function _claimText(bytes32 id, Estate storage e, address to, address token, uint64 expiry)
        private
        view
        returns (bytes memory)
    {
        return bytes.concat(
            _head("claim", id),
            "heir:",
            bech32(e.heir),
            "|to:",
            bech32(to),
            "|token:0x",
            _hex(abi.encodePacked(token)),
            "|epoch:",
            _dec(e.epoch),
            "|expires:",
            _dec(expiry)
        );
    }

    function _repinText(bytes32 id, Estate storage e, uint8 i, bytes32 newHash, uint64 expiry)
        private
        view
        returns (bytes memory)
    {
        return bytes.concat(
            _head("repin", id),
            "guardian:",
            bech32(e.guardians[i]),
            "|index:",
            _dec(i),
            "|epoch:",
            _dec(e.epoch),
            "|heir:",
            bech32(e.heir),
            "|newkey:0x",
            _hex(abi.encodePacked(newHash)),
            "|expires:",
            _dec(expiry)
        );
    }

    // ------------------------------------------------------------- internals

    function _live(bytes32 id) private view returns (Estate storage e) {
        e = _estates[id];
        if (e.state != State.Living) revert WrongState();
    }

    function _checkExpiry(uint64 expiry) private view {
        if (block.timestamp > expiry) revert Expired();
        if (expiry > block.timestamp + MAX_EXPIRY_HORIZON) revert BadParams();
    }

    function _validateTerms(address owner, Terms calldata t) private pure {
        if (owner == address(0) || t.heir == address(0) || t.heir == owner) revert BadParams();
        if (t.quietSeconds < MIN_QUIET || t.quietSeconds > MAX_QUIET) revert BadParams();
        if (t.graceSeconds < MIN_GRACE || t.graceSeconds > MAX_GRACE) revert BadParams();
        if (t.bundle.length == 0 || t.bundle.length > MAX_BUNDLE) revert BadParams();
        for (uint256 a; a < 3; ++a) {
            address g = t.guardians[a];
            if (g == address(0) || g == owner || g == t.heir) revert BadParams();
            for (uint256 b = a + 1; b < 3; ++b) {
                if (g == t.guardians[b]) revert BadParams();
            }
        }
    }

    function _pinKeys(Terms calldata t) private view returns (bytes32 heirHash, bytes32[3] memory gHashes) {
        heirHash = keccak256(QorePQC.provenKey(t.heir));
        for (uint256 a; a < 3; ++a) {
            gHashes[a] = keccak256(QorePQC.provenKey(t.guardians[a]));
        }
    }

    function _termsHash(Terms calldata t, bytes32 heirHash, bytes32[3] memory gHashes) private pure returns (bytes32) {
        return keccak256(abi.encode(t.heir, heirHash, t.guardians, gHashes, keccak256(t.bundle)));
    }

    function _guardianKey(Estate storage e, uint8 i) private view returns (bytes memory key) {
        key = QorePQC.provenKey(e.guardians[i]);
        if (keccak256(key) != e.guardianKeyHash[i]) revert GuardianKeyChanged(i);
    }

    function _verifyWith(bytes memory key, bytes memory text, bytes calldata sig) private view {
        bytes memory signed = bytes.concat("qorechain-msg-v1|", bytes(chainId), "|", text);
        if (!QorePQC.verify(key, sig, signed)) revert BadPqcSignature();
    }

    function _popcount(uint8 x) private pure returns (uint8 n) {
        while (x != 0) {
            n += x & 1;
            x >>= 1;
        }
    }

    function _pay(address token, address to, uint256 amount) private {
        if (token == address(0)) {
            (bool ok,) = to.call{value: amount}("");
            if (!ok) revert TransferFailed();
        } else {
            (bool ok, bytes memory ret) = token.call(abi.encodeCall(IERC20Min.transfer, (to, amount)));
            if (!ok || (ret.length != 0 && !abi.decode(ret, (bool)))) revert TransferFailed();
        }
    }

    function _pull(address token, address from, uint256 amount) private {
        (bool ok, bytes memory ret) =
            token.call(abi.encodeCall(IERC20Min.transferFrom, (from, address(this), amount)));
        if (!ok || (ret.length != 0 && !abi.decode(ret, (bool)))) revert TransferFailed();
    }

    // ---------------------------------------------------------- text encoding

    function _hex(bytes memory b) internal pure returns (bytes memory out) {
        bytes16 digits = "0123456789abcdef";
        out = new bytes(b.length * 2);
        for (uint256 i; i < b.length; ++i) {
            out[2 * i] = digits[uint8(b[i]) >> 4];
            out[2 * i + 1] = digits[uint8(b[i]) & 15];
        }
    }

    function _dec(uint256 v) internal pure returns (bytes memory) {
        if (v == 0) return "0";
        bytes memory buf = new bytes(78);
        uint256 n;
        while (v > 0) {
            buf[77 - n] = bytes1(uint8(48 + (v % 10)));
            v /= 10;
            ++n;
        }
        bytes memory out = new bytes(n);
        for (uint256 i; i < n; ++i) {
            out[i] = buf[78 - n + i];
        }
        return out;
    }

    /// The account's qor1 address: BIP-173 bech32 of the 20 address bytes under human part "qor".
    function bech32(address account) public pure returns (bytes memory) {
        bytes memory charset = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
        uint160 a = uint160(account);
        uint8[32] memory d;
        for (uint256 i; i < 32; ++i) {
            d[31 - i] = uint8((a >> (5 * i)) & 31);
        }
        uint32 chk = 1;
        bytes3 hrp = "qor";
        for (uint256 i; i < 3; ++i) {
            chk = _polymod(chk, uint8(hrp[i]) >> 5);
        }
        chk = _polymod(chk, 0);
        for (uint256 i; i < 3; ++i) {
            chk = _polymod(chk, uint8(hrp[i]) & 31);
        }
        for (uint256 i; i < 32; ++i) {
            chk = _polymod(chk, d[i]);
        }
        for (uint256 i; i < 6; ++i) {
            chk = _polymod(chk, 0);
        }
        chk ^= 1;
        bytes memory out = new bytes(42);
        out[0] = "q";
        out[1] = "o";
        out[2] = "r";
        out[3] = "1";
        for (uint256 i; i < 32; ++i) {
            out[4 + i] = charset[d[i]];
        }
        for (uint256 i; i < 6; ++i) {
            out[36 + i] = charset[(chk >> (5 * (5 - i))) & 31];
        }
        return out;
    }

    function _polymod(uint32 chk, uint8 v) private pure returns (uint32) {
        uint32 top = chk >> 25;
        chk = ((chk & 0x1ffffff) << 5) ^ v;
        if (top & 1 != 0) chk ^= 0x3b6a57b2;
        if (top & 2 != 0) chk ^= 0x26508e6d;
        if (top & 4 != 0) chk ^= 0x1ea119fa;
        if (top & 8 != 0) chk ^= 0x3d4233dd;
        if (top & 16 != 0) chk ^= 0x2a1462b3;
        return chk;
    }
}
