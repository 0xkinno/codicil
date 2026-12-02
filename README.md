<p align="center">
  <a href="https://codicil-ivory.vercel.app"><img src="docs/readme/landing.png" alt="Codicil landing page" width="100%"></a>
</p>

<p align="center">
  <a href="https://codicil-ivory.vercel.app"><img alt="Live app" src="https://img.shields.io/badge/live%20app-codicil--ivory.vercel.app-1F8A5B"></a>
  <a href="https://youtu.be/e0druM5jgrE"><img alt="Demo video" src="https://img.shields.io/badge/demo-3%20min%20film-E2482B"></a>
  <a href="https://codicil-ivory.vercel.app/proof"><img alt="Proof" src="https://img.shields.io/badge/proof-testnet%20receipts-7C4DFF"></a>
  <img alt="Tests" src="https://img.shields.io/badge/foundry%20tests-137%20passing-1F8A5B">
  <img alt="Break lab" src="https://img.shields.io/badge/break%20lab-13%20attempts%2C%200%20opened-17161C">
  <img alt="Build Before Q-Day" src="https://img.shields.io/badge/Build%20Before%20Q--Day-Encrypted%20Apps-E2482B">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-17161C">
</p>

<h3 align="center">A letter and a bequest for the people you love, sealed under ML-KEM-1024.<br>It opens only after you go quiet, only for the heir you named, and never for a quantum computer.</h3>

<p align="center">
  <a href="https://youtu.be/e0druM5jgrE"><b>Watch the film</b></a> &nbsp;·&nbsp;
  <a href="https://codicil-ivory.vercel.app/family"><b>Try it as a family</b></a> &nbsp;·&nbsp;
  <a href="https://codicil-ivory.vercel.app/heir/recorded"><b>See a letter that opened</b></a> &nbsp;·&nbsp;
  <a href="https://codicil-ivory.vercel.app/lab"><b>Try to break it</b></a>
</p>

<p align="center">
  <img src="docs/readme/banner.png" alt="Codicil. Seal it now. It opens when you go quiet." width="100%">
</p>

---

## The story

Dana is 47, a flight nurse in Tucson. She keeps the family savings in self-custody, and her husband Marco does not know where the seed is. Nobody has ever had a good answer for her. A will is read by strangers. A password list in a drawer is read by whoever finds the drawer. A letter encrypted with today's keys and left somewhere public for twenty years is a letter someone is already saving, to open the day a quantum computer can.

So Dana writes one letter. She names Marco as her heir and three friends as her guardians, and she taps **I'm here** once in a while. That is all she has to do.

If she ever goes quiet past the time she chose, two of the three guardians release their pieces, and the lock opens for Marco. Not for a lawyer, not for a company, not for any one friend, and not for the machine that will one day break everything we use today.

That is Codicil. The rest of this page is the proof that it works.

## How it works

| | | |
|---|---|---|
| **1. The seal** | Dana's letter and bequest are encrypted in her browser with AES-256-GCM. The key is built from two halves, one sealed to Marco and one split among the guardians. | Nothing readable ever leaves her device. |
| **2. The check-in** | One ML-DSA-87 signature, verified on chain by the `pqcVerify` precompile. | While she checks in, nothing can move. |
| **3. The release** | After silence and a grace period, any two guardians release. Each one re-seals their piece to Marco. | Only Marco can open it. |

| Party | Holds | Can open the letter? |
|---|---|---|
| Heir | K_heir | No, needs K_release |
| Any one guardian | one sealed share | No |
| All three guardians together | K_release | No, needs K_heir |
| Relayer, server, public | ciphertext only | No |
| Quantum attacker who breaks X25519 | ciphertext | No, the ML-KEM-1024 half holds |
| Owner | everything (owner copy) | Yes, it is theirs |

```
CK       = HKDF-SHA3-256( K_heir || K_release , info = "codicil/v1|" + estateId + "|" + epoch )
letterCT = AES-256-GCM( CK, letter, aad = estateId|epoch )
K_heir     sealed to the heir          (purpose codicil/heir)
K_release  Shamir 2-of-3, each share sealed to a guardian (codicil/share)
owner copy sealed to the owner         (codicil/owner)
release: a guardian opens a share and re-seals it to the heir (codicil/release)
```

## Explore it in two minutes

