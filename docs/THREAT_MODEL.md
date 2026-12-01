# Threat model

## What is protected

The letter (confidentiality until release, then only for the named heir), the bequest (only the named heir's ML-DSA-87 key can claim it), and the clock (only the owner's ML-DSA-87 key can reset it).

## Who can do what

| Party | Can | Cannot |
|---|---|---|
| Owner | read their own letter, check in, amend, revoke before release | be impersonated without the ML-DSA-87 key |
| Heir | open the letter after release, claim the bequest | open before release (needs K_release); claim with a rotated key |
| One guardian | press Hold once per cycle, release their own piece after grace | open anything alone |
| All three guardians | rebuild K_release | open the letter (needs K_heir) |
| Relayer and server | refuse to relay, see ciphertext, pay gas | forge a signature, read a letter, redirect a claim |
| Public | read ciphertext on chain | open anything |
| Quantum attacker breaking X25519 | read the public record | open any envelope (the ML-KEM-1024 half holds) |

## Attacks run on testnet

See `docs/proof/attacks.json` and the `/lab` page. Each chain attack has a transaction the contract refused. Off-chain attacks have a transcript that uses the real envelopes read back from the public record.

## Stated limits

1. **Collusion before the owner goes quiet.** Two guardians colluding with the heir can open early: the guardians' pieces and the heir's piece together are enough. This is the same trust people place in executors. Codicil makes it need three people, two of whom the owner chose for exactly that reason, and every early release attempt on chain is refused and logged.
2. **Demo guardians run on the server.** The judge door uses three server-held guardians so a release can be shown without three people. A server that holds a guardian's sealing key can release that guardian's piece. They are labelled in the app. Real estates name real people.
3. **The relayer can stop relaying.** Anyone can relay, and users with funds may send their own transactions. The relayer is a convenience, never an authority.
4. **Time is `block.timestamp`.** Measured drift against wall clock is a few seconds (see `docs/FINDINGS.md`, F5). Quiet times are at least 120 seconds in the contract; real use is 30 days or more.
5. **Demo pace is not a safety setting.** Short quiet times are flagged on chain (`demoPace`) and in the app.
6. **Heir key rotation.** If an heir's ML-DSA-87 key rotates after sealing, claims fail with `HeirKeyChanged` until two guardians co-sign a re-pin of the same account. A lost sealing key cannot be recovered by guardians; the owner amends the estate.
7. **Browser storage.** Identities are stored in the browser's local storage for this demo, with a backup file. A person who loses it loses access. The seed is the key.
8. **Testnet only.** The contract is unaudited by a third party. The QoreChain AI audit is a second look, not a formal audit.
9. **The web app is served by us.** A hostile web server could ship hostile code. The open source repository and the daily verify job let anyone check the deployed contract and the public record without trusting the site.
10. **QoreX wallet signing depends on the wallet build.** An owner may sign through QoreX `signArbitrary`; the site probes it with one readable sign-in message and checks the signature against the key registered on chain. Builds that refuse message signing cannot be used for this, and heirs and guardians sign with browser keys because a site cannot register encryption keys in the wallet.
11. **The sealing construction is pending external review** by its authors before 1.0.
