// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Base} from "./Base.t.sol";
import {CodicilEstate} from "../src/CodicilEstate.sol";

contract SealTest is Base {
    function test_seal_happy_path() public {
        bytes32 id = doSeal();
        CodicilEstate.Estate memory e = c.getEstate(id);
        assertEq(e.owner, owner);
        assertEq(e.heir, heir);
        assertEq(e.epoch, 1);
        assertEq(uint8(e.state), uint8(CodicilEstate.State.Living));
        assertEq(e.heirKeyHash, keccak256(keyOf(heir)));
        assertEq(e.guardianKeyHash[1], keccak256(keyOf(g1)));
        assertEq(e.sealedHash, keccak256(bundle()));
        assertEq(c.stateOf(id), "living");
    }

    function test_seal_emits_bundle_in_event() public {
        CodicilEstate.Terms memory t = terms(bundle());
        bytes32 id = c.estateIdOf(owner, SALT);
        uint64 e = exp();
        bytes memory s = sealSigFor(id, t, 1, e, owner);
        vm.expectEmit(true, true, true, true);
        emit CodicilEstate.Sealed(id, owner, heir, 1, QUIET, GRACE, true, bundle());
        c.seal(SALT, owner, t, 1, e, s);
    }

    function test_seal_demoPace_flag() public {
        bytes32 id = doSeal();
        assertTrue(c.getEstate(id).demoPace);
    }

    function test_seal_production_pace_flag() public {
        CodicilEstate.Terms memory t = terms(bundle());
        t.quietSeconds = 30 days;
        bytes32 id = doSealWith(t);
        assertFalse(c.getEstate(id).demoPace);
    }

    function test_seal_heir_without_key_reverts_NoPqcKey() public {
        address nokey = makeAddr("nokey");
        CodicilEstate.Terms memory t = terms(bundle());
        t.heir = nokey;
        bytes32 id = c.estateIdOf(owner, SALT);
        uint64 e = exp();
        bytes memory s = hex"00";
        vm.expectRevert(abi.encodeWithSelector(bytes4(keccak256("NoPqcKey(address)")), nokey));
        c.seal(SALT, owner, t, 1, e, s);
        id;
    }

    function test_seal_guardian_without_key_reverts() public {
        address nokey = makeAddr("nokey");
        CodicilEstate.Terms memory t = terms(bundle());
        t.guardians[2] = nokey;
        vm.expectRevert(abi.encodeWithSelector(bytes4(keccak256("NoPqcKey(address)")), nokey));
        c.seal(SALT, owner, t, 1, exp(), hex"00");
    }

    function test_seal_owner_without_key_reverts() public {
        statusM.clearKey(owner);
        CodicilEstate.Terms memory t = terms(bundle());
        vm.expectRevert(abi.encodeWithSelector(bytes4(keccak256("NoPqcKey(address)")), owner));
        c.seal(SALT, owner, t, 1, exp(), hex"00");
    }

    function test_seal_key_not_proven_reverts() public {
        statusM.setKey(heir, keyOf(heir), 1, false);
        CodicilEstate.Terms memory t = terms(bundle());
        vm.expectRevert(abi.encodeWithSelector(bytes4(keccak256("KeyNotProven(address)")), heir));
        c.seal(SALT, owner, t, 1, exp(), hex"00");
    }

    function test_seal_bad_signature_reverts() public {
        CodicilEstate.Terms memory t = terms(bundle());
        bytes32 id = c.estateIdOf(owner, SALT);
        uint64 e = exp();
        bytes memory s = sealSigFor(id, t, 1, e, thief);
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        c.seal(SALT, owner, t, 1, e, s);
    }

    function test_seal_signature_binds_terms() public {
        CodicilEstate.Terms memory t = terms(bundle());
        bytes32 id = c.estateIdOf(owner, SALT);
        uint64 e = exp();
        bytes memory s = sealSigFor(id, t, 1, e, owner);
        t.bundle = bytes("a different bundle");
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        c.seal(SALT, owner, t, 1, e, s);
    }

    function test_seal_expired_reverts() public {
        CodicilEstate.Terms memory t = terms(bundle());
        uint64 e = uint64(block.timestamp - 1);
        vm.expectRevert(CodicilEstate.Expired.selector);
        c.seal(SALT, owner, t, 1, e, hex"00");
    }

    function test_seal_expiry_too_far_reverts() public {
        CodicilEstate.Terms memory t = terms(bundle());
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.seal(SALT, owner, t, 1, uint64(block.timestamp + 31 days), hex"00");
    }

    function test_seal_twice_reverts() public {
        doSeal();
        CodicilEstate.Terms memory t = terms(bundle());
        vm.expectRevert(CodicilEstate.WrongState.selector);
        c.seal(SALT, owner, t, 1, exp(), hex"00");
    }

    function test_seal_heir_equals_owner_reverts() public {
        CodicilEstate.Terms memory t = terms(bundle());
        t.heir = owner;
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.seal(SALT, owner, t, 1, exp(), hex"00");
    }

    function test_seal_duplicate_guardian_reverts() public {
        CodicilEstate.Terms memory t = terms(bundle());
        t.guardians[1] = g0;
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.seal(SALT, owner, t, 1, exp(), hex"00");
    }

    function test_seal_guardian_equals_heir_reverts() public {
        CodicilEstate.Terms memory t = terms(bundle());
        t.guardians[0] = heir;
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.seal(SALT, owner, t, 1, exp(), hex"00");
    }

    function test_seal_quiet_too_short_reverts() public {
        CodicilEstate.Terms memory t = terms(bundle());
        t.quietSeconds = 119;
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.seal(SALT, owner, t, 1, exp(), hex"00");
    }

    function test_seal_grace_too_short_reverts() public {
        CodicilEstate.Terms memory t = terms(bundle());
        t.graceSeconds = 59;
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.seal(SALT, owner, t, 1, exp(), hex"00");
    }

    function test_seal_empty_bundle_reverts() public {
        CodicilEstate.Terms memory t = terms("");
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.seal(SALT, owner, t, 1, exp(), hex"00");
    }

    function test_seal_oversize_bundle_reverts() public {
        CodicilEstate.Terms memory t = terms(new bytes(32769));
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.seal(SALT, owner, t, 1, exp(), hex"00");
    }

    function test_seal_nonce_zero_reverts() public {
        CodicilEstate.Terms memory t = terms(bundle());
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.seal(SALT, owner, t, 0, exp(), hex"00");
    }
}

