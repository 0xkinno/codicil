# DECISIONS

Every decision taken without asking, with the reason.

| Date | Decision | Reason |
|---|---|---|
| 2026-11-29 | Commit trailers for tool attribution are never added; a commit-msg hook strips them | Owner instruction: 0xkinno is the sole author and contributor |
| 2026-11-29 | Temporary commit email is the generic GitHub noreply form until the numeric one is supplied | Required by the commit identity rule; history is rewritten while the repo is young |
| 2026-11-29 | Reference material and the full build brief live only in the gitignored `reference/` folder | Nothing about other builds may appear in tracked files |
| 2026-11-29 | `repinHeir` keeps the heir address fixed and only re-pins the key | Two colluding guardians must not be able to redirect a bequest to a new address; the repin only repairs a rotated signing key |
| 2026-11-29 | Deposits are accepted only while an estate is Living | A deposit after release could be stranded or replayed against an old claim signature |
| 2026-11-29 | Guardian, hold and share calls take an explicit `epoch` argument | Gives the clear `StaleEpoch` error before the signature is checked, and keeps old-epoch shares provably dead |
| 2026-11-29 | Hold and share texts include the check-in cycle (`lastCheckIn`) | A signature made in one quiet period cannot be replayed in a later one |
| 2026-11-29 | The bech32 and hex/decimal text helpers follow the public BIP-173 algorithm | Credited in the README credits; contract lines were rewritten, not copied |
| 2026-11-29 | Used the `create-qorechain-dapp` foundry template (v0.14.0) as the reference for the EVM window flow (`scripts/window.ts` pattern); the repo layout is our own | The brief fixes a layout that differs from the template; the window helper is credited in the README credits |
| 2026-11-29 | Foundry installed from the release tarball, not the install script | The install script URL is refused by the sandbox proxy; the tarball is the same binary |
