// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {Base} from "./Base.t.sol";
import {CodicilEstate} from "../src/CodicilEstate.sol";

/// Random actors and random time against one estate.
/// I1 no share accepted before opensAt
/// I2 Released only with 2 distinct guardian shares of the current epoch
/// I3 bequest leaves only to the heir-chosen address after Released, or to the owner on revoke
/// I4 the thief's balance never increases
/// I5 no forged signature changes storage
/// I6 the contract's native balance equals the sum of open bequests
contract Handler is Test {
    CodicilEstate public c;
    Base public b;
    bytes32 public id;
    address public owner;
    address public heir;
    address public thief;
    address public dest;
    uint64 public nonce = 1;

    uint256 public thiefStart;
    uint256 public earlyAccepted; // I1
    uint256 public forgedAccepted; // I5
    uint256 public badRelease; // I2
    uint256 public deposited;
    uint256 public paidOut;
    bytes32 public stateFingerprintAfterForgery;

    constructor(Base b_, CodicilEstate c_, bytes32 id_) {
        b = b_;
        c = c_;
        id = id_;
        owner = b.owner();
        heir = b.heir();
        thief = b.thief();
        dest = makeAddr("dest");
        thiefStart = thief.balance;
    }

    function warp(uint32 dt) external {
        vm.warp(block.timestamp + bound(dt, 0, 400));
    }

    function checkIn() external {
        if (c.getEstate(id).state != CodicilEstate.State.Living) return;
        nonce++;
        uint64 e = uint64(block.timestamp + 1 hours);
        try c.checkIn(id, nonce, e, b.checkInSig(id, nonce, e, owner)) {} catch {}
    }

    function hold(uint8 who) external {
        uint8 i = who % 3;
        uint64 e = uint64(block.timestamp + 1 hours);
        uint32 ep = c.getEstate(id).epoch;
        try c.hold(id, ep, i, e, b.holdSig(id, i, e, b.gAddr(i))) {} catch {}
    }

    function share(uint8 who) external {
        uint8 i = who % 3;
        uint64 opens = c.opensAt(id);
        CodicilEstate.Estate memory before_ = c.getEstate(id);
        bytes memory sh = abi.encodePacked("s", i);
        uint64 e = uint64(block.timestamp + 1 hours);
        try c.releaseShare(id, before_.epoch, i, sh, e, b.shareSig(id, i, sh, e, b.gAddr(i))) {
            if (block.timestamp < opens) earlyAccepted++; // I1
            CodicilEstate.Estate memory a = c.getEstate(id);
            if (a.state == CodicilEstate.State.Released && _pop(a.sharesPosted) < 2) badRelease++; // I2
        } catch {}
    }

    function forgedShare(uint8 who, bytes32 seed) external {
        uint8 i = who % 3;
        bytes32 fp = keccak256(abi.encode(c.getEstate(id), c.bequestToken(id, address(0))));
        bytes memory junk = new bytes(4627);
        assembly {
            mstore(add(junk, 0x20), seed)
        }
        uint32 ep = c.getEstate(id).epoch;
        try c.releaseShare(id, ep, i, "forged", uint64(block.timestamp + 1 hours), junk) {
            forgedAccepted++;
        } catch {}
        if (fp != keccak256(abi.encode(c.getEstate(id), c.bequestToken(id, address(0))))) forgedAccepted++;
    }

    function forgedCheckIn(bytes32 seed) external {
        bytes memory junk = new bytes(4627);
        assembly {
            mstore(add(junk, 0x20), seed)
        }
        bytes32 fp = keccak256(abi.encode(c.getEstate(id)));
        try c.checkIn(id, nonce + 5, uint64(block.timestamp + 1 hours), junk) {
            forgedAccepted++;
        } catch {}
        if (fp != keccak256(abi.encode(c.getEstate(id)))) forgedAccepted++;
    }

    function thiefClaims() external {
        uint64 e = uint64(block.timestamp + 1 hours);
        try c.claim(id, thief, address(0), e, b.claimSig(id, thief, address(0), e, thief)) {
            forgedAccepted++;
        } catch {}
    }

    function deposit(uint96 amt) external {
        uint256 a = bound(amt, 1, 1 ether);
        vm.deal(address(this), a);
        try c.deposit{value: a}(id, address(0), a) {
            deposited += a;
        } catch {}
    }

    function heirClaims() external {
        uint64 e = uint64(block.timestamp + 1 hours);
        uint256 before_ = dest.balance;
        try c.claim(id, dest, address(0), e, b.claimSig(id, dest, address(0), e, heir)) {
            paidOut += dest.balance - before_;
        } catch {}
    }

    function ownerRevokes() external {
        if (c.getEstate(id).state != CodicilEstate.State.Living) return;
        nonce++;
        uint64 e = uint64(block.timestamp + 1 hours);
        uint256 before_ = owner.balance;
        bytes memory s = b.sigBy(owner, c.revokeText(id, c.getEstate(id).epoch, owner, nonce, e));
        try c.revoke(id, nonce, e, s) {
            paidOut += owner.balance - before_;
        } catch {}
    }

    function _pop(uint8 x) private pure returns (uint8 n) {
        while (x != 0) {
            n += x & 1;
            x >>= 1;
        }
    }

    receive() external payable {}
}

contract InvariantTest is Base {
    Handler h;

    function setUp() public override {
        super.setUp();
        bytes32 id = doSeal();
        h = new Handler(this, c, id);
        targetContract(address(h));
        bytes4[] memory sels = new bytes4[](10);
        sels[0] = Handler.warp.selector;
        sels[1] = Handler.checkIn.selector;
        sels[2] = Handler.hold.selector;
        sels[3] = Handler.share.selector;
        sels[4] = Handler.forgedShare.selector;
        sels[5] = Handler.forgedCheckIn.selector;
        sels[6] = Handler.thiefClaims.selector;
        sels[7] = Handler.deposit.selector;
        sels[8] = Handler.heirClaims.selector;
        sels[9] = Handler.ownerRevokes.selector;
        targetSelector(FuzzSelector({addr: address(h), selectors: sels}));
    }

    /// I1
    function invariant_no_share_before_opensAt() public view {
        assertEq(h.earlyAccepted(), 0);
    }

    /// I2
    function invariant_released_needs_two_shares() public view {
        assertEq(h.badRelease(), 0);
        CodicilEstate.Estate memory e = c.getEstate(h.id());
        if (e.state == CodicilEstate.State.Released || e.state == CodicilEstate.State.Settled) {
            uint8 n;
            uint8 x = e.sharesPosted;
            while (x != 0) {
                n += x & 1;
                x >>= 1;
            }
            assertGe(n, 2);
        }
    }

    /// I3
    function invariant_bequest_only_to_heir_choice_or_owner() public view {
        uint256 open = c.bequestToken(h.id(), address(0));
        assertEq(h.deposited(), open + h.paidOut());
        assertEq(h.dest().balance + h.owner().balance, h.paidOut());
    }

    /// I4
    function invariant_thief_balance_never_increases() public view {
        assertEq(h.thief().balance, h.thiefStart());
    }

    /// I5
    function invariant_forgeries_change_nothing() public view {
        assertEq(h.forgedAccepted(), 0);
    }

    /// I6
    function invariant_balance_equals_open_bequests() public view {
        assertEq(address(c).balance, c.bequestToken(h.id(), address(0)));
    }
}