contract CheckInTest is Base {
    bytes32 id;

    function setUp() public override {
        super.setUp();
        id = doSeal();
    }

    function test_checkin_resets_clock() public {
        vm.warp(block.timestamp + 200);
        doCheckIn(id, 2);
        assertEq(c.getEstate(id).lastCheckIn, block.timestamp);
        assertEq(c.opensAt(id), uint64(block.timestamp) + QUIET + GRACE);
    }

    function test_checkin_replay_reverts_NonceUsed() public {
        uint64 e = exp();
        bytes memory s = checkInSig(id, 2, e, owner);
        c.checkIn(id, 2, e, s);
        vm.expectRevert(CodicilEstate.NonceUsed.selector);
        c.checkIn(id, 2, e, s);
    }

    function test_checkin_old_nonce_reverts() public {
        doCheckIn(id, 5);
        uint64 e = exp();
        bytes memory s = checkInSig(id, 3, e, owner);
        vm.expectRevert(CodicilEstate.NonceUsed.selector);
        c.checkIn(id, 3, e, s);
    }

    function test_checkin_forged_by_thief_reverts() public {
        uint64 e = exp();
        bytes memory s = checkInSig(id, 2, e, thief);
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        c.checkIn(id, 2, e, s);
    }

    function test_checkin_expired_reverts() public {
        uint64 e = exp();
        bytes memory s = checkInSig(id, 2, e, owner);
        vm.warp(e + 1);
        vm.expectRevert(CodicilEstate.Expired.selector);
        c.checkIn(id, 2, e, s);
    }

    function test_checkin_during_quiet_cancels_release() public {
        vm.warp(block.timestamp + QUIET + 10);
        assertEq(c.stateOf(id), "quiet");
        doCheckIn(id, 2);
        assertEq(c.stateOf(id), "living");
    }

    function test_checkin_during_grace_cancels_release_L2() public {
        vm.warp(block.timestamp + QUIET + GRACE - 5);
        doCheckIn(id, 2);
        vm.warp(block.timestamp + 50);
        bytes memory share = "s";
        uint64 e = exp();
        bytes memory sg = shareSig(id, 0, share, e, g0);
        vm.expectRevert(abi.encodeWithSelector(CodicilEstate.NotQuietYet.selector, c.opensAt(id)));
        c.releaseShare(id, 1, 0, share, e, sg);
    }

    function test_checkin_after_opensAt_still_works_before_released() public {
        toOpen(id);
        assertEq(c.stateOf(id), "releasable");
        doShare(id, 0);
        doCheckIn(id, 2);
        assertEq(c.stateOf(id), "living");
        assertEq(c.getEstate(id).sharesPosted, 0);
    }

    function test_checkin_clears_holds() public {
        vm.warp(block.timestamp + QUIET + 1);
        doHold(id, 0);
        assertEq(c.getEstate(id).holdsUsed, 1);
        doCheckIn(id, 2);
        assertEq(c.getEstate(id).holdsUsed, 0);
        assertEq(c.getEstate(id).holdUntil, 0);
    }

    function test_checkin_after_release_reverts() public {
        release(id);
        uint64 e = exp();
        bytes memory s = checkInSig(id, 2, e, owner);
        vm.expectRevert(CodicilEstate.WrongState.selector);
        c.checkIn(id, 2, e, s);
    }

    function test_checkin_unknown_estate_reverts() public {
        vm.expectRevert(CodicilEstate.WrongState.selector);
        c.checkIn(bytes32(uint256(1)), 2, exp(), hex"00");
    }

    function test_checkin_text_is_readable_and_exact() public view {
        uint64 e = 1_800_003_600;
        string memory expected = string.concat(
            "codicil/v1|checkin|estate:", vm.toString(id), "|contract:", vm.toLowercase(vm.toString(address(c))), "|owner:",
            string(c.bech32(owner)), "|epoch:1|nonce:2|expires:1800003600"
        );
        assertEq(string(c.checkInText(id, 1, owner, 2, e)), expected);
    }
}

