// F3, F4, F6, F8 against diana, plus honest "not run" records for F7 and F9. Raw output goes to docs/proof/probes/.
import { keccak256, toHex, type Hex } from "viem";
import { generateMnemonic, english } from "viem/accounts";
import { deriveUnifiedAccount, buildRegisterPqcKeyMsg, signProofOfPossession, fetchPqcStatus } from "@qorechain/sdk";
import { messagePqSignBytes, pqSign, deriveCanonicalPqKey, deriveClassicalKey, addressFromPublicKey } from "@qorechain/qoresign";
import { deriveSealKeys } from "@qorechain/qoreseal";
import { fetchKemKey } from "@qorechain/qoreseal/network";
import { accountFor, bankSend, broadcast, NET, registerKem, ensurePqcKey } from "../../lib/chain/native";
import { writeProbe } from "./lib";
import { party } from "../../lib/chain/parties";
import { sealEstate, encodeBundle } from "../../lib/crypto/estate";
import { estateId, hex, sealEstateTx } from "../../lib/chain/estate";
import { publicClient } from "../../lib/chain/reader";
import { pqKeyOf } from "../../lib/chain/pqkey";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const treasury = await accountFor("TREASURY");
async function fresh() {
  const acc = await deriveUnifiedAccount(generateMnemonic(english, 256), 0);
  await bankSend(treasury, acc.cosmos, 600_000n);
  for (let i = 0; i < 20; i++) { const r = await fetch(`${NET.rest}/cosmos/auth/v1beta1/accounts/${acc.cosmos}`); if (r.ok) break; await sleep(1500); }
  return acc;
}

// ---------- F3: first registration by a classical-only transaction, and a second key afterwards
{
  const acc = await fresh();
  const before = await fetchPqcStatus({ rest: NET.rest, address: acc.cosmos });
  const tx1 = await ensurePqcKey(acc);
  for (let i = 0; i < 20 && !(await fetchPqcStatus({ rest: NET.rest, address: acc.cosmos })).registered; i++) await sleep(1500);
  const after = await fetchPqcStatus({ rest: NET.rest, address: acc.cosmos });
  // a second registration for the same account with a different ML-DSA-87 key, signed classically only
  const other = await deriveUnifiedAccount(generateMnemonic(english, 256), 0);
  let second: any;
  try {
    const pop = signProofOfPossession({ chainId: NET.chainId, account: acc.cosmos, keypair: other.pqc });
    const msg = buildRegisterPqcKeyMsg(acc.cosmos, { pqcKeypair: other.pqc, proofOfPossession: pop });
    const tx2 = await broadcast(acc, "classical", [msg]);
    await sleep(3000);
    const now = await pqKeyOf(acc.cosmos);
    second = { accepted: true, tx: tx2, keyAfterMatchesFirst: Buffer.from(now.key ?? []).equals(Buffer.from(acc.pqc.publicKey)), keyAfterMatchesSecond: Buffer.from(now.key ?? []).equals(Buffer.from(other.pqc.publicKey)) };
  } catch (e) { second = { accepted: false, error: String((e as Error).message).slice(0, 300) }; }
  writeProbe("F3-first-registration", {
    question: "Can an account with no ML-DSA key have one registered by a classical-only transaction? What happens to a second key afterwards?",
    account: acc.cosmos, statusBefore: before, firstRegistrationTx: tx1, statusAfterRegistered: after.registered,
    secondKeyClassicalOnly: second,
    consequence: "Heir and guardian keys are pinned by hash at seal time, and an account with no proven ML-DSA-87 key cannot be named.",
  });
}

// ---------- F4: QoreSign message bytes against the chain's own pqcVerify
{
  const m = await party("RECORDED_OWNER");
  const text = "codicil/v1|probe|F4";
  const bytes = messagePqSignBytes(NET.chainId, text);
  const sig = pqSign(m.acc.pqc.secretKey, bytes);
  const key = (await pqKeyOf(m.acc.cosmos)).key!;
  const call = async (b: Uint8Array) => (await (await fetch(NET.evm, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: "0x0000000000000000000000000000000000000a01", data: encode(key, sig, b) }, "latest"] }) })).json()) as any;
  const ok = await call(bytes);
  const wrongChain = await call(messagePqSignBytes("qorechain-vladi", text));
  const plain = await call(new TextEncoder().encode(text));
  writeProbe("F4-qorex-text", {
    question: "Which exact bytes are signed by message signing v1, and does the chain's pqcVerify accept them?",
    signedBytesLayout: "\"qorechain-msg-v1|\" + chainId + \"|\" + text",
    pqcVerifyRightBytes: ok.result, pqcVerifyWrongChainId: wrongChain.result, pqcVerifyTextWithoutPrefix: plain.result,
    note: "Also exercised end to end: seal and check-in signatures made through QoreSign message signing were accepted by CodicilEstate on diana. The 4096-byte limit and the reserved prefix refusal belong to the wallet and were not exercised here.",
  });
}
function encode(key: Uint8Array, sig: Uint8Array, msg: Uint8Array): string {
  const pad = (n: number) => Math.ceil(n / 32) * 32;
  const word = (n: number) => n.toString(16).padStart(64, "0");
  const part = (b: Uint8Array) => word(b.length) + Buffer.from(b).toString("hex").padEnd(pad(b.length) * 2, "0");
  const p = [part(key), part(sig), part(msg)];
  const off0 = 96, off1 = off0 + p[0].length / 2, off2 = off1 + p[1].length / 2;
  return "0x" + "8a2ec2bd".slice(0, 0) + selector() + word(off0) + word(off1) + word(off2) + p.join("");
}
function selector() { return keccak256(toHex("pqcVerify(bytes,bytes,bytes)")).slice(2, 10); }

