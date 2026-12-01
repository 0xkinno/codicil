# FRICTION

Things that contradicted the chain documentation or cost time, reported for the sponsor. Kept out of the README headline.

- The install script at foundry.paradigm.xyz is not needed in sandboxed builds; the release tarball works directly. (Tooling note, not a chain issue.)
- `pqcVerify` returns `false` for a wrong-length key or signature instead of reverting, which is safe but means a contract must check lengths itself to give a precise error.
- `eth_call` with any state-override object (even an empty one) returns empty data for the PQC precompiles, as the FAQ says; measured in F2.
- QoreX `signArbitrary` is refused by the current wallet profile ("not yet supported") and neither mock profile lists `signArbitrary` in `capabilities`, although the manual says to test that list. Codicil therefore probes with one harmless message instead of trusting the list.
- A site cannot register a person's ML-KEM-1024 key through QoreX yet, so heirs and guardians use keys created in the page.
- Fest tokens exist as bank coins; using fUSD from Solidity needs `MsgConvertCoin` first (found when a bequest deposit reverted with `TransferFailed`).