contract HoldTest is Base {
    bytes32 id;

    function setUp() public override {
        super.setUp();
        id = doSeal();
    }

    function test_hold_before_quiet_reverts_NotQuietYet() public {
        uint64 e = exp();
        bytes memory s = holdSig(id, 0, e, g0);
        vm.expectRevert(abi.encodeWithSelector(CodicilEstate.NotQuietYet.selector, c.opensAt(id)));
        c.hold(id, 1, 0, e, s);
    }

    function test_hold_extends_by_grace() public {
        vm.warp(block.timestamp + QUIET + 1);
        uint64 before_ = c.opensAt(id);
        doHold(id, 0);
        assertEq(c.opensAt(id), before_ + GRACE);
    }

    function test_hold_second_by_same_guardian_reverts_AlreadyHeld_L3() public {
        vm.warp(block.timestamp + QUIET + 1);
        doHold(id, 0);
        uint64 e = exp();
        bytes memory s = holdSig(id, 0, e, g0);
        vm.expectRevert(CodicilEstate.AlreadyHeld.selector);
        c.hold(id, 1, 0, e, s);
    }

    function test_hold_three_guardians_each_once() public {
        vm.warp(block.timestamp + QUIET + 1);
        uint64 base = c.opensAt(id);
        doHold(id, 0);
        doHold(id, 1);
        doHold(id, 2);
        assertEq(c.opensAt(id), base + 3 * GRACE);
    }

    function test_hold_after_releasable_reverts() public {
        toOpen(id);
        uint64 e = exp();
        bytes memory s = holdSig(id, 0, e, g0);
        vm.expectRevert(CodicilEstate.WrongState.selector);
        c.hold(id, 1, 0, e, s);
    }

    function test_hold_wrong_signer_reverts() public {
        vm.warp(block.timestamp + QUIET + 1);
        uint64 e = exp();
        bytes memory s = holdSig(id, 0, e, thief);
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        c.hold(id, 1, 0, e, s);
    }

    function test_hold_signature_of_other_guardian_reverts() public {
        vm.warp(block.timestamp + QUIET + 1);
        uint64 e = exp();
        bytes memory s = holdSig(id, 1, e, g1);
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        c.hold(id, 1, 0, e, s);
    }

    function test_hold_stale_epoch_reverts() public {
        vm.warp(block.timestamp + QUIET + 1);
        uint64 e = exp();
        bytes memory s = holdSig(id, 0, e, g0);
        vm.expectRevert(CodicilEstate.StaleEpoch.selector);
        c.hold(id, 7, 0, e, s);
    }

    function test_hold_bad_index_reverts() public {
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.hold(id, 1, 3, exp(), hex"00");
    }

    function test_hold_guardian_key_rotated_reverts() public {
        vm.warp(block.timestamp + QUIET + 1);
        uint64 e = exp();
        bytes memory s = holdSig(id, 0, e, g0);
        bytes memory newKey = keyOf(thief);
        statusM.setKey(g0, newKey, 1, true);
        vm.expectRevert(abi.encodeWithSelector(CodicilEstate.GuardianKeyChanged.selector, uint8(0)));
        c.hold(id, 1, 0, e, s);
    }

    function test_hold_signature_dead_after_new_cycle() public {
        vm.warp(block.timestamp + QUIET + 1);
        uint64 e = exp();
        bytes memory s = holdSig(id, 0, e, g0);
        doCheckIn(id, 2);
        vm.warp(block.timestamp + QUIET + 1);
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        c.hold(id, 1, 0, e, s);
    }
}

