# Evidence

Every claim, with the file, test and transaction that shows it. Transaction hashes come from `docs/proof/recorded-run.json` and `docs/proof/attacks.json`; open them on the explorer with the network switched to Testnet.

| Claim | File | Test or transaction |
|---|---|---|
| Every state change is authorised by an ML-DSA-87 signature checked by `pqcVerify` | `contracts/src/CodicilEstate.sol`, `contracts/src/QorePQC.sol` | `forge test`; recorded run steps seal, check-in, hold, release, claim |
| A malformed or missing precompile answer reverts and is never read as success | `contracts/test/Malformed.t.sol` | 22 tests in `docs/proof/tests.txt` |
| The relay can neither forge nor redirect | `app/api/relay/route.ts`, `lib/chain/client.ts` | attacks A9, A10, A12 in `docs/proof/attacks.json` |
| Release needs silence plus grace | `CodicilEstate.opensAt` | attack A3 (`NotQuietYet`), liveness L2 |
| Two of three guardians open it, one may be absent | `CodicilEstate.releaseShare` | liveness L1 and the recorded run (guardian 1 absent) |
| One Hold per guardian per cycle | `CodicilEstate.hold` | liveness L3 (`AlreadyHeld`) |
| Heir and guardians are pinned at seal | `CodicilEstate._pinKeys` | attack A7 (`NoPqcKey`), `test_claim_heir_key_rotated_reverts_A8` |
| Old pieces die when the owner amends | `CodicilEstate.amend` | attack A11 (`StaleEpoch`) |
| The letter stays sealed against the heir alone, all guardians together, and a broken classical half | `lib/crypto/estate.ts`, `tests/unit/crypto.test.ts` | attacks A1, A2, A13 run on the real bundle read from the chain |
| A full lifecycle works on testnet | `scripts/recorded-run.ts` | `docs/proof/recorded-run.json` |
| Block time and clock drift | `docs/proof/probes/F5-blocktime.json` | `docs/FINDINGS.md` |
| The deployed contract is the one in the repo | `deployments/diana.json` | `npm run verify` |

Evidence states used in the app: OBSERVED (read from the chain just now), REVIEW (needs a person), NOT OBSERVED (absent from bounded reads, which does not mean false).
