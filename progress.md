# progress.md

Dated log, one line per change.

- 2026-11-29: Repository initialised. Git identity, commit-msg hook, attribution gate, ignore rules and hygiene script added.
- 2026-11-29: Task list created from the build plan (task.md).
- 2026-11-29: QorePQC.sol (fail-closed decode of both precompiles) and CodicilEstate.sol written; texts rebuilt on chain; repinHeir added.
- 2026-11-29: Foundry suite added: unit, malformed precompile answers, fuzz, six invariants; 134 passing; `scripts/record-tests.sh` writes docs/proof/tests.txt.
- 2026-11-29: Findings questions F1 to F10 pre-registered (docs/FINDINGS_PREREG.md, commit 7033dbd) before any probe was run.
- 2026-11-29: Probes F1, F2, F10 run against diana; both precompiles answer with the documented ABI, state overrides drop them, browser reads are open (CORS *).
- 2026-11-29: lib/crypto added (seal bundle, 2-of-3 Shamir, guardian reseal, heir open, owner copy); 14 unit tests including attacks A1, A2, A13.
- 2026-11-29: Testnet-only accounts generated (mnemonics stay in gitignored .keys/); public addresses in docs/proof/accounts.json.