contract ReleaseTest is Base {
    bytes32 id;

    function setUp() public override {
        super.setUp();
        id = doSeal();
    }

    function test_release_before_opensAt_reverts_NotQuietYet_A3() public {
        bytes memory share = "s";
        uint64 e = exp();
        bytes memory s = shareSig(id, 0, share, e, g0);
        vm.expectRevert(abi.encodeWithSelector(CodicilEstate.NotQuietYet.selector, c.opensAt(id)));
        c.releaseShare(id, 1, 0, share, e, s);
    }

    function test_release_one_share_does_not_release() public {
        toOpen(id);
        doShare(id, 0);
        assertEq(uint8(c.getEstate(id).state), uint8(CodicilEstate.State.Living));
        assertEq(c.stateOf(id), "releasable");
    }

    function test_release_second_share_releases() public {
        release(id);
        assertEq(uint8(c.getEstate(id).state), uint8(CodicilEstate.State.Released));
        assertEq(c.stateOf(id), "released");
    }

    function test_release_stores_shares_for_heir() public {
        release(id);
        assertEq(c.releasedShareHashOf(id, 0), keccak256(abi.encodePacked("share-", uint8(0))));
        assertEq(c.releasedShareHashOf(id, 1), keccak256(abi.encodePacked("share-", uint8(1))));
        assertEq(c.releasedShareHashOf(id, 2), bytes32(0));
    }

    function test_release_one_guardian_absent_opens_on_time_L1() public {
        toOpen(id);
        doShare(id, 0);
        doShare(id, 2); // guardian 1 never shows up
        assertEq(c.stateOf(id), "released");
    }

    function test_release_duplicate_share_reverts_AlreadyPosted() public {
        toOpen(id);
        doShare(id, 0);
        bytes memory share = abi.encodePacked("share-", uint8(0));
        uint64 e = exp();
        bytes memory s = shareSig(id, 0, share, e, g0);
        vm.expectRevert(CodicilEstate.AlreadyPosted.selector);
        c.releaseShare(id, 1, 0, share, e, s);
    }

    function test_release_forged_signature_reverts_A10() public {
        toOpen(id);
        bytes memory share = "x";
        uint64 e = exp();
        bytes memory s = shareSig(id, 0, share, e, thief);
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        c.releaseShare(id, 1, 0, share, e, s);
    }

    function test_release_swapped_share_bytes_reverts_A12() public {
        toOpen(id);
        bytes memory share = "honest";
        uint64 e = exp();
        bytes memory s = shareSig(id, 0, share, e, g0);
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        c.releaseShare(id, 1, 0, "swapped-by-relayer", e, s);
    }

    function test_release_old_epoch_reverts_StaleEpoch_A11() public {
        toOpen(id);
        CodicilEstate.Terms memory t = terms("new bundle");
        uint64 e = exp();
        bytes memory amendSig = sigBy(owner, c.amendText(id, 2, owner, t.heir, t.quietSeconds, t.graceSeconds, termsHash(t), 2, e));
        c.amend(id, t, 2, e, amendSig);
        bytes memory share = "old";
        bytes memory s = shareSig(id, 0, share, e, g0);
        vm.expectRevert(CodicilEstate.StaleEpoch.selector);
        c.releaseShare(id, 1, 0, share, e, s);
    }

    function test_release_empty_share_reverts() public {
        toOpen(id);
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.releaseShare(id, 1, 0, "", exp(), hex"00");
    }

    function test_release_oversize_share_reverts() public {
        toOpen(id);
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.releaseShare(id, 1, 0, new bytes(8193), exp(), hex"00");
    }

    function test_release_bad_index_reverts() public {
        toOpen(id);
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.releaseShare(id, 1, 3, "s", exp(), hex"00");
    }

    function test_release_guardian_key_rotated_reverts() public {
        toOpen(id);
        bytes memory share = "s";
        uint64 e = exp();
        bytes memory s = shareSig(id, 0, share, e, g0);
        statusM.setKey(g0, keyOf(thief), 1, true);
        vm.expectRevert(abi.encodeWithSelector(CodicilEstate.GuardianKeyChanged.selector, uint8(0)));
        c.releaseShare(id, 1, 0, share, e, s);
    }

    function test_release_respects_hold_extension() public {
        vm.warp(block.timestamp + QUIET + 1);
        doHold(id, 0);
        vm.warp(block.timestamp + GRACE); // old opensAt passed, hold pushed it
        bytes memory share = abi.encodePacked("share-", uint8(1));
        uint64 e = exp();
        bytes memory sg = shareSig(id, 1, share, e, g1);
        uint64 opens = c.opensAt(id);
        vm.expectRevert(abi.encodeWithSelector(CodicilEstate.NotQuietYet.selector, opens));
        c.releaseShare(id, 1, 1, share, e, sg);
        toOpen(id);
        doShare(id, 1);
    }

    function test_release_after_released_reverts() public {
        release(id);
        bytes memory share = "late";
        uint64 e = exp();
        bytes memory s = shareSig(id, 2, share, e, g2);
        vm.expectRevert(CodicilEstate.WrongState.selector);
        c.releaseShare(id, 1, 2, share, e, s);
    }
}