// ---------- F6: gas per byte of the sealed bundle
{
  const owner = await party("RECORDED_OWNER"), heir = await party("RECORDED_HEIR");
  const gs = await Promise.all(["RECORDED_G1", "RECORDED_G2", "RECORDED_G3"].map(party)) as [any, any, any];
  const out: any[] = [];
  for (const letter of ["Short note.", "x".repeat(4096)]) {
    const salt = keccak256(toHex(`f6-${letter.length}-${Date.now()}`));
    const id = await estateId(owner.acc.evm, salt);
    const bundle = await sealEstate({ chainId: NET.chainId, estateId: id, epoch: 1, letter, heir: heir.recipient, owner: owner.recipient, guardians: [gs[0].recipient, gs[1].recipient, gs[2].recipient] });
    const bytes = hex(encodeBundle(bundle));
    const s = await sealEstateTx({ owner, salt, heir, guardians: gs, quiet: 600, grace: 600, bundle: bytes });
    const rc = await publicClient.getTransactionReceipt({ hash: s.hash as Hex });
    out.push({ letterBytes: letter.length, bundleBytes: (bytes.length - 2) / 2, gasUsed: rc.gasUsed.toString(), costQor: Number(rc.gasUsed * rc.effectiveGasPrice) / 1e18, tx: s.hash });
  }
  const dg = BigInt(out[1].gasUsed) - BigInt(out[0].gasUsed), db = out[1].bundleBytes - out[0].bundleBytes;
  writeProbe("F6-bundle-gas", { question: "Gas per byte of the sealed bundle, and the largest bundle that fits one transaction.", runs: out, gasPerExtraByte: +(Number(dg) / db).toFixed(2), contractCapBytes: 32768, fitsInOneTx: "a 4 KB letter (about 13 KB bundle) sealed in one transaction" });
}

// ---------- F8: KEM registration round trip and time to visibility
{
  const acc = await fresh();
  await ensurePqcKey(acc);
  for (let i = 0; i < 20 && !(await fetchPqcStatus({ rest: NET.rest, address: acc.cosmos })).registered; i++) await sleep(1500);
  const seal = deriveSealKeys({ mnemonic: acc.mnemonic!, passphrase: "codicil/seal/v1" });
  const t0 = Date.now();
  const tx = await registerKem(acc, seal.mlkemPublicKey);
  const afterSend = Date.now() - t0;
  let visibleMs: number | null = null;
  for (let i = 0; i < 40; i++) { const k: any = await fetchKemKey({ rest: NET.rest, address: acc.cosmos }).catch(() => ({})); if (k.registered) { visibleMs = Date.now() - t0; break; } await sleep(500); }
  const k: any = await fetchKemKey({ rest: NET.rest, address: acc.cosmos });
  writeProbe("F8-kem", { question: "MsgRegisterKEMKey then fetchKemKey: round trip and time to visibility.", tx, msToTxConfirmed: afterSend, msToVisibleOnRest: visibleMs, keyMatches: !!k.mlkemPublicKey && Buffer.from(k.mlkemPublicKey).equals(Buffer.from(seal.mlkemPublicKey)) });
}

writeProbe("F7-handles", { question: "Does @qorechain/handles resolve and verify a real QoreX handle on testnet?", status: "not run", reason: "The HandleClient needs the registry base URL and the pinned registry public key, and no registered handle was available to test. The recipient is named by qor1 address instead." });
writeProbe("F9-keeper-link", { question: "Does a linked agent key with one allowed EVM call refuse any other selector?", status: "not run", reason: "The optional Keeper guardian was not built, so no agent key was linked." });
void deriveCanonicalPqKey; void deriveClassicalKey; void addressFromPublicKey;