1. Open [https://codicil-ivory.vercel.app/family](https://codicil-ivory.vercel.app/family) and create the owner and heir identities. About a minute; the keys stay in your browser.
2. Press **Seal it**. Your letter is sealed in the browser and the contract pins the heir and the guardians.
3. Open the estate page and watch the clock. Press **I'm here** to reset it, or wait.
4. When the grace period ends the demo guardians release. Open the heir page, read your letter, and claim.
5. Open [https://codicil-ivory.vercel.app/lab](https://codicil-ivory.vercel.app/lab) to see 13 early-open attempts and their receipts.

<table width="100%">
  <tr>
    <td width="50%" align="center"><a href="https://codicil-ivory.vercel.app/proof"><img src="docs/readme/proof.png" alt="Proof" width="100%"></a></td>
    <td width="50%" align="center"><a href="https://codicil-ivory.vercel.app/family"><img src="docs/readme/family.png" alt="Try it as a family" width="100%"></a></td>
  </tr>
  <tr>
    <td align="center"><b>Proof</b></td>
    <td align="center"><b>Try it as a family</b></td>
  </tr>
  <tr>
    <td width="50%" align="center"><a href="https://codicil-ivory.vercel.app/heir/recorded"><img src="docs/readme/heir.png" alt="A letter that opened" width="100%"></a></td>
    <td width="50%" align="center"><a href="https://codicil-ivory.vercel.app/lab"><img src="docs/readme/lab.png" alt="Break lab" width="100%"></a></td>
  </tr>
  <tr>
    <td align="center"><b>A letter that opened</b></td>
    <td align="center"><b>Break lab</b></td>
  </tr>
</table>

A recorded run of the whole lifecycle is always available at [https://codicil-ivory.vercel.app/heir/recorded](https://codicil-ivory.vercel.app/heir/recorded). Its state is read from the chain every time you load it.

## The proof

| | |
|---|---|
| **A full lifecycle on testnet** | Seal, deposit, check-in, quiet, release, open, claim. Final state **settled**. [recorded-run.json](docs/proof/recorded-run.json) |
| **137 Foundry tests** | Malformed precompile answers, fuzzing, and 6 invariants. [tests.txt](docs/proof/tests.txt) |
| **13 attacks, 0 opened** | 9 refused on chain with a receipt, the rest shown as transcripts. [attacks.json](docs/proof/attacks.json) |
| **QoreChain AI audit** | 72 out of 100, seven findings, each mapped to a fix or a recorded decision. [docs/AUDIT.md](docs/AUDIT.md) |
| **Probes of the chain itself** | What we measured and what surprised us. [docs/FINDINGS.md](docs/FINDINGS.md) |
| **Daily verification** | A GitHub Action re-reads the chain and the site every day. `npm run verify` does the same on your machine. |

## Built for Build Before Q-Day

**Event:** Build Before Q-Day, the QoreChain Developer Fest, on QoreChain testnet `qorechain-diana` (EVM chain id 9800).
**Track:** Encrypted Apps, "Build an application using post-quantum encryption for QoreChain-addressed recipients".
**Also entered:** Best AI-Native Build ([AI_USAGE.md](AI_USAGE.md)) and the Regional Award, Middle East and Africa (Nigeria). Solo builder: [0xkinno](https://github.com/0xkinno).

| Fest rule | How Codicil meets it |
|---|---|
| Public GitHub repository | this repository |
| README | this file |
| Featured image | the banner at the top, 1200x675 |
| Video of up to 3 minutes | [the demo film](https://youtu.be/e0druM5jgrE), 2:50 |
| Testnet addresses | listed below, with explorer links |
| Original work, built during the event | all code written for the fest; every library and kit is credited under [Credits](#credits) |
| Licence file, MIT or Apache-2.0 | [MIT](LICENSE) |

**Testnet addresses**

| Role | Address |
|---|---|
| CodicilEstate contract | `qor15zl2h4w3wz6zd442gddaz8em3avvhn7aqheelq` (EVM `0xa0beabd5d170b426d6aa435bd11f3b8f58cbcfdd`) |
| Deployer | `qor1k3he6evp6hrfv9r652ljf9gr5huxx7vtvptm9p` |
| Relayer (pays gas) | `qor17cm3ra9gjh4v6faps5xhu9wjjjfxr89u0q0g6v` |
| Recorded run, owner | `qor174dd2kn3k7w3rqjrs2wvnu22e3qj9ju03v62yy` |
| Recorded run, heir | `qor1qg39ucjcpgwfn0jqclu7kjrvss76w0d2atwsww` |

## How it meets the bar

The jury scores every project on one rubric, and the Encrypted Apps track adds its own requirements. Each row below names the criterion and points to the file or receipt that proves it.

| Rubric criterion | Weight | Where it is shown |
|---|---|---|
| works as described | 25% | recorded lifecycle on diana, final state settled: [recorded-run.json](docs/proof/recorded-run.json); a live judge path in two minutes at [/family](https://codicil-ivory.vercel.app/family) |
| QoreChain tech usage verified on repo and chain | 25% | every state change is checked by `pqcVerify` against `pqcKeyStatus`; kits listed in the next section; receipts in the recorded run and the lab |
| post-quantum correctness and security | 20% | 137 Foundry tests including malformed precompile answers, fuzz, and 6 invariants; 13 attacks, 0 opened; QoreChain AI audit 72/100 with every finding mapped ([AUDIT](docs/AUDIT.md)) |
| originality | 15% | the key is silence: release on a verified absence of check-ins, key pinning, a bequest, and guardians who cannot open alone |
| clarity, UX and documentation | 15% | this README, [docs/](docs), [THREAT_MODEL](docs/THREAT_MODEL.md), [DESIGN](docs/DESIGN.md), honest limits below |

| Encrypted Apps requirement | Where it is shown |
|---|---|
| post-quantum encryption for QoreChain-addressed recipients | letters and keys sealed with QoreSeal to qor1 accounts: `lib/crypto/estate.ts`, recorded run step "heir opens the letter" |
| ML-KEM-1024 encryption | `@qorechain/qoreseal` hybrid ML-KEM-1024 + X25519; A13 transcript in `docs/proof/attacks.json` |
| registered recipient keys | recipient cards verified against the KEM registry and the ML-DSA-87 key on chain: `lib/chain/recipients.ts` |
| ML-DSA key binding | heir and guardian key hashes pinned at seal: `contracts/src/CodicilEstate.sol` (`HeirKeyChanged`, `GuardianKeyChanged`) |
| client-side encryption and decryption | all sealing and opening happens in the browser: `lib/browser/actions.ts`, `app/heir/[id]/page.tsx` |

## Built on QoreChain

| Kit or primitive | What it does here |
|---|---|
| `pqcVerify` (0x0a01), `pqcKeyStatus` (0x0a02) | every check-in, hold, release, claim, amend and seal is authorised by an ML-DSA-87 signature |
| `@qorechain/qoreseal` | ML-KEM-1024 + X25519 envelopes, recipient cards, KEM key registration |
| `@qorechain/qoresign` | ML-DSA-87 message signing (QoreSign message signing v1), card signing |
| `@qorechain/sdk` | unified accounts, PQC key registration with proof of possession, EVM window, native transactions |
| `@qorechain/evm` | EVM window status and cost |

The contract has no `ecrecover`, no owner, no admin, no proxy and no upgrade path. Anyone may relay. If the chain's precompile ever answers with nothing, or with something malformed, the contract reverts instead of reading silence as a valid signature.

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

Liveness runs sit in the same file: one guardian absent and the estate still opens on time, a check-in during grace cancels release, a second Hold is refused.

## Receipts from the recorded run

Contract `0xa0beabd5d170b426d6aa435bd11f3b8f58cbcfdd` on diana ([deployment tx](https://explore.qore.network/tx/99774b2edb8b5b8a00900e747bd7f631e2ac7e3677610ebebfc7f908611db12e)). Switch the explorer to Testnet at the top. Recorded 2026-12-01, demo pace, test keys.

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

`npm run verify` reads only the public chain and, with `SITE_URL`, the deployed site.

## Honest limits

- Testnet only. Test keys, no value.
- Demo pace (minutes) shows a full lifecycle live. It is flagged on chain and in the app. Real estates use 30 days or more.
- Two guardians colluding with the heir before the owner goes quiet can open early. That is the same trust people place in executors.
- The demo guardians run on the server and are labelled as such.
- Attack A8 is covered by a contract test only; a key rotation message for an existing account was not available to this build.
- Identities are browser keys, generated and kept in the browser with a backup file. An owner can instead sign with the QoreX wallet through `signArbitrary` (message signing v1) where the wallet build supports it. Heirs and guardians use browser identities, because a site cannot register their encryption keys in the wallet.
- The web app is served by us; the repository and the verify job let anyone check the chain without trusting it.
- Full list: [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md).

## Read more

[Threat model](docs/THREAT_MODEL.md) · [Audit](docs/AUDIT.md) · [Findings](docs/FINDINGS.md) · [Friction report](docs/FRICTION.md) · [Decisions](docs/DECISIONS.md) · [Sources](docs/SOURCES.md) · [Design](docs/DESIGN.md) · [Built with AI](AI_USAGE.md)

## Credits

QoreChain SDK, QoreSeal, QoreSign, QoreChain EVM kit (Apache-2.0); `shamir-secret-sharing` (MIT); `@noble/ciphers`, `@noble/hashes` (MIT); viem (MIT); Next.js, React, Tailwind CSS, Framer Motion (MIT); Foundry and forge-std (MIT or Apache-2.0). The bech32 text helper in the contract follows the public BIP-173 algorithm. The EVM window flow follows the `create-qorechain-dapp` foundry template. Fonts: Zodiak and General Sans from Fontshare (Fontshare Free Font License, web use allowed), Martian Mono (SIL Open Font License). Hero photograph supplied by the author.

## License

MIT, see [LICENSE](LICENSE). Built by [0xkinno](https://github.com/0xkinno).
