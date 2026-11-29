# DECISIONS

Every decision taken without asking, with the reason.

| Date | Decision | Reason |
|---|---|---|
| 2026-11-29 | Commit trailers for tool attribution are never added; a commit-msg hook strips them | Owner instruction: 0xkinno is the sole author and contributor |
| 2026-11-29 | Temporary commit email is the generic GitHub noreply form until the numeric one is supplied | Required by the commit identity rule; history is rewritten while the repo is young |
| 2026-11-29 | Reference material and the full build brief live only in the gitignored `reference/` folder | Nothing about other builds may appear in tracked files |
