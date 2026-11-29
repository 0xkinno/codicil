# Findings pre-registration

Committed before any probe is run. Each question has a script in `scripts/probe/` that writes JSON to `docs/proof/probes/`. `docs/FINDINGS.md` is generated from those files by `scripts/findings.ts`. Negative results are published.

| # | Question | Script |
|---|---|---|
| F1 | Do `pqcVerify` (0x0a01) and `pqcKeyStatus` (0x0a02) answer on diana with the ABI used in `QorePQC.sol`? Is the argument order `(pubkey, signature, message)`? | `probe/precompiles.ts` |
| F2 | Does an `eth_call` carrying a state-override object drop the PQC precompiles? | `probe/override.ts` |
| F3 | Can an account with no ML-DSA key have one registered by a classical-only transaction? What does `pqcKeyStatus` return before and after a key rotation? | `probe/first-registration.ts` |
| F4 | QoreX `signArbitrary`: which exact bytes are signed, and does the contract-side rebuild verify? Is the 4096 limit and the reserved `qorechain-` prefix enforced? | `probe/qorex-text.ts` |
| F5 | Block time on diana over a 2-hour window; drift of `block.timestamp` against wall clock. | `probe/blocktime.ts` |
| F6 | Gas per byte of event calldata; the largest sealed bundle that fits one transaction; cost in QOR. | `probe/bundle-gas.ts` |
| F7 | `@qorechain/handles`: does a real QoreX handle resolve and verify on testnet? | `probe/handles.ts` |
| F8 | `MsgRegisterKEMKey` then `fetchKemKey` round trip; time to visibility. | `probe/kem.ts` |
| F9 | A linked agent key with `allowedEvmCalls` for one selector: is any other selector refused, and with what shape? | `probe/keeper-link.ts` |
| F10 | CORS on the public REST and EVM endpoints: can a browser read them without a gateway? | `probe/cors.ts` |

Anything that contradicts the chain documentation goes into `docs/FRICTION.md`.
