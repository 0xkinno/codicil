# Codicil

[![Live site](https://img.shields.io/badge/live-codicil-ivory.vercel.app-1F8A5B)](https://codicil-ivory.vercel.app)
[![Demo video](https://img.shields.io/badge/demo-YouTube-E2482B)](https://youtu.be/e0druM5jgrE)
[![Proof](https://img.shields.io/badge/proof-testnet%20runs-7C4DFF)](https://codicil-ivory.vercel.app/proof)
![Build Before Q-Day](https://img.shields.io/badge/Build%20Before%20Q--Day-Encrypted%20Apps-E2482B)
![Tests](https://img.shields.io/badge/foundry%20tests-137%20passing-1F8A5B)
![License](https://img.shields.io/badge/license-MIT-17161C)

**Codicil seals a letter and a bequest for the people you love, on a public ledger, under ML-KEM-1024. It opens only after you go quiet, only for the heir you named, and never for a quantum computer.**

![Codicil landing](docs/screens/landing.png)

Dana Whitfield, 47, a flight nurse in Tucson, holds her family's savings in self-custody and her husband does not know where the seed is. She writes one letter, names him as heir and three friends as guardians, and taps "I'm here" once in a while. If she goes quiet past the time she chose, two of the three guardians release their pieces, and only her husband can open the letter and claim the bequest.

## Links

| What | Where |
|---|---|
| Demo video (3 min) | https://youtu.be/e0druM5jgrE |
| Live app | https://codicil-ivory.vercel.app |
| Try it as a family (judge door) | https://codicil-ivory.vercel.app/family |
| A released estate (recorded live run) | https://codicil-ivory.vercel.app/heir/recorded |
| Break lab | https://codicil-ivory.vercel.app/lab |
| Proof | https://codicil-ivory.vercel.app/proof |
| Contract on diana | `0xa0beabd5d170b426d6aa435bd11f3b8f58cbcfdd` ([deployment tx](https://explore.qore.network/tx/99774b2edb8b5b8a00900e747bd7f631e2ac7e3677610ebebfc7f908611db12e)). Switch the explorer to Testnet at the top. |

## The problem

An estate letter is the longest-lived secret most people ever write. If you write a seed into a will, strangers can read it. If you encrypt it with today's keys and leave it somewhere public for twenty years, harvest now, decrypt later means a quantum computer opens it first. Sources are in [docs/SOURCES.md](docs/SOURCES.md).

## The solution

Three mechanisms: **the check-in** (one ML-DSA-87 signature), **the seal** (letter and bequest sealed to the heir and the guardians), **the release** (silence plus grace, then two guardians).

| Party | Holds | Can open the letter? |
|---|---|---|
| Heir | K_heir | No, needs K_release |
| Any one guardian | one sealed share | No |
| All three guardians together | K_release | No, needs K_heir |
| Relayer, server, public | ciphertext only | No |
| Quantum attacker who breaks X25519 | ciphertext | No, the ML-KEM-1024 half holds |
| Owner | everything (owner copy) | Yes, it is theirs |

## Explore it in two minutes

1. Open https://codicil-ivory.vercel.app/family and create the owner and heir identities (about a minute; keys stay in your browser).
2. Press Seal it. Your letter is sealed in the browser and the contract pins the heir and guardians.
3. Open the estate page. Watch the clock. Press "I'm here" to reset it, or wait.
4. When the grace period ends the demo guardians release; open the heir page and read your letter, then claim.
5. Open https://codicil-ivory.vercel.app/lab to see 13 early-open attempts and their receipts.

## How it meets the bar

| Requirement | Where it is shown |
|---|---|
| post-quantum encryption for QoreChain-addressed recipients | letters and keys sealed with QoreSeal to qor1 accounts: `lib/crypto/estate.ts`, recorded run step "heir opens the letter" |
| ML-KEM-1024 encryption | `@qorechain/qoreseal` hybrid ML-KEM-1024 + X25519; A13 transcript in `docs/proof/attacks.json` |
| registered recipient keys | recipient cards verified against the KEM registry and the ML-DSA-87 key on chain: `lib/chain/recipients.ts` |
| ML-DSA key binding | heir and guardian key hashes pinned at seal: `contracts/src/CodicilEstate.sol` (`HeirKeyChanged`, `GuardianKeyChanged`) |
| client-side encryption and decryption | all sealing and opening happens in the browser: `lib/browser/actions.ts`, `app/heir/[id]/page.tsx` |
| works as described | recorded lifecycle on diana, final state settled: [docs/proof/recorded-run.json](docs/proof/recorded-run.json) |
| QoreChain tech usage verified on repo and chain | every state change is checked by `pqcVerify` against `pqcKeyStatus`; receipts in the recorded run and the lab |
| post-quantum correctness and security | 137 Foundry tests including malformed precompile answers, fuzz, and 6 invariants: [docs/proof/tests.txt](docs/proof/tests.txt) |
| originality | release on silence, key pinning, a bequest, and guardians that cannot open alone |
| clarity, UX and documentation | this README, `/docs`, `docs/THREAT_MODEL.md`, `docs/DESIGN.md` |

## Architecture

```mermaid
flowchart TB
  subgraph Browser["Each person's own browser (all crypto here)"]
    O["Owner: write, seal, check in"]
    G["Guardian: hold, reseal share"]
    H["Heir: open letter, claim"]
  end
  subgraph Vercel["Vercel (Next.js app + functions)"]
    R["/api/relay: allowlisted calls, simulate first, pay gas"]
    F["/api/fund: 1 test QOR per new identity, rate limited"]
    W["/api/tick: watcher, also run by GitHub Actions every 5 minutes"]
  end
  subgraph Diana["QoreChain testnet qorechain-diana (EVM 9800)"]
    E["CodicilEstate.sol"]
    P1["pqcVerify 0x0a01"]
    P2["pqcKeyStatus 0x0a02"]
    KR["KEM registry"]
  end
  O -->|ML-DSA-87 signed text| R
  G --> R
  H --> R
  R --> E
  W --> E
  E --> P1
  E --> P2
  O -->|seal to cards| KR
```

```
CK       = HKDF-SHA3-256( K_heir || K_release , info = "codicil/v1|" + estateId + "|" + epoch )
letterCT = AES-256-GCM( CK, letter, aad = estateId|epoch )
K_heir     sealed to the heir          (purpose codicil/heir)
K_release  Shamir 2-of-3, each share sealed to a guardian (codicil/share)
owner copy sealed to the owner         (codicil/owner)
release: guardian opens a share and re-seals it to the heir (codicil/release)
```

## Built on QoreChain

| Kit or primitive | What it does here |
|---|---|
| `pqcVerify` (0x0a01), `pqcKeyStatus` (0x0a02) | every check-in, hold, release, claim, amend and seal is authorised by an ML-DSA-87 signature |
| `@qorechain/qoreseal` | ML-KEM-1024 + X25519 envelopes, recipient cards, KEM key registration |
| `@qorechain/qoresign` | ML-DSA-87 message signing (QoreSign message signing v1), card signing |
| `@qorechain/sdk` | unified accounts, PQC key registration with proof of possession, EVM window, native transactions |
| `@qorechain/evm` | EVM window status and cost |

## The break campaign

13 early-open attempts, 0 opened. 9 ran as refused transactions on diana.

| # | Attack | Stopped by | Kind | Receipt |
|---|---|---|---|---|
| A1 | The heir opens the letter before release, using K_heir | Cryptography: the content key needs K_release as well | transcript | transcript |
| A2 | All three guardians pool their pieces | Cryptography: K_release alone cannot derive the content key without K_heir | transcript | transcript |
| A3 | A guardian posts a piece before the owner is quiet | Contract NotQuietYet(opensAt) | chain | [tx](https://explore.qore.network/tx/d9907ad7f86ce7cb79402aada530bacbbdf65cdff294fcf11897c2cd0be870a2) |
| A4 | Stolen owner classical key forges "I'm here" to lock the heirs out | pqcVerify: BadPqcSignature | chain | [tx](https://explore.qore.network/tx/c54a0af88f94cb5aafe123be12e6b6fe9f7e0fe7f8f549bbe7545ee1bc4acc3e) |
| A5 | Stolen owner classical key amends the heir to the thief | pqcVerify: BadPqcSignature | chain | [tx](https://explore.qore.network/tx/ae7f09959003ff8742e3d89687841eac73194b0ea56cc2b4a77f7c8dc4bcf3c8) |
| A6 | Replay an old check-in | Contract NonceUsed | chain | [tx](https://explore.qore.network/tx/0f18828573b219bf5abbd039432c4b8bbb073c0d6c7eaf7a74d3efdd1eae53ad) |
| A7 | Name an heir whose account has no ML-DSA key (takeover-able) | Contract NoPqcKey at seal | chain | [tx](https://explore.qore.network/tx/0dff3e15eef1244b46f4afa920b535c2e4128c177cd0caf6ce1b7266638cab28) |
| A8 | The heir's key is rotated by a thief after sealing, then claim | Contract HeirKeyChanged (pinned key hash) | contract-test | transcript |
| A9 | Stolen heir classical key claims the bequest | pqcVerify: BadPqcSignature | chain | [tx](https://explore.qore.network/tx/44f1c7d7559f75a9e810be429fd2716bc08148c67bd85bc5a1fca7e1f9625ef1) |
| A10 | Forged guardian signature on a piece | pqcVerify: BadPqcSignature | chain | [tx](https://explore.qore.network/tx/a78088ff9f27a32b60003e2a6e1436abb51f6cbb8d59b67e822fca64a2339cba) |
| A11 | A piece from the old epoch after the owner amended | Contract StaleEpoch | chain | [tx](https://explore.qore.network/tx/aeb9652ebe44f1d9c4f3a55e147696e0b784c5308fc1ef663b6ffa3d7e321336) |
| A12 | The relayer swaps the piece bytes in flight | Signature covers keccak(sealedShare): BadPqcSignature | chain | [tx](https://explore.qore.network/tx/1765864daf21f7c06eded630ee0a1abf7cb4200ae869d394b0b92331674b0385) |
| A13 | Q-Day replay: the attacker holds the heir's X25519 secret and every envelope on the public record | ML-KEM-1024 half of the hybrid seal holds | transcript | transcript |

Liveness runs in the same file: one guardian absent and the estate still opens on time, a check-in during grace cancels release, a second Hold is refused.

## What we measured

See [docs/FINDINGS.md](docs/FINDINGS.md). Findings are generated from raw probe output in `docs/proof/probes/`.

## Proof on testnet

Contract `0xa0beabd5d170b426d6aa435bd11f3b8f58cbcfdd`. Recorded live run (2026-12-01, demo pace, test keys):

- seal (owner ML-DSA-87 signature, relayer paid gas): [0x6fef796eb74a…](https://explore.qore.network/tx/6fef796eb74add2512b73c4a489f826f60b801dc37f95332d6cf60ab846f2109)
- deposit 0.2 QOR: [0xfac7dd76c98a…](https://explore.qore.network/tx/fac7dd76c98a572eedd374f0a26a737d2984ab3c101d2ade0c6621ad1b249fd1)
- deposit 5 fUSD: [0x6974434d6cd7…](https://explore.qore.network/tx/6974434d6cd723e237cc1981bf1d99695d76791d68418864e6d35a6e19d3b7ea)
- check-in (owner signature): [0x6e62078d6bef…](https://explore.qore.network/tx/6e62078d6bef1f817f49101caa79d03b67b798206c4633bcd3e7565af1ec5aa2)
- guardian 1 hold (+60s): [0x65f8c0ba6d73…](https://explore.qore.network/tx/65f8c0ba6d7384191d4044c2b486c135a73ae0786fe3f6788ca99ad9d878826f)
- guardian 2 releases share (re-sealed to the heir): [0xedf0a12e8c1d…](https://explore.qore.network/tx/edf0a12e8c1ddcac56af0caa3964388de8ab1f1392b17c7d2defbf14becb5039)
- guardian 3 releases share (re-sealed to the heir): [0x52372acd07e9…](https://explore.qore.network/tx/52372acd07e94fb7264b97acb526dc47513aac252823050ec3227c1a4c394786)
- heir claims QOR to 0x964db9e6e36C0a16b4d051a11B16311E1dBC45D1: [0x13c64789fc27…](https://explore.qore.network/tx/13c64789fc27bee5cd9c5c37e9a99fd5f0a2b0f9e6a2c9bab9548711243192b0)
- heir claims fUSD to 0x964db9e6e36C0a16b4d051a11B16311E1dBC45D1: [0xc983e6a36740…](https://explore.qore.network/tx/c983e6a367401396cd099548a3015e97c1bc3cd40927ef9d0bef1f694d48e410)

## Run it yourself

```bash
git clone https://github.com/0xkinno/codicil && cd codicil
npm install
npm test
npm run verify
```

```bash
cd contracts && forge install foundry-rs/forge-std --no-git && forge test
```

`npm run verify` reads only the public chain and, with `SITE_URL`, the deployed site. A daily GitHub Action runs it.

## Scope

- Testnet only. Test keys, no value.
- Demo pace (minutes) is for showing a full lifecycle live. It is flagged on chain and in the app. Real estates use 30 days or more.
- Two guardians colluding with the heir before the owner goes quiet can open early. That is the same trust people place in executors.
- The demo guardians run on the server and are labelled as such.
- Attack A8 is covered by a contract test only; a key rotation message for an existing account was not available to this build.
- Identities are browser keys (generated and kept in the browser, with a backup file). An owner can instead sign with the QoreX wallet through `signArbitrary` (message signing v1) where the wallet build supports it. Heirs and guardians use browser identities, because a site cannot register their encryption keys in the wallet.
- The web app is served by us; the repository and the verify job let anyone check the chain without trusting it.
- Full list: [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md).

## Built with AI

See [AI_USAGE.md](AI_USAGE.md).

## Credits

QoreChain SDK, QoreSeal, QoreSign, QoreChain EVM kit (Apache-2.0); `shamir-secret-sharing` (MIT); `@noble/ciphers`, `@noble/hashes` (MIT); viem (MIT); Next.js, React, Tailwind CSS, Framer Motion (MIT); Foundry and forge-std (MIT or Apache-2.0). The bech32 text helper in the contract follows the public BIP-173 algorithm. The EVM window flow follows the `create-qorechain-dapp` foundry template. Fonts: Zodiak and General Sans from Fontshare (Fontshare Free Font License, web use allowed), Martian Mono (SIL Open Font License). Hero photograph supplied by the author.

## License

MIT, see [LICENSE](LICENSE).
