# FRICTION

Things that contradicted the chain documentation or cost time, reported for the sponsor. Kept out of the README headline.

- The install script at foundry.paradigm.xyz is not needed in sandboxed builds; the release tarball works directly. (Tooling note, not a chain issue.)
- `pqcVerify` returns `false` for a wrong-length key or signature instead of reverting, which is safe but means a contract must check lengths itself to give a precise error.
- `eth_call` with any state-override object (even an empty one) returns empty data for the PQC precompiles, as the FAQ says; measured in F2.
