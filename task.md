# task.md

## Phase 0: Setup
- [x] Repo `codicil` (private until submission, MIT), git identity 0xkinno, hooks, attribution workflow, .gitignore, hygiene script
- [x] Clone references, write reference/STUDY.md, BEAT.md, ABSORB.md, NAMES.txt
- [ ] Scaffold with `npx create-qorechain-dapp` (record the template and credit it), then shape into the layout in Section 8
- [ ] Install the QoreChain Build GitHub App on the repo (Kinnoski, Section 19) and confirm commits show in the fest feed

## Phase 1: Probe (G4)
- [ ] Commit FINDINGS_PREREG.md, run F1 to F10, generate FINDINGS.md, start FRICTION.md
- [ ] Ship Weeks badges from real use: first hybrid tx, first QoreSeal key, first contract with a PQC check

## Phase 2: Contract
- [x] QorePQC.sol fail-closed, CodicilEstate.sol complete, texts rebuilt on chain
- [x] 60+ Foundry tests incl. malformed precompile, fuzz, 6 invariants; tests.txt generated (134 passing)
- [ ] Deploy to diana; deployments/diana.json; QCAI Stage 1, fixes, Stage 2; docs/AUDIT.md

## Phase 3: Crypto + chain library
- [x] lib/crypto: seal bundle, Shamir 2-of-3, reseal-to-heir, open; vitest round trips + negative tests (A1, A2, A13)
- [ ] lib/identity: QoreX (signArbitrary, capabilities) + browser key (encrypted IndexedDB, backup file)
- [ ] lib/chain: register ML-DSA-87 with PoP, register KEM key, recipient card, handles resolve, read estate from events, write via relayer

## Phase 4: Server functions
- [ ] /api/relay allowlist + simulate + rate limit; /api/fund; /api/tick; /api/keeper; persistent counters in KV
- [ ] Keeper agent key linked with one-selector spending rule (F9 evidence), 30-day expiry shown

## Phase 5: Product UI
- [ ] DESIGN.md, fonts, tokens, mark, SVG set
- [ ] Landing, /seal, /estate, /guardian, /heir, /card, /lab, /proof, /docs, /tx receipts
- [ ] Try it as a family judge door; prebuilt released estate (recorded live run)
- [ ] Guided tour with render mode
- [ ] Design pass 1 and 2 from captures

## Phase 6: Break and prove
- [ ] 13 attacks + 4 liveness runs on diana; attacks.json; proof-summary.ts
- [ ] npm run verify (public chain only) + daily verify.yml + receipts re-check with @qorechain/qore-cli
- [ ] QoreScan CBOM in docs/proof
- [ ] Playwright e2e: full family loop with qorex-wallet-mock and with browser keys; 7 viewports; overlap checks

## Phase 7: Docs and submission
- [ ] THREAT_MODEL.md, SOURCES.md, evidence.md, proof.md, progress.md, milestone.md, AI_USAGE.md
- [ ] README generated from proof files
- [ ] Demo video <= 3:00 (Section 17), uploaded
- [ ] Project page complete (Section 18); SUBMISSION_QORECHAIN.md mirrors every field
- [ ] Final gates: G7 judge review, G8 judge-agent red team, hygiene, attribution check, freeze
