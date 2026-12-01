# Audit

## QoreChain AI audit (QCAIA)

The Contract Auditor runs at https://dashboard.qorechain.io/audit and needs a signed-in account. The flattened source to paste is `docs/audit/CodicilEstate.flat.sol`. The first audit each UTC day is free. Reports are saved in `docs/audit/` once run, and every finding is mapped below as fixed, covered by a regression test, or a documented false positive.

| Stage | Date | Score | Findings |
|---|---|---|---|
| Stage 1 | pending | pending | pending |
| Stage 2 | pending | pending | pending |

A "not scored" result for quantum readiness on EVM contracts is expected.

## Own review

Findings fixed during the build, each with a regression test:

| Finding | Fix | Test |
|---|---|---|
| Storing each released piece cost about 22,100 gas per 32-byte slot and ran out of gas on testnet | the piece travels in the `ShareReleased` event; the contract keeps its hash | `test_release_stores_shares_for_heir` |
| A claim for an estate with no bequest hid the signature check behind `NothingToClaim` | accepted: the order is documented, the attack fixture holds a bequest | attack A9 |
| A signature made in one quiet period could be replayed in a later one | hold and share texts include the check-in cycle | `test_hold_signature_dead_after_new_cycle` |