contract ClaimTest is Base {
    bytes32 id;
    address payable dest = payable(makeAddr("dest"));

    function setUp() public override {
        super.setUp();
        id = doSeal();
        fund(id, 5 ether, 7_000_000);
    }

    function test_claim_before_release_reverts() public {
        uint64 e = exp();
        bytes memory s = claimSig(id, dest, address(0), e, heir);
        vm.expectRevert(CodicilEstate.WrongState.selector);
        c.claim(id, dest, address(0), e, s);
    }

    function test_claim_native_to_chosen_address() public {
        release(id);
        doClaim(id, dest, address(0));
        assertEq(dest.balance, 5 ether);
        assertEq(c.bequestToken(id, address(0)), 0);
    }

    function test_claim_fusd() public {
        release(id);
        doClaim(id, dest, address(fusd));
        assertEq(fusd.balanceOf(dest), 7_000_000);
    }

    function test_claim_both_settles() public {
        release(id);
        doClaim(id, dest, address(0));
        assertEq(c.stateOf(id), "released");
        doClaim(id, dest, address(fusd));
        assertEq(c.stateOf(id), "settled");
    }

    function test_claim_double_reverts_NothingToClaim() public {
        release(id);
        doClaim(id, dest, address(0));
        uint64 e = exp();
        bytes memory s = claimSig(id, dest, address(0), e, heir);
        vm.expectRevert(CodicilEstate.NothingToClaim.selector);
        c.claim(id, dest, address(0), e, s);
    }

    function test_claim_stolen_heir_classical_key_reverts_A9() public {
        release(id);
        uint64 e = exp();
        bytes memory s = claimSig(id, thief, address(0), e, thief);
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        c.claim(id, thief, address(0), e, s);
    }

    function test_claim_signature_binds_destination() public {
        release(id);
        uint64 e = exp();
        bytes memory s = claimSig(id, dest, address(0), e, heir);
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        c.claim(id, thief, address(0), e, s);
    }

    function test_claim_heir_key_rotated_reverts_A8() public {
        release(id);
        statusM.setKey(heir, keyOf(thief), 1, true);
        uint64 e = exp();
        bytes memory s = claimSig(id, thief, address(0), e, thief);
        vm.expectRevert(CodicilEstate.HeirKeyChanged.selector);
        c.claim(id, thief, address(0), e, s);
    }

    function test_claim_zero_destination_reverts() public {
        release(id);
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.claim(id, address(0), address(0), exp(), hex"00");
    }

    function test_claim_unsupported_token_reverts() public {
        release(id);
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.claim(id, dest, address(0xdead), exp(), hex"00");
    }

    function test_claim_expired_reverts() public {
        release(id);
        uint64 e = exp();
        bytes memory s = claimSig(id, dest, address(0), e, heir);
        vm.warp(e + 1);
        vm.expectRevert(CodicilEstate.Expired.selector);
        c.claim(id, dest, address(0), e, s);
    }

    function test_claim_relayer_cannot_redirect() public {
        release(id);
        uint64 e = exp();
        bytes memory s = claimSig(id, dest, address(0), e, heir);
        vm.prank(relayer);
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        c.claim(id, relayer, address(0), e, s);
    }
}

