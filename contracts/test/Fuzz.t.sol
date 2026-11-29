// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Base} from "./Base.t.sol";
import {CodicilEstate} from "../src/CodicilEstate.sol";
import {QorePQC} from "../src/QorePQC.sol";

contract FuzzTest is Base {
    bytes32 id;

    function setUp() public override {
        super.setUp();
        id = doSeal();
    }

    /// Any 4627-byte signature that is not the right key's signature is refused.
    function testFuzz_wrong_signature_of_right_length_refused(bytes32 seed) public {
        bytes memory junk = new bytes(4627);
        assembly {
            mstore(add(junk, 0x20), seed)
        }
        uint64 e = exp();
        bytes memory good = checkInSig(id, 2, e, owner);
        vm.assume(keccak256(junk) != keccak256(good));
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        c.checkIn(id, 2, e, junk);
    }

    /// Any other length is refused before the precompile is asked.
    function testFuzz_wrong_signature_length_refused(uint16 len) public {
        vm.assume(len != 4627);
        vm.expectRevert(abi.encodeWithSelector(QorePQC.WrongSignatureLength.selector, uint256(len)));
        c.checkIn(id, 2, exp(), new bytes(len));
    }

    /// releaseShare before opensAt always reverts NotQuietYet, whatever the time.
    function testFuzz_release_before_opensAt_always_reverts(uint32 dt, uint8 who) public {
        uint64 opens = c.opensAt(id);
        uint64 start = c.getEstate(id).lastCheckIn;
        dt = uint32(bound(dt, 0, opens - start - 1));
        vm.warp(start + dt);
        uint8 i = who % 3;
        bytes memory share = "s";
        uint64 e = exp();
        bytes memory sg = shareSig(id, i, share, e, gAddr(i));
        vm.expectRevert(abi.encodeWithSelector(CodicilEstate.NotQuietYet.selector, opens));
        c.releaseShare(id, 1, i, share, e, sg);
    }

    /// Nobody but the pinned heir key can claim, whatever bytes are offered.
    function testFuzz_claim_with_other_keys_refused(address who, bytes32 seed) public {
        vm.assume(who != heir);
        fund(id, 1 ether, 0);
        release(id);
        bytes memory junk = new bytes(4627);
        assembly {
            mstore(add(junk, 0x20), seed)
        }
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        c.claim(id, who == address(0) ? thief : who, address(0), exp(), junk);
    }

    /// A check-in nonce can be used once, in any order.
    function testFuzz_nonce_monotonic(uint32 n1, uint32 n2) public {
        n1 = uint32(bound(n1, 2, type(uint32).max));
        doCheckIn(id, n1);
        n2 = uint32(bound(n2, 0, n1));
        uint64 e = exp();
        bytes memory s = checkInSig(id, n2, e, owner);
        vm.expectRevert(CodicilEstate.NonceUsed.selector);
        c.checkIn(id, n2, e, s);
    }
}
