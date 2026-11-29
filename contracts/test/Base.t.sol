// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {CodicilEstate} from "../src/CodicilEstate.sol";
import {MockPQC} from "./mocks/MockPQC.sol";
import {MockToken} from "./mocks/MockToken.sol";

abstract contract Base is Test {
    address constant A_VERIFY = 0x0000000000000000000000000000000000000a01;
    address constant A_STATUS = 0x0000000000000000000000000000000000000a02;
    string constant CHAIN = "qorechain-diana";

    CodicilEstate c;
    MockToken fusd;
    MockPQC verifyM = MockPQC(A_VERIFY);
    MockPQC statusM = MockPQC(A_STATUS);

    address public owner = makeAddr("owner");
    address public heir = makeAddr("heir");
    address public g0 = makeAddr("g0");
    address public g1 = makeAddr("g1");
    address public g2 = makeAddr("g2");
    address public thief = makeAddr("thief");
    address public relayer = makeAddr("relayer");
    address public funder = makeAddr("funder");

    bytes32 constant SALT = keccak256("salt-1");
    uint64 constant QUIET = 300;
    uint64 constant GRACE = 120;
    uint64 constant DAY = 1 days;

    function setUp() public virtual {
        vm.warp(1_800_000_000);
        vm.etch(A_VERIFY, type(MockPQC).runtimeCode);
        vm.etch(A_STATUS, type(MockPQC).runtimeCode);
        fusd = new MockToken();
        c = new CodicilEstate(CHAIN, address(fusd));
        address[6] memory all = [owner, heir, g0, g1, g2, thief];
        for (uint256 i; i < all.length; ++i) {
            statusM.setKey(all[i], keyOf(all[i]), 1, true);
        }
    }

    // ---- helpers
    function keyOf(address a) public pure returns (bytes memory k) {
        k = new bytes(2592);
        bytes32 h = keccak256(abi.encodePacked("key", a));
        assembly {
            mstore(add(k, 0x20), h)
        }
    }

    function signedBytes(bytes memory text) public pure returns (bytes memory) {
        return bytes.concat("qorechain-msg-v1|", bytes(CHAIN), "|", text);
    }

    /// signature by `who`'s key over the text (fake scheme, see MockPQC)
    function sigBy(address who, bytes memory text) public view returns (bytes memory) {
        return verifyM.sigFor(keyOf(who), signedBytes(text));
    }

    function exp() public view returns (uint64) {
        return uint64(block.timestamp + 1 hours);
    }

    function bundle() public pure returns (bytes memory) {
        return bytes("sealed-bundle-bytes");
    }

    function terms(bytes memory b) public view returns (CodicilEstate.Terms memory t) {
        t.heir = heir;
        t.guardians = [g0, g1, g2];
        t.quietSeconds = QUIET;
        t.graceSeconds = GRACE;
        t.graceSeconds = GRACE;
        t.bundle = b;
    }

    function termsHash(CodicilEstate.Terms memory t) public view returns (bytes32) {
        bytes32[3] memory gh = [keccak256(keyOf(t.guardians[0])), keccak256(keyOf(t.guardians[1])), keccak256(keyOf(t.guardians[2]))];
        return c.termsHashOf(t, keccak256(keyOf(t.heir)), gh);
    }

    function sealSigFor(bytes32 id, CodicilEstate.Terms memory t, uint64 nonce, uint64 expiry, address signer)
        public
        view
        returns (bytes memory)
    {
        bytes memory text = c.sealText(id, owner, t.heir, t.quietSeconds, t.graceSeconds, termsHash(t), nonce, expiry);
        return sigBy(signer, text);
    }

    function doSeal() public returns (bytes32 id) {
        return doSealWith(terms(bundle()));
    }

    function doSealWith(CodicilEstate.Terms memory t) public returns (bytes32 id) {
        id = c.estateIdOf(owner, SALT);
        uint64 e = exp();
        bytes memory s = sealSigFor(id, t, 1, e, owner);
        vm.prank(relayer);
        c.seal(SALT, owner, t, 1, e, s);
    }

    function checkInSig(bytes32 id, uint64 nonce, uint64 expiry, address signer) public view returns (bytes memory) {
        CodicilEstate.Estate memory e = c.getEstate(id);
        return sigBy(signer, c.checkInText(id, e.epoch, owner, nonce, expiry));
    }

    function doCheckIn(bytes32 id, uint64 nonce) public {
        uint64 e = exp();
        c.checkIn(id, nonce, e, checkInSig(id, nonce, e, owner));
    }

    function gAddr(uint8 i) public view returns (address) {
        return i == 0 ? g0 : i == 1 ? g1 : g2;
    }

    function holdSig(bytes32 id, uint8 i, uint64 expiry, address signer) public view returns (bytes memory) {
        return sigBy(signer, c.holdTextFor(id, i, expiry));
    }

    function doHold(bytes32 id, uint8 i) public {
        uint64 e = exp();
        uint32 ep = c.getEstate(id).epoch;
        c.hold(id, ep, i, e, holdSig(id, i, e, gAddr(i)));
    }

    function shareSig(bytes32 id, uint8 i, bytes memory share, uint64 expiry, address signer)
        public
        view
        returns (bytes memory)
    {
        return sigBy(signer, c.shareTextFor(id, i, keccak256(share), expiry));
    }

    function doShare(bytes32 id, uint8 i) public {
        bytes memory share = abi.encodePacked("share-", i);
        uint64 e = exp();
        uint32 ep = c.getEstate(id).epoch;
        c.releaseShare(id, ep, i, share, e, shareSig(id, i, share, e, gAddr(i)));
    }

    function toOpen(bytes32 id) public {
        vm.warp(c.opensAt(id));
    }

    function release(bytes32 id) public {
        toOpen(id);
        doShare(id, 0);
        doShare(id, 1);
    }

    function claimSig(bytes32 id, address to, address token, uint64 expiry, address signer) public view returns (bytes memory) {
        return sigBy(signer, c.claimTextFor(id, to, token, expiry));
    }

    function doClaim(bytes32 id, address to, address token) public {
        uint64 e = exp();
        c.claim(id, to, token, e, claimSig(id, to, token, e, heir));
    }

    function fund(bytes32 id, uint256 nativeAmt, uint256 fusdAmt) public {
        if (nativeAmt > 0) {
            vm.deal(funder, nativeAmt);
            vm.prank(funder);
            c.deposit{value: nativeAmt}(id, address(0), nativeAmt);
        }
        if (fusdAmt > 0) {
            fusd.mint(funder, fusdAmt);
            vm.startPrank(funder);
            fusd.approve(address(c), fusdAmt);
            c.deposit(id, address(fusd), fusdAmt);
            vm.stopPrank();
        }
    }
}