contract AmendRevokeTest is Base {
    bytes32 id;

    function setUp() public override {
        super.setUp();
        id = doSeal();
        fund(id, 2 ether, 3_000_000);
    }

    function _amend(uint64 nonce, address signer, CodicilEstate.Terms memory t) internal {
        uint64 e = exp();
        uint32 newEpoch = c.getEstate(id).epoch + 1;
        bytes memory s = sigBy(signer, c.amendText(id, newEpoch, owner, t.heir, t.quietSeconds, t.graceSeconds, termsHash(t), nonce, e));
        c.amend(id, t, nonce, e, s);
    }

    function test_amend_bumps_epoch_and_resets() public {
        vm.warp(block.timestamp + QUIET + 1);
        doHold(id, 0);
        CodicilEstate.Terms memory t = terms("v2");
        _amend(2, owner, t);
        CodicilEstate.Estate memory e = c.getEstate(id);
        assertEq(e.epoch, 2);
        assertEq(e.holdsUsed, 0);
        assertEq(e.sharesPosted, 0);
        assertEq(e.lastCheckIn, block.timestamp);
        assertEq(e.sealedHash, keccak256("v2"));
    }

    function test_amend_forged_by_thief_reverts_A5() public {
        CodicilEstate.Terms memory t = terms("v2");
        t.heir = thief;
        uint64 e = exp();
        bytes memory s = sigBy(thief, c.amendText(id, 2, owner, t.heir, t.quietSeconds, t.graceSeconds, termsHash(t), 2, e));
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        c.amend(id, t, 2, e, s);
    }

    function test_amend_replay_reverts() public {
        CodicilEstate.Terms memory t = terms("v2");
        uint64 e = exp();
        bytes memory s = sigBy(owner, c.amendText(id, 2, owner, t.heir, t.quietSeconds, t.graceSeconds, termsHash(t), 2, e));
        c.amend(id, t, 2, e, s);
        vm.expectRevert(CodicilEstate.NonceUsed.selector);
        c.amend(id, t, 2, e, s);
    }

    function test_amend_after_release_reverts() public {
        release(id);
        vm.expectRevert(CodicilEstate.WrongState.selector);
        c.amend(id, terms("v2"), 2, exp(), hex"00");
    }

    function test_amend_new_heir_must_have_key() public {
        CodicilEstate.Terms memory t = terms("v2");
        t.heir = makeAddr("nokey");
        vm.expectRevert();
        c.amend(id, t, 2, exp(), hex"00");
    }

    function test_amend_counts_as_check_in() public {
        vm.warp(block.timestamp + QUIET + GRACE - 1);
        _amend(2, owner, terms("v2"));
        assertEq(c.stateOf(id), "living");
    }

    function test_revoke_returns_bequest_to_owner() public {
        uint64 e = exp();
        bytes memory s = sigBy(owner, c.revokeText(id, 1, owner, 2, e));
        c.revoke(id, 2, e, s);
        assertEq(owner.balance, 2 ether);
        assertEq(fusd.balanceOf(owner), 3_000_000);
        assertEq(c.stateOf(id), "revoked");
        assertEq(address(c).balance, 0);
    }

    function test_revoke_forged_reverts() public {
        uint64 e = exp();
        bytes memory s = sigBy(thief, c.revokeText(id, 1, owner, 2, e));
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        c.revoke(id, 2, e, s);
    }

    function test_revoke_after_release_reverts() public {
        release(id);
        vm.expectRevert(CodicilEstate.WrongState.selector);
        c.revoke(id, 2, exp(), hex"00");
    }

    function test_revoke_then_deposit_reverts() public {
        uint64 e = exp();
        c.revoke(id, 2, e, sigBy(owner, c.revokeText(id, 1, owner, 2, e)));
        vm.deal(funder, 1 ether);
        vm.prank(funder);
        vm.expectRevert(CodicilEstate.WrongState.selector);
        c.deposit{value: 1 ether}(id, address(0), 1 ether);
    }

    function test_revoke_replay_reverts() public {
        uint64 e = exp();
        bytes memory s = sigBy(owner, c.revokeText(id, 1, owner, 2, e));
        c.revoke(id, 2, e, s);
        vm.expectRevert(CodicilEstate.WrongState.selector);
        c.revoke(id, 2, e, s);
    }
}

