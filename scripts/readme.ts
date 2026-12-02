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

const md = `# Codicil

[![Live site](https://img.shields.io/badge/live-${encodeURIComponent(SITE.replace("https://", ""))}-1F8A5B)](${SITE})
[![Demo video](https://img.shields.io/badge/demo-YouTube-E2482B)](${VIDEO})
[![Proof](https://img.shields.io/badge/proof-testnet%20runs-7C4DFF)](${SITE}/proof)
![Build Before Q-Day](https://img.shields.io/badge/Build%20Before%20Q--Day-Encrypted%20Apps-E2482B)
![Tests](https://img.shields.io/badge/foundry%20tests-${tests.total_passed}%20passing-1F8A5B)
![License](https://img.shields.io/badge/license-MIT-17161C)

**Codicil seals a letter and a bequest for the people you love, on a public ledger, under ML-KEM-1024. It opens only after you go quiet, only for the heir you named, and never for a quantum computer.**

![Codicil landing](docs/screens/landing.png)

Dana Whitfield, 47, a flight nurse in Tucson, holds her family's savings in self-custody and her husband does not know where the seed is. She writes one letter, names him as heir and three friends as guardians, and taps "I'm here" once in a while. If she goes quiet past the time she chose, two of the three guardians release their pieces, and only her husband can open the letter and claim the bequest.

## Links

| What | Where |
|---|---|
| Demo video (3 min) | ${VIDEO} |
| Live app | ${SITE} |
| Try it as a family (judge door) | ${SITE}/family |
| A released estate (recorded live run) | ${SITE}/heir/recorded |
| Break lab | ${SITE}/lab |
| Proof | ${SITE}/proof |
| Contract on diana | \`${dep.contract}\` ([deployment tx](${ex(dep.deployTx.replace(/^0x/, ""))})). Switch the explorer to Testnet at the top. |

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

1. Open ${SITE}/family and create the owner and heir identities (about a minute; keys stay in your browser).
2. Press Seal it. Your letter is sealed in the browser and the contract pins the heir and guardians.
3. Open the estate page. Watch the clock. Press "I'm here" to reset it, or wait.
4. When the grace period ends the demo guardians release; open the heir page and read your letter, then claim.
5. Open ${SITE}/lab to see ${attacks.length} early-open attempts and their receipts.

## How it meets the bar

| Requirement | Where it is shown |
|---|---|
| post-quantum encryption for QoreChain-addressed recipients | letters and keys sealed with QoreSeal to qor1 accounts: \`lib/crypto/estate.ts\`, recorded run step "heir opens the letter" |
| ML-KEM-1024 encryption | \`@qorechain/qoreseal\` hybrid ML-KEM-1024 + X25519; A13 transcript in \`docs/proof/attacks.json\` |
| registered recipient keys | recipient cards verified against the KEM registry and the ML-DSA-87 key on chain: \`lib/chain/recipients.ts\` |
| ML-DSA key binding | heir and guardian key hashes pinned at seal: \`contracts/src/CodicilEstate.sol\` (\`HeirKeyChanged\`, \`GuardianKeyChanged\`) |
| client-side encryption and decryption | all sealing and opening happens in the browser: \`lib/browser/actions.ts\`, \`app/heir/[id]/page.tsx\` |
| works as described | recorded lifecycle on diana, final state ${rec.finalState}: [docs/proof/recorded-run.json](docs/proof/recorded-run.json) |
| QoreChain tech usage verified on repo and chain | every state change is checked by \`pqcVerify\` against \`pqcKeyStatus\`; receipts in the recorded run and the lab |
| post-quantum correctness and security | ${tests.total_passed} Foundry tests including malformed precompile answers, fuzz, and ${tests.invariants_passed} invariants: [docs/proof/tests.txt](docs/proof/tests.txt) |
| originality | release on silence, key pinning, a bequest, and guardians that cannot open alone |
| clarity, UX and documentation | this README, \`/docs\`, \`docs/THREAT_MODEL.md\`, \`docs/DESIGN.md\` |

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

\`\`\`
CK       = HKDF-SHA3-256( K_heir || K_release , info = "codicil/v1|" + estateId + "|" + epoch )
letterCT = AES-256-GCM( CK, letter, aad = estateId|epoch )
K_heir     sealed to the heir          (purpose codicil/heir)
K_release  Shamir 2-of-3, each share sealed to a guardian (codicil/share)
owner copy sealed to the owner         (codicil/owner)
release: guardian opens a share and re-seals it to the heir (codicil/release)
\`\`\`

## Built on QoreChain

| Kit or primitive | What it does here |
|---|---|
| \`pqcVerify\` (0x0a01), \`pqcKeyStatus\` (0x0a02) | every check-in, hold, release, claim, amend and seal is authorised by an ML-DSA-87 signature |
| \`@qorechain/qoreseal\` | ML-KEM-1024 + X25519 envelopes, recipient cards, KEM key registration |
| \`@qorechain/qoresign\` | ML-DSA-87 message signing (QoreSign message signing v1), card signing |
| \`@qorechain/sdk\` | unified accounts, PQC key registration with proof of possession, EVM window, native transactions |
| \`@qorechain/evm\` | EVM window status and cost |

## The break campaign

${attacks.length} early-open attempts, ${attacks.filter((a: any) => a.opened).length} opened. ${chainAttacks} ran as refused transactions on diana.

| # | Attack | Stopped by | Kind | Receipt |
|---|---|---|---|---|
${attacks.map((a: any) => `| ${a.id} | ${a.title} | ${a.stoppedBy} | ${a.kind} | ${a.tx ? `[tx](${ex(a.tx.replace(/^0x/, ""))})` : "transcript"} |`).join("\n")}

Liveness runs in the same file: one guardian absent and the estate still opens on time, a check-in during grace cancels release, a second Hold is refused.

## What we measured

See [docs/FINDINGS.md](docs/FINDINGS.md)${pend ? "" : ""}. Findings are generated from raw probe output in \`docs/proof/probes/\`.

## Proof on testnet

Contract \`${dep.contract}\`. Recorded live run (${rec.recordedAt.slice(0, 10)}, demo pace, test keys):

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

\`npm run verify\` reads only the public chain and, with \`SITE_URL\`, the deployed site. A daily GitHub Action runs it.

## Scope

- Testnet only. Test keys, no value.
- Demo pace (minutes) is for showing a full lifecycle live. It is flagged on chain and in the app. Real estates use 30 days or more.
- Two guardians colluding with the heir before the owner goes quiet can open early. That is the same trust people place in executors.
- The demo guardians run on the server and are labelled as such.
- Attack A8 is covered by a contract test only; a key rotation message for an existing account was not available to this build.
- Identities are browser keys (generated and kept in the browser, with a backup file). An owner can instead sign with the QoreX wallet through \`signArbitrary\` (message signing v1) where the wallet build supports it. Heirs and guardians use browser identities, because a site cannot register their encryption keys in the wallet.
- The web app is served by us; the repository and the verify job let anyone check the chain without trusting it.
- Full list: [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md).

## Built with AI

See [AI_USAGE.md](AI_USAGE.md).

## Credits

QoreChain SDK, QoreSeal, QoreSign, QoreChain EVM kit (Apache-2.0); \`shamir-secret-sharing\` (MIT); \`@noble/ciphers\`, \`@noble/hashes\` (MIT); viem (MIT); Next.js, React, Tailwind CSS, Framer Motion (MIT); Foundry and forge-std (MIT or Apache-2.0). The bech32 text helper in the contract follows the public BIP-173 algorithm. The EVM window flow follows the \`create-qorechain-dapp\` foundry template. Fonts: Zodiak and General Sans from Fontshare (Fontshare Free Font License, web use allowed), Martian Mono (SIL Open Font License). Hero photograph supplied by the author.

## License

MIT, see [LICENSE](LICENSE).
`;
writeFileSync("README.md", md);
console.log("README.md written");
void step;
