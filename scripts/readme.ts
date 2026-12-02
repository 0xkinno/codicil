// Generates README.md from the proof files. Numbers are never typed by hand.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const j = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const dep = j("deployments/diana.json");
const tests: Record<string, string> = {};
for (const l of readFileSync("docs/proof/tests.txt", "utf8").split("\n")) { const m = l.match(/^(\w+): (.*)$/); if (m) tests[m[1]] = m[2]; }
const atk = j("docs/proof/attacks.json");
const rec = j("docs/proof/recorded-run.json");
const VIDEO = "https://youtu.be/e0druM5jgrE";
const SITE = process.env.SITE_URL ?? "https://codicil-ivory.vercel.app";
const ex = (h: string) => `https://explore.qore.network/tx/${h}`;
const attacks = atk.rows.filter((r: any) => /^A\d+$/.test(r.id)).sort((a: any, b: any) => +a.id.slice(1) - +b.id.slice(1));
const chainAttacks = attacks.filter((r: any) => r.kind === "chain").length;
const pend = existsSync("docs/FINDINGS.md");
const step = (name: string) => rec.steps.find((s: any) => s.step.startsWith(name));

const md = `<p align="center">
  <a href="${SITE}"><img src="docs/readme/landing.png" alt="Codicil landing page" width="100%"></a>
</p>

<p align="center">
  <a href="${SITE}"><img alt="Live app" src="https://img.shields.io/badge/live%20app-codicil--ivory.vercel.app-1F8A5B"></a>
  <a href="${VIDEO}"><img alt="Demo video" src="https://img.shields.io/badge/demo-3%20min%20film-E2482B"></a>
  <a href="${SITE}/proof"><img alt="Proof" src="https://img.shields.io/badge/proof-testnet%20receipts-7C4DFF"></a>
  <img alt="Tests" src="https://img.shields.io/badge/foundry%20tests-${tests.total_passed}%20passing-1F8A5B">
  <img alt="Break lab" src="https://img.shields.io/badge/break%20lab-${atk.attempts}%20attempts%2C%20${atk.opened}%20opened-17161C">
  <img alt="Build Before Q-Day" src="https://img.shields.io/badge/Build%20Before%20Q--Day-Encrypted%20Apps-E2482B">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-17161C">
</p>

<h3 align="center">A letter and a bequest for the people you love, sealed under ML-KEM-1024.<br>It opens only after you go quiet, only for the heir you named, and never for a quantum computer.</h3>

<p align="center">
  <a href="${VIDEO}"><b>Watch the film</b></a> &nbsp;·&nbsp;
  <a href="${SITE}/family"><b>Try it as a family</b></a> &nbsp;·&nbsp;
  <a href="${SITE}/heir/recorded"><b>See a letter that opened</b></a> &nbsp;·&nbsp;
  <a href="${SITE}/lab"><b>Try to break it</b></a>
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
| **2. The check-in** | One ML-DSA-87 signature, verified on chain by the \`pqcVerify\` precompile. | While she checks in, nothing can move. |
| **3. The release** | After silence and a grace period, any two guardians release. Each one re-seals their piece to Marco. | Only Marco can open it. |

| Party | Holds | Can open the letter? |
|---|---|---|
| Heir | K_heir | No, needs K_release |
| Any one guardian | one sealed share | No |
| All three guardians together | K_release | No, needs K_heir |
| Relayer, server, public | ciphertext only | No |
| Quantum attacker who breaks X25519 | ciphertext | No, the ML-KEM-1024 half holds |
| Owner | everything (owner copy) | Yes, it is theirs |

\`\`\`
CK       = HKDF-SHA3-256( K_heir || K_release , info = "codicil/v1|" + estateId + "|" + epoch )
letterCT = AES-256-GCM( CK, letter, aad = estateId|epoch )
K_heir     sealed to the heir          (purpose codicil/heir)
K_release  Shamir 2-of-3, each share sealed to a guardian (codicil/share)
owner copy sealed to the owner         (codicil/owner)
release: a guardian opens a share and re-seals it to the heir (codicil/release)
\`\`\`

## Explore it in two minutes

1. Open [${SITE}/family](${SITE}/family) and create the owner and heir identities. About a minute; the keys stay in your browser.
2. Press **Seal it**. Your letter is sealed in the browser and the contract pins the heir and the guardians.
3. Open the estate page and watch the clock. Press **I'm here** to reset it, or wait.
4. When the grace period ends the demo guardians release. Open the heir page, read your letter, and claim.
5. Open [${SITE}/lab](${SITE}/lab) to see ${attacks.length} early-open attempts and their receipts.

<table width="100%">
  <tr>
    <td width="50%" align="center"><a href="${SITE}/proof"><img src="docs/readme/proof.png" alt="Proof" width="100%"></a></td>
    <td width="50%" align="center"><a href="${SITE}/family"><img src="docs/readme/family.png" alt="Try it as a family" width="100%"></a></td>
  </tr>
  <tr>
    <td align="center"><b>Proof</b></td>
    <td align="center"><b>Try it as a family</b></td>
  </tr>
  <tr>
    <td width="50%" align="center"><a href="${SITE}/heir/recorded"><img src="docs/readme/heir.png" alt="A letter that opened" width="100%"></a></td>
    <td width="50%" align="center"><a href="${SITE}/lab"><img src="docs/readme/lab.png" alt="Break lab" width="100%"></a></td>
  </tr>
  <tr>
    <td align="center"><b>A letter that opened</b></td>
    <td align="center"><b>Break lab</b></td>
  </tr>
</table>

A recorded run of the whole lifecycle is always available at [${SITE}/heir/recorded](${SITE}/heir/recorded). Its state is read from the chain every time you load it.

## The proof

| | |
|---|---|
| **A full lifecycle on testnet** | Seal, deposit, check-in, quiet, release, open, claim. Final state **${rec.finalState}**. [recorded-run.json](docs/proof/recorded-run.json) |
| **${tests.total_passed} Foundry tests** | Malformed precompile answers, fuzzing, and ${tests.invariants_passed} invariants. [tests.txt](docs/proof/tests.txt) |
| **${atk.attempts} attacks, ${atk.opened} opened** | ${chainAttacks} refused on chain with a receipt, the rest shown as transcripts. [attacks.json](docs/proof/attacks.json) |
| **QoreChain AI audit** | 72 out of 100, seven findings, each mapped to a fix or a recorded decision. [docs/AUDIT.md](docs/AUDIT.md) |
| **Probes of the chain itself** | What we measured and what surprised us. [docs/FINDINGS.md](docs/FINDINGS.md) |
| **Daily verification** | A GitHub Action re-reads the chain and the site every day. \`npm run verify\` does the same on your machine. |

## Built for Build Before Q-Day

**Event:** Build Before Q-Day, the QoreChain Developer Fest, on QoreChain testnet \`qorechain-diana\` (EVM chain id 9800).
**Track:** Encrypted Apps, "Build an application using post-quantum encryption for QoreChain-addressed recipients".
**Also entered:** Best AI-Native Build ([AI_USAGE.md](AI_USAGE.md)) and the Regional Award, Middle East and Africa (Nigeria). Solo builder: [0xkinno](https://github.com/0xkinno).

| Fest rule | How Codicil meets it |
|---|---|
| Public GitHub repository | this repository |
| README | this file |
| Featured image | the banner at the top, 1200x675 |
| Video of up to 3 minutes | [the demo film](${VIDEO}), 2:50 |
| Testnet addresses | listed below, with explorer links |
| Original work, built during the event | all code written for the fest; every library and kit is credited under [Credits](#credits) |
| Licence file, MIT or Apache-2.0 | [MIT](LICENSE) |

**Testnet addresses**

| Role | Address |
|---|---|
| CodicilEstate contract | \`qor15zl2h4w3wz6zd442gddaz8em3avvhn7aqheelq\` (EVM \`${dep.contract}\`) |
| Deployer | \`${dep.deployerCosmos}\` |
| Relayer (pays gas) | \`qor17cm3ra9gjh4v6faps5xhu9wjjjfxr89u0q0g6v\` |
| Recorded run, owner | \`qor174dd2kn3k7w3rqjrs2wvnu22e3qj9ju03v62yy\` |
| Recorded run, heir | \`qor1qg39ucjcpgwfn0jqclu7kjrvss76w0d2atwsww\` |

## How it meets the bar

The jury scores every project on one rubric, and the Encrypted Apps track adds its own requirements. Each row below names the criterion and points to the file or receipt that proves it.

| Rubric criterion | Weight | Where it is shown |
|---|---|---|
| works as described | 25% | recorded lifecycle on diana, final state ${rec.finalState}: [recorded-run.json](docs/proof/recorded-run.json); a live judge path in two minutes at [/family](${SITE}/family) |
| QoreChain tech usage verified on repo and chain | 25% | every state change is checked by \`pqcVerify\` against \`pqcKeyStatus\`; kits listed in the next section; receipts in the recorded run and the lab |
| post-quantum correctness and security | 20% | ${tests.total_passed} Foundry tests including malformed precompile answers, fuzz, and ${tests.invariants_passed} invariants; ${atk.attempts} attacks, ${atk.opened} opened; QoreChain AI audit 72/100 with every finding mapped ([AUDIT](docs/AUDIT.md)) |
| originality | 15% | the key is silence: release on a verified absence of check-ins, key pinning, a bequest, and guardians who cannot open alone |
| clarity, UX and documentation | 15% | this README, [docs/](docs), [THREAT_MODEL](docs/THREAT_MODEL.md), [DESIGN](docs/DESIGN.md), honest limits below |

| Encrypted Apps requirement | Where it is shown |
|---|---|
| post-quantum encryption for QoreChain-addressed recipients | letters and keys sealed with QoreSeal to qor1 accounts: \`lib/crypto/estate.ts\`, recorded run step "heir opens the letter" |
| ML-KEM-1024 encryption | \`@qorechain/qoreseal\` hybrid ML-KEM-1024 + X25519; A13 transcript in \`docs/proof/attacks.json\` |
| registered recipient keys | recipient cards verified against the KEM registry and the ML-DSA-87 key on chain: \`lib/chain/recipients.ts\` |
| ML-DSA key binding | heir and guardian key hashes pinned at seal: \`contracts/src/CodicilEstate.sol\` (\`HeirKeyChanged\`, \`GuardianKeyChanged\`) |
| client-side encryption and decryption | all sealing and opening happens in the browser: \`lib/browser/actions.ts\`, \`app/heir/[id]/page.tsx\` |

## Built on QoreChain

| Kit or primitive | What it does here |
|---|---|
| \`pqcVerify\` (0x0a01), \`pqcKeyStatus\` (0x0a02) | every check-in, hold, release, claim, amend and seal is authorised by an ML-DSA-87 signature |
| \`@qorechain/qoreseal\` | ML-KEM-1024 + X25519 envelopes, recipient cards, KEM key registration |
| \`@qorechain/qoresign\` | ML-DSA-87 message signing (QoreSign message signing v1), card signing |
| \`@qorechain/sdk\` | unified accounts, PQC key registration with proof of possession, EVM window, native transactions |
| \`@qorechain/evm\` | EVM window status and cost |

The contract has no \`ecrecover\`, no owner, no admin, no proxy and no upgrade path. Anyone may relay. If the chain's precompile ever answers with nothing, or with something malformed, the contract reverts instead of reading silence as a valid signature.

## Architecture

\`\`\`mermaid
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
\`\`\`

## The break campaign

${attacks.length} early-open attempts, ${attacks.filter((a: any) => a.opened).length} opened. ${chainAttacks} ran as refused transactions on diana.

| # | Attack | Stopped by | Kind | Receipt |
|---|---|---|---|---|
${attacks.map((a: any) => `| ${a.id} | ${a.title} | ${a.stoppedBy} | ${a.kind} | ${a.tx ? `[tx](${ex(a.tx.replace(/^0x/, ""))})` : "transcript"} |`).join("\n")}

Liveness runs sit in the same file: one guardian absent and the estate still opens on time, a check-in during grace cancels release, a second Hold is refused.

## Receipts from the recorded run

Contract \`${dep.contract}\` on diana ([deployment tx](${ex(dep.deployTx.replace(/^0x/, ""))})). Switch the explorer to Testnet at the top. Recorded ${rec.recordedAt.slice(0, 10)}, demo pace, test keys.

${rec.steps.filter((s: any) => s.hash).map((s: any) => `- ${s.step}: [${s.hash.slice(0, 14)}…](${ex(s.hash.replace(/^0x/, ""))})`).join("\n")}

## Run it yourself

\`\`\`bash
git clone https://github.com/0xkinno/codicil && cd codicil
npm install
npm test
npm run verify
\`\`\`

\`\`\`bash
cd contracts && forge install foundry-rs/forge-std --no-git && forge test
\`\`\`

\`npm run verify\` reads only the public chain and, with \`SITE_URL\`, the deployed site.

## Honest limits

- Testnet only. Test keys, no value.
- Demo pace (minutes) shows a full lifecycle live. It is flagged on chain and in the app. Real estates use 30 days or more.
- Two guardians colluding with the heir before the owner goes quiet can open early. That is the same trust people place in executors.
- The demo guardians run on the server and are labelled as such.
- Attack A8 is covered by a contract test only; a key rotation message for an existing account was not available to this build.
- Identities are browser keys, generated and kept in the browser with a backup file. An owner can instead sign with the QoreX wallet through \`signArbitrary\` (message signing v1) where the wallet build supports it. Heirs and guardians use browser identities, because a site cannot register their encryption keys in the wallet.
- The web app is served by us; the repository and the verify job let anyone check the chain without trusting it.
- Full list: [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md).

## Read more

[Threat model](docs/THREAT_MODEL.md) · [Audit](docs/AUDIT.md) · [Findings](docs/FINDINGS.md) · [Friction report](docs/FRICTION.md) · [Decisions](docs/DECISIONS.md) · [Sources](docs/SOURCES.md) · [Design](docs/DESIGN.md) · [Built with AI](AI_USAGE.md)

## Credits

QoreChain SDK, QoreSeal, QoreSign, QoreChain EVM kit (Apache-2.0); \`shamir-secret-sharing\` (MIT); \`@noble/ciphers\`, \`@noble/hashes\` (MIT); viem (MIT); Next.js, React, Tailwind CSS, Framer Motion (MIT); Foundry and forge-std (MIT or Apache-2.0). The bech32 text helper in the contract follows the public BIP-173 algorithm. The EVM window flow follows the \`create-qorechain-dapp\` foundry template. Fonts: Zodiak and General Sans from Fontshare (Fontshare Free Font License, web use allowed), Martian Mono (SIL Open Font License). Hero photograph supplied by the author.

## License

MIT, see [LICENSE](LICENSE). Built by [0xkinno](https://github.com/0xkinno).
`;
writeFileSync("README.md", md);
console.log("README.md written");
void step;