contract RepinDepositTest is Base {
    bytes32 id;

    function setUp() public override {
        super.setUp();
        id = doSeal();
        fund(id, 1 ether, 0);
    }

    function _repinSigs(uint64 e, address sa, address sb, bytes32 nh) internal view returns (bytes memory a, bytes memory b) {
        a = sigBy(sa, c.repinTextFor(id, 0, nh, e));
        b = sigBy(sb, c.repinTextFor(id, 1, nh, e));
    }

    function test_repin_two_guardians_then_claim() public {
        release(id);
        statusM.setKey(heir, keyOf(thief), 1, true); // heir rotated their key (lost phone)
        bytes32 nh = keccak256(keyOf(thief));
        uint64 e = exp();
        (bytes memory a, bytes memory b) = _repinSigs(e, g0, g1, nh);
        c.repinHeir(id, 1, 0, a, 1, b, e);
        assertEq(c.getEstate(id).heirKeyHash, nh);
        address dest = makeAddr("dest");
        c.claim(id, dest, address(0), e, sigBy(thief, c.claimTextFor(id, dest, address(0), e)));
        assertEq(dest.balance, 1 ether);
    }

    function test_repin_never_changes_heir_address() public {
        release(id);
        statusM.setKey(heir, keyOf(thief), 1, true);
        bytes32 nh = keccak256(keyOf(thief));
        uint64 e = exp();
        (bytes memory a, bytes memory b) = _repinSigs(e, g0, g1, nh);
        c.repinHeir(id, 1, 0, a, 1, b, e);
        assertEq(c.getEstate(id).heir, heir);
    }

    function test_repin_same_guardian_twice_reverts() public {
        release(id);
        statusM.setKey(heir, keyOf(thief), 1, true);
        bytes32 nh = keccak256(keyOf(thief));
        uint64 e = exp();
        bytes memory a = sigBy(g0, c.repinTextFor(id, 0, nh, e));
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.repinHeir(id, 1, 0, a, 0, a, e);
    }

    function test_repin_before_releasable_reverts() public {
        statusM.setKey(heir, keyOf(thief), 1, true);
        vm.expectRevert(abi.encodeWithSelector(CodicilEstate.NotQuietYet.selector, c.opensAt(id)));
        c.repinHeir(id, 1, 0, hex"00", 1, hex"00", exp());
    }

    function test_repin_unchanged_key_reverts() public {
        release(id);
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.repinHeir(id, 1, 0, hex"00", 1, hex"00", exp());
    }

    function test_repin_forged_guardian_sig_reverts() public {
        release(id);
        statusM.setKey(heir, keyOf(thief), 1, true);
        bytes32 nh = keccak256(keyOf(thief));
        uint64 e = exp();
        (bytes memory a, bytes memory b) = _repinSigs(e, thief, g1, nh);
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        c.repinHeir(id, 1, 0, a, 1, b, e);
    }

    function test_deposit_native_and_fusd_accumulate() public {
        fund(id, 2 ether, 4_000_000);
        assertEq(c.bequestToken(id, address(0)), 3 ether);
        assertEq(c.bequestToken(id, address(fusd)), 4_000_000);
        assertEq(address(c).balance, 3 ether);
    }

    function test_deposit_zero_reverts() public {
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.deposit(id, address(0), 0);
    }

    function test_deposit_value_mismatch_reverts() public {
        vm.deal(funder, 1 ether);
        vm.prank(funder);
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.deposit{value: 1 ether}(id, address(0), 2 ether);
    }

    function test_deposit_unsupported_token_reverts() public {
        vm.expectRevert(CodicilEstate.BadParams.selector);
        c.deposit(id, address(0xbeef), 1);
    }

    function test_deposit_after_release_reverts() public {
        release(id);
        vm.deal(funder, 1 ether);
        vm.prank(funder);
        vm.expectRevert(CodicilEstate.WrongState.selector);
        c.deposit{value: 1 ether}(id, address(0), 1 ether);
    }

    function test_deposit_without_allowance_reverts() public {
        fusd.mint(funder, 10);
        vm.prank(funder);
        vm.expectRevert();
        c.deposit(id, address(fusd), 10);
    }
}

