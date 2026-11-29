// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Base} from "./Base.t.sol";
import {CodicilEstate} from "../src/CodicilEstate.sol";
import {QorePQC} from "../src/QorePQC.sol";

/// Every malformed precompile answer must revert. None may ever be read as "verified".
contract MalformedPrecompileTest is Base {
    bytes32 id;

    function setUp() public override {
        super.setUp();
        id = doSeal();
    }

    function _status(bool reg, uint256 alg, uint256 offset, bool proven, uint256 declaredLen, uint256 realLen)
        internal
        pure
        returns (bytes memory)
    {
        return abi.encodePacked(
            uint256(reg ? 1 : 0), alg, offset, uint256(proven ? 1 : 0), declaredLen, new bytes(realLen)
        );
    }

    function _rawStatus(bytes memory b) internal {
        statusM.setRaw(true, false, b);
    }

    function _tryCheckIn() internal {
        uint64 e = exp();
        bytes memory s = verifyM.sigFor(keyOf(owner), signedBytes(c.checkInText(id, 1, owner, 2, e)));
        c.checkIn(id, 2, e, s);
    }

    function test_status_empty_return_reverts() public {
        _rawStatus("");
        vm.expectRevert(abi.encodeWithSelector(QorePQC.PrecompileUnavailable.selector, A_STATUS));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_status_short_return_reverts() public {
        _rawStatus(new bytes(96));
        vm.expectRevert(abi.encodeWithSelector(QorePQC.MalformedAnswer.selector, A_STATUS));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_status_reverting_precompile_reverts() public {
        statusM.setRaw(true, true, "");
        vm.expectRevert(abi.encodeWithSelector(QorePQC.PrecompileUnavailable.selector, A_STATUS));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_status_non_canonical_registered_reverts() public {
        bytes memory b = abi.encodePacked(uint256(2), uint256(1), uint256(0x80), uint256(1), uint256(2592), new bytes(2592));
        _rawStatus(b);
        vm.expectRevert(abi.encodeWithSelector(QorePQC.MalformedAnswer.selector, A_STATUS));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_status_non_canonical_proven_reverts() public {
        bytes memory b = abi.encodePacked(uint256(1), uint256(1), uint256(0x80), uint256(7), uint256(2592), new bytes(2592));
        _rawStatus(b);
        vm.expectRevert(abi.encodeWithSelector(QorePQC.MalformedAnswer.selector, A_STATUS));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_status_wrong_offset_reverts() public {
        _rawStatus(_status(true, 1, 0x60, true, 2592, 2592));
        vm.expectRevert(abi.encodeWithSelector(QorePQC.MalformedAnswer.selector, A_STATUS));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_status_declared_length_beyond_data_reverts() public {
        _rawStatus(_status(true, 1, 0x80, true, 5000, 2592));
        vm.expectRevert(abi.encodeWithSelector(QorePQC.MalformedAnswer.selector, A_STATUS));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_status_huge_declared_length_reverts() public {
        _rawStatus(_status(true, 1, 0x80, true, type(uint256).max, 2592));
        vm.expectRevert(abi.encodeWithSelector(QorePQC.MalformedAnswer.selector, A_STATUS));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_status_wrong_algorithm_reverts() public {
        _rawStatus(_status(true, 2, 0x80, true, 2592, 2592));
        vm.expectRevert(abi.encodeWithSelector(QorePQC.WrongAlgorithm.selector, uint8(2)));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_status_algorithm_overflow_reverts() public {
        _rawStatus(_status(true, 300, 0x80, true, 2592, 2592));
        vm.expectRevert(abi.encodeWithSelector(QorePQC.MalformedAnswer.selector, A_STATUS));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_status_wrong_key_length_reverts() public {
        _rawStatus(_status(true, 1, 0x80, true, 2591, 2592));
        vm.expectRevert(abi.encodeWithSelector(QorePQC.WrongKeyLength.selector, uint256(2591)));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_status_not_registered_reverts() public {
        _rawStatus(_status(false, 1, 0x80, true, 2592, 2592));
        vm.expectRevert(abi.encodeWithSelector(QorePQC.NoPqcKey.selector, owner));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_status_possession_not_proven_reverts() public {
        _rawStatus(_status(true, 1, 0x80, false, 2592, 2592));
        vm.expectRevert(abi.encodeWithSelector(QorePQC.KeyNotProven.selector, owner));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_verify_empty_return_reverts() public {
        verifyM.setRaw(true, false, "");
        vm.expectRevert(abi.encodeWithSelector(QorePQC.PrecompileUnavailable.selector, A_VERIFY));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_verify_reverting_precompile_reverts() public {
        verifyM.setRaw(true, true, "");
        vm.expectRevert(abi.encodeWithSelector(QorePQC.PrecompileUnavailable.selector, A_VERIFY));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_verify_short_return_reverts() public {
        verifyM.setRaw(true, false, new bytes(31));
        vm.expectRevert(abi.encodeWithSelector(QorePQC.MalformedAnswer.selector, A_VERIFY));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_verify_long_return_reverts() public {
        verifyM.setRaw(true, false, abi.encodePacked(uint256(1), uint256(1)));
        vm.expectRevert(abi.encodeWithSelector(QorePQC.MalformedAnswer.selector, A_VERIFY));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_verify_non_canonical_true_reverts() public {
        verifyM.setRaw(true, false, abi.encode(uint256(2)));
        vm.expectRevert(abi.encodeWithSelector(QorePQC.MalformedAnswer.selector, A_VERIFY));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_verify_max_word_reverts() public {
        verifyM.setRaw(true, false, abi.encode(type(uint256).max));
        vm.expectRevert(abi.encodeWithSelector(QorePQC.MalformedAnswer.selector, A_VERIFY));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_verify_false_reverts_BadPqcSignature() public {
        verifyM.setRaw(true, false, abi.encode(false));
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_inactive_precompile_empty_code_reverts() public {
        // what an inactive precompile looks like: the call succeeds with no data
        vm.etch(A_VERIFY, hex"00");
        vm.etch(A_STATUS, hex"00");
        vm.expectRevert(abi.encodeWithSelector(QorePQC.PrecompileUnavailable.selector, A_STATUS));
        c.checkIn(id, 2, exp(), new bytes(4627));
    }

    function test_every_action_fails_closed_when_precompiles_are_off() public {
        toOpen(id);
        bytes memory share = "s";
        uint64 e = exp();
        bytes memory sg = shareSig(id, 0, share, e, g0);
        vm.etch(A_VERIFY, hex"00");
        vm.etch(A_STATUS, hex"00");
        vm.expectRevert(abi.encodeWithSelector(QorePQC.PrecompileUnavailable.selector, A_STATUS));
        c.releaseShare(id, 1, 0, share, e, sg);
    }
}
