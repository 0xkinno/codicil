// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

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
