# Audit

## QoreChain AI audit (QCAIA, Contract Auditor)

Run 1 December 2026 on the flattened source `docs/audit/CodicilEstate.flat.sol`, setting "ethereum". Report: `docs/audit/QCAIA-stage1-2026-12-01.pdf`.

**Result:** Security score 72/100, risk level MEDIUM, 7 items (1 high, 3 medium, 2 low, 1 info). Quantum readiness: "not scored for this setting", which is expected for an EVM contract.

QCAIA reviews pasted source only, with no compile or runtime analysis, and states that findings can be incomplete or wrong. Each item below is mapped to what the code does and to a test.

| # | QCAIA finding | Severity | Verdict | Evidence |
|---|---|---|---|---|
| 1 | Potential reentrancy in `claim()` and `revoke()` | High | Documented false positive, now covered by a regression test. Both functions are `nonReentrant`, update storage before paying, and a failed inner call reverts the outer one. | `ReentrancyTest.test_claim_to_a_reentering_receiver_cannot_drain`, `test_revoke_to_a_reentering_owner_cannot_drain` |
| 2 | Missing access control on critical functions | Medium | By design, not a defect. There is no `msg.sender` authority: every function is authorised by an ML-DSA-87 signature verified by `pqcVerify` against a key read from `pqcKeyStatus`. | forged-signature tests, attacks A4, A5, A9, A10, A12 on diana in `docs/proof/attacks.json` |
| 3 | Potential overflow in `_popcount` | Medium | False positive. The input is a bitmask that only ever holds bits 0 to 2, so the count is at most 3. The loop is on a `uint8` and Solidity 0.8 reverts on overflow anyway. | `ReentrancyTest.test_popcount_cannot_overflow_with_three_guardians`, invariant I2 |
| 4 | Unchecked return values in external calls | Low | False positive. `_pay` and `_pull` check the call result and decode an optional boolean; a failed or false transfer reverts with `TransferFailed`. | `test_deposit_without_allowance_reverts`, `ClaimTest` |
| 5 | Potential front-running in `seal()` | Medium | Not exploitable. The owner's signature covers the estate id, heir, guardians, their pinned key hashes, timing and the hash of the sealed bundle, so a front-runner can only submit the same bytes and pay the gas. | `SealTest.test_seal_signature_binds_terms` |
| 6 | Unbounded loops in `_validateTerms` | Low | False positive. The loops run over a fixed array of three guardians. | `SealTest` |
| 7 | No ERC20 or ERC721 compliance | Info | Accepted by QCAIA: the contract is not a token. | n/a |

No contract change followed from the report, so a second audit would run on identical source. The contract on diana (`0xa0beabd5d170b426d6aa435bd11f3b8f58cbcfdd`) is the audited one.

## Own review

Findings fixed during the build, each with a regression test:

| Finding | Fix | Test |
|---|---|---|
| Storing each released piece cost about 22,100 gas per 32-byte slot and ran out of gas on testnet | the piece travels in the `ShareReleased` event; the contract keeps its hash | `test_release_stores_shares_for_heir` |
| A signature made in one quiet period could be replayed in a later one | hold and share texts include the check-in cycle | `test_hold_signature_dead_after_new_cycle` |
| A claim on an estate with no bequest reaches `NothingToClaim` before the signature check | accepted and documented; the attack fixture holds a bequest | attack A9 |
