# Submission fields (build.qorechain.io)

**Name:** Codicil

**Tagline:** Seal a letter and a bequest. It opens only when you go quiet, only for your heir, and never for a quantum computer.

**Category:** Encrypted Apps

**Description:**

Dana is a flight nurse in Tucson. Her family's savings sit in self-custody and her husband does not know where the seed is. If she dies, the money is gone. If she writes the seed into a will, strangers can read it. If she encrypts it with today's keys and leaves it on a public ledger for twenty years, a quantum computer opens it first.

Codicil is the answer for the longest-lived secret most people ever write. The owner writes one letter, names an heir and three guardians, and taps "I'm here" once in a while. Each tap is an ML-DSA-87 signature checked on chain by pqcVerify. If the owner goes quiet past the time they chose, the contract starts a grace period. After it, two of the three guardians release their pieces, re-sealed to the heir in their own browsers, and only the heir can open the letter and claim the bequest.

No single person can open it early. The heir alone cannot (the key needs the guardians' half). All three guardians together cannot (the key needs the heir's half). The relayer and the public see only ciphertext. A quantum attacker who breaks the classical half of the seal still faces ML-KEM-1024.

It was tried against 13 ways to open it early on QoreChain testnet. 0 opened. One guardian absent, and it still opens on time.

**How it's made:**

Contract: CodicilEstate.sol (Solidity 0.8.28, Foundry). No owner, no admin, no proxy, no ecrecover. Every state change carries an ML-DSA-87 signature that pqcVerify (0x0a01) checks against a key read with pqcKeyStatus (0x0a02). The contract rebuilds the signed QoreSign v1 text itself (estate, contract, epoch, nonce, expiry, signer qor1), so a signature cannot be reused. Both precompile decoders fail closed: an empty, short, over-long or non-canonical answer reverts. 137 Foundry tests, including every malformed answer, fuzzing and 6 invariants.

Crypto, all in the browser: AES-256-GCM letter, content key HKDF-SHA3-256 of K_heir and K_release, K_release split 2-of-3 (Shamir), every key sealed with QoreSeal (ML-KEM-1024 + X25519) to QoreChain-addressed recipients whose keys sit in the on-chain KEM registry and are checked through signed recipient cards.

Chain integration: hybrid ML-DSA-87 transactions, PQC key registration with proof of possession, EVM window opened by a hybrid-signed native transaction, KEM key registration, fest token conversion for the fUSD bequest. A relayer pays gas, simulates every call first, forwards an allowlist, and can neither forge nor redirect anything.

What was hard: storing released pieces in contract storage ran out of gas (22,100 gas per 32-byte slot), so they travel in events and the contract keeps their hash. A 90-day silence cannot be shown live, so demo estates run at a flagged short pace. First key registrations are accepted with the classical signature alone, so the contract pins the heir and guardian key hashes at seal time and refuses any account without a proven ML-DSA-87 key.

Proof: a recorded live run, 13 attacks with receipts, probes with raw output, a QoreChain AI audit mapped line by line, and `npm run verify` that reads only the public chain.

**Cover image:** public/art/hero-1200.jpg in the repository (16:9)

**Public GitHub repository:** https://github.com/0xkinno/codicil (make it public before the deadline; MIT)

**Video:** add at submission (3 minutes or less)

**Demo video:** https://youtu.be/e0druM5jgrE
**Demo:** https://codicil-ivory.vercel.app/family

**Testnet addresses (qor1):**
```
qor15zl2h4w3wz6zd442gddaz8em3avvhn7aqheelq
qor1k3he6evp6hrfv9r652ljf9gr5huxx7vtvptm9p
qor17cm3ra9gjh4v6faps5xhu9wjjjfxr89u0q0g6v
qor174dd2kn3k7w3rqjrs2wvnu22e3qj9ju03v62yy
qor1qg39ucjcpgwfn0jqclu7kjrvss76w0d2atwsww
```
(contract, deployer, relayer, recorded-run owner, recorded-run heir)

**Kits and SDKs used (tick only these):**
- QoreChain SDK: TypeScript
- QoreSign: TypeScript
- QoreX integrations: the TypeScript entry for the QoreX types package (`@qorechain/qorex-types`)
- QoreSeal: TypeScript

Do not tick the others: the code does not import them.

**Network features used (tick only these):**
- Hybrid ML-DSA-87 transactions
- PQC key registration with proof of possession
- EVM window
- Solidity PQC signature check
- Solidity PQC key status
- QoreSeal and the encryption key registry
- Test tokens fUSD, fETH, fBTC (the fUSD bequest)

**Special awards:** tick AI-Native (AI_USAGE.md is in the repo). Leave Quantum Campus unticked unless everyone on the team is a student.

**Regional:** Nigeria
