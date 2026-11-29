// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// Test double for pqcVerify (0x0a01) and pqcKeyStatus (0x0a02), etched at those addresses.
/// Fake scheme: a signature is valid for (pubkey, message) iff its first 32 bytes equal
/// keccak256(pubkey, message) and its length is 4627. Not cryptography; it only lets the
/// contract's own checks (pinning, texts, epochs, nonces, fail-closed decoding) be exercised.
contract MockPQC {
    struct Rec {
        bool registered;
        uint8 alg;
        bytes pubkey;
        bool proven;
    }

    mapping(address => Rec) public recs;
    // raw override: when set, every call returns exactly these bytes (or reverts)
    bool public useRaw;
    bool public rawRevert;
    bytes public rawAnswer;

    function setKey(address who, bytes calldata pubkey, uint8 alg, bool proven) external {
        recs[who] = Rec(true, alg, pubkey, proven);
    }

    function clearKey(address who) external {
        delete recs[who];
    }

    function setRaw(bool on, bool doRevert, bytes calldata answer) external {
        useRaw = on;
        rawRevert = doRevert;
        rawAnswer = answer;
    }

    function sigFor(bytes memory pubkey, bytes memory message) public pure returns (bytes memory sig) {
        sig = new bytes(4627);
        bytes32 h = keccak256(abi.encodePacked(pubkey, message));
        assembly {
            mstore(add(sig, 0x20), h)
        }
    }

    fallback(bytes calldata data) external returns (bytes memory) {
        if (useRaw) {
            if (rawRevert) revert("raw");
            bytes memory r = rawAnswer;
            assembly {
                return(add(r, 0x20), mload(r))
            }
        }
        bytes4 sel = bytes4(data[:4]);
        if (sel == bytes4(keccak256("pqcKeyStatus(address)"))) {
            address who = abi.decode(data[4:], (address));
            Rec storage r = recs[who];
            return abi.encode(r.registered, r.alg, r.pubkey, r.proven);
        }
        if (sel == bytes4(keccak256("pqcVerify(bytes,bytes,bytes)"))) {
            (bytes memory pk, bytes memory sig, bytes memory msg_) = abi.decode(data[4:], (bytes, bytes, bytes));
            bool ok = sig.length == 4627 && bytes32(_first32(sig)) == keccak256(abi.encodePacked(pk, msg_));
            return abi.encode(ok);
        }
        revert("mock: unknown selector");
    }

    function _first32(bytes memory b) private pure returns (bytes32 w) {
        assembly {
            w := mload(add(b, 0x20))
        }
    }
}