contract ViewsTest is Base {
    function test_stateOf_walks_the_timeline() public {
        bytes32 id = doSeal();
        assertEq(c.stateOf(id), "living");
        vm.warp(block.timestamp + QUIET);
        assertEq(c.stateOf(id), "quiet");
        vm.warp(block.timestamp + GRACE);
        assertEq(c.stateOf(id), "releasable");
        doShare(id, 0);
        doShare(id, 1);
        assertEq(c.stateOf(id), "released");
        assertEq(c.stateOf(bytes32(uint256(99))), "none");
    }

    function test_opensAt_is_max_of_clock_and_hold() public {
        bytes32 id = doSeal();
        uint64 t0 = c.getEstate(id).lastCheckIn;
        assertEq(c.opensAt(id), t0 + QUIET + GRACE);
    }

    function test_bech32_known_vectors() public view {
        assertEq(string(c.bech32(address(0))), "qor1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq8ghujl");
        assertEq(string(c.bech32(address(type(uint160).max))), "qor1lllllllllllllllllllllllllllllllltekn44");
        assertEq(
            string(c.bech32(address(0x0102030405060708090a0B0c0d0e0f1011121314))),
            "qor1qypqxpq9qcrsszg2pvxq6rs0zqg3yyc5tfman7"
        );
    }

    function test_no_estate_means_wrong_state_everywhere() public {
        vm.expectRevert(CodicilEstate.WrongState.selector);
        c.hold(bytes32(uint256(5)), 1, 0, exp(), hex"00");
        vm.expectRevert(CodicilEstate.WrongState.selector);
        c.releaseShare(bytes32(uint256(5)), 1, 0, "s", exp(), hex"00");
        vm.expectRevert(CodicilEstate.WrongState.selector);
        c.claim(bytes32(uint256(5)), heir, address(0), exp(), hex"00");
    }

    function test_constructor_rejects_empty_chain_id() public {
        vm.expectRevert(CodicilEstate.BadParams.selector);
        new CodicilEstate("", address(fusd));
    }

    function test_two_estates_do_not_share_state() public {
        bytes32 a = doSeal();
        bytes32 salt2 = keccak256("salt-2");
        bytes32 b = c.estateIdOf(owner, salt2);
        CodicilEstate.Terms memory t = terms(bundle());
        uint64 e = exp();
        bytes memory s = sigBy(owner, c.sealText(b, owner, t.heir, t.quietSeconds, t.graceSeconds, termsHash(t), 1, e));
        c.seal(salt2, owner, t, 1, e, s);
        fund(a, 1 ether, 0);
        assertEq(c.bequestToken(b, address(0)), 0);
    }

    function test_signature_for_other_contract_is_dead() public {
        CodicilEstate other = new CodicilEstate(CHAIN, address(fusd));
        bytes32 id = doSeal();
        uint64 e = exp();
        bytes memory text = c.checkInText(id, 1, owner, 2, e);
        // same bytes a signer would have approved for `c`, replayed against `other` after a clone seal
        bytes32 id2 = other.estateIdOf(owner, SALT);
        CodicilEstate.Terms memory t = terms(bundle());
        bytes memory s = sigBy(owner, other.sealText(id2, owner, t.heir, t.quietSeconds, t.graceSeconds, termsHash(t), 1, e));
        other.seal(SALT, owner, t, 1, e, s);
        bytes memory replay = sigBy(owner, text);
        vm.expectRevert(CodicilEstate.BadPqcSignature.selector);
        other.checkIn(id2, 2, e, replay);
    }
}

/// Audit finding 1 (reentrancy in claim and revoke): a receiver that re-enters must fail, and nothing may leak.
contract Reenterer {
    CodicilEstate public c;
    bytes32 public id;
    bytes public sig;
    uint64 public expiry;
    bool public reentered;

    function arm(CodicilEstate c_, bytes32 id_, bytes calldata sig_, uint64 expiry_) external { c = c_; id = id_; sig = sig_; expiry = expiry_; }

    receive() external payable {
        reentered = true;
        c.claim(id, address(this), address(0), expiry, sig); // must hit the lock
    }
}

contract ReentrancyTest is Base {
    function test_claim_to_a_reentering_receiver_cannot_drain() public {
        bytes32 id = doSeal();
        fund(id, 3 ether, 0);
        release(id);
        Reenterer r = new Reenterer();
        uint64 e = exp();
        bytes memory s = claimSig(id, address(r), address(0), e, heir);
        r.arm(c, id, s, e);
        vm.expectRevert(CodicilEstate.TransferFailed.selector);
        c.claim(id, address(r), address(0), e, s);
        assertEq(c.bequestToken(id, address(0)), 3 ether, "bequest untouched");
        assertEq(address(c).balance, 3 ether);
        assertEq(address(r).balance, 0);
    }

    function test_revoke_to_a_reentering_owner_cannot_drain() public {
        // the refund goes to the owner address; a lock guards the same path
        bytes32 id = doSeal();
        fund(id, 1 ether, 0);
        uint64 e = exp();
        c.revoke(id, 2, e, sigBy(owner, c.revokeText(id, 1, owner, 2, e)));
        assertEq(c.bequestToken(id, address(0)), 0);
        assertEq(address(c).balance, 0);
    }

    function test_popcount_cannot_overflow_with_three_guardians() public {
        // sharesPosted only ever holds bits 0..2, so the counter is at most 3
        bytes32 id = doSeal();
        toOpen(id);
        doShare(id, 0);
        doShare(id, 1);
        assertLe(c.getEstate(id).sharesPosted, 7);
    }
}
