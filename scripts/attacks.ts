// The break campaign: 13 ways to open an estate early, each tried on diana. Writes docs/proof/attacks.json.
import { writeFileSync } from "node:fs";
import { keccak256, toHex, type Hex } from "viem";
import { open as sealOpen } from "@qorechain/qoreseal";
import { combine } from "shamir-secret-sharing";
import { party, type Party } from "../lib/chain/parties";
import { attempt, relay } from "../lib/chain/client";
import { NET } from "../lib/chain/native";
import { ctx, estateId, getEstate, hex, nowSec, opensAt, sealEstateTx, sign, stateOf, explorerTx } from "../lib/chain/estate";
import { checkInText, claimText, amendText, holdText, shareText, termsHash } from "../lib/chain/texts";
import { fetchBundle, FUSD, read } from "../lib/chain/reader";
import { sealEstate, encodeBundle, decodeBundle, PURPOSE, contentKey, guardianReseal } from "../lib/crypto/estate";
import { termsFor } from "../lib/chain/estate";
import { gcm } from "@noble/ciphers/aes.js";

type Row = { id: string; title: string; stoppedBy: string; kind: "chain" | "transcript" | "contract-test"; refusal?: string | null; tx?: string; reverted?: boolean; detail?: string; opened: boolean; at: string };
const rows: Row[] = [];
const push = (r: Omit<Row, "at">) => { rows.push({ ...r, at: new Date().toISOString() }); console.log(r.id, r.refusal ?? "", r.tx ?? "", r.detail ?? ""); };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (t: number) => { while (nowSec() <= t + 4) await sleep(3000); };
const exp = () => nowSec() + 3600;
const ZERO = "0x0000000000000000000000000000000000000000";
const LETTER = "A letter the attacks must not read.";

async function chainAttack(id: string, title: string, stoppedBy: string, fn: any, args: unknown[], want: string, value?: bigint) {
  const r = await attempt(fn, args, { value });
  const ok = r.refusal === want && r.mined === "reverted";
  push({ id, title, stoppedBy, kind: "chain", refusal: r.refusal, tx: r.hash, reverted: r.mined === "reverted", opened: false, detail: ok ? "refused as expected" : `UNEXPECTED: wanted ${want}` });
  if (!ok) throw new Error(`${id}: expected ${want}, got ${r.refusal}/${r.mined}`);
}

async function fixture(name: string, owner: Party, heir: Party, gs: [Party, Party, Party], quiet: number, grace: number) {
  const salt = keccak256(toHex(`${name}-${Date.now()}`));
  const id = await estateId(owner.acc.evm, salt);
  const ectx = { chainId: NET.chainId, estateId: id, epoch: 1 };
  const bundle = await sealEstate({ ...ectx, letter: LETTER, heir: heir.recipient, owner: owner.recipient, guardians: [gs[0].recipient, gs[1].recipient, gs[2].recipient] });
  const s = await sealEstateTx({ owner, salt, heir, guardians: gs, quiet, grace, bundle: hex(encodeBundle(bundle)) });
  console.log(name, "sealed", id, s.hash);
  return { id, salt, bundle, ectx, sealTx: s.hash };
}

async function main() {
  const [owner, heir, g1, g2, g3, thief] = await Promise.all(["RECORDED_OWNER", "RECORDED_HEIR", "RECORDED_G1", "RECORDED_G2", "RECORDED_G3", "DEPLOYER"].map(party));
  const gs: [Party, Party, Party] = [g1, g2, g3];

  // fixtures: F1 stays living (10 min quiet), F2 and F3 run at demo pace
  const [f1, f2, f3] = [
    await fixture("lab-living", owner, heir, gs, 600, 600),
    await fixture("lab-release", owner, heir, gs, 120, 60),
    await fixture("lab-grace", owner, heir, gs, 120, 60),
  ];
  // a small bequest in the release fixture, so the claim attack has something to steal
  await relay("deposit", [f2.id, ZERO, 10_000_000_000_000_000n], { value: 10_000_000_000_000_000n });
  const E1 = await getEstate(f1.id as Hex);

  // ---- off-chain attacks on the real sealed bundle read back from the public record
  const live = decodeBundle(Uint8Array.from(Buffer.from((await fetchBundle(f1.id as Hex)).slice(2), "hex")));
  const aad = (extra?: number) => new TextEncoder().encode(extra === undefined ? `${f1.id}|1` : `${f1.id}|1|${extra}`);
  // A1
  const kHeir = sealOpen({ chainId: NET.chainId, purpose: PURPOSE.heir, envelope: live.heirEnvelope, keys: heir.seal, aad: aad() });
  let a1 = 0;
  for (let i = 0; i < 50; i++) { try { gcm(contentKey(kHeir, crypto.getRandomValues(new Uint8Array(32)), f1.ectx), live.letterCt.slice(0, 12), aad()).decrypt(live.letterCt.slice(12)); a1++; } catch { /* refused */ } }
  push({ id: "A1", title: "The heir opens the letter before release, using K_heir", stoppedBy: "Cryptography: the content key needs K_release as well", kind: "transcript", opened: a1 > 0, detail: `K_heir opened from the public record with the heir's own keys; 50 guesses of K_release, ${a1} decrypted the letter` });
  // A2
  const shares = [0, 1, 2].map((i) => sealOpen({ chainId: NET.chainId, purpose: PURPOSE.share, envelope: live.guardianEnvelopes[i], keys: gs[i].seal, aad: aad(i) }));
  const kRel = await combine(shares);
  let a2 = 0;
  for (let i = 0; i < 50; i++) { try { gcm(contentKey(crypto.getRandomValues(new Uint8Array(32)), kRel, f1.ectx), live.letterCt.slice(0, 12), aad()).decrypt(live.letterCt.slice(12)); a2++; } catch { /* refused */ } }
  push({ id: "A2", title: "All three guardians pool their pieces", stoppedBy: "Cryptography: K_release alone cannot derive the content key without K_heir", kind: "transcript", opened: a2 > 0, detail: `three shares combined into a 32-byte K_release; 50 guesses of K_heir, ${a2} decrypted the letter` });
  // A13
  let a13 = 0, tried = 0;
  const partial = { ...thief.seal, x25519SecretKey: heir.seal.x25519SecretKey, x25519PublicKey: heir.seal.x25519PublicKey };
  for (const [purpose, env] of [[PURPOSE.heir, live.heirEnvelope], [PURPOSE.owner, live.ownerEnvelope], ...live.guardianEnvelopes.map((e) => [PURPOSE.share, e] as [string, Uint8Array])] as [string, Uint8Array][]) {
    for (const a of [aad(), aad(0), aad(1), aad(2)]) { tried++; try { sealOpen({ chainId: NET.chainId, purpose, envelope: env, keys: partial, aad: a }); a13++; } catch { /* ML-KEM half holds */ } }
  }
  push({ id: "A13", title: "Q-Day replay: the attacker holds the heir's X25519 secret and every envelope on the public record", stoppedBy: "ML-KEM-1024 half of the hybrid seal holds", kind: "transcript", opened: a13 > 0, detail: `simulation of a broken classical half; ${tried} open attempts across the real envelopes, ${a13} succeeded` });

  // ---- A8 is covered by a contract test only
  push({ id: "A8", title: "The heir's key is rotated by a thief after sealing, then claim", stoppedBy: "Contract HeirKeyChanged (pinned key hash)", kind: "contract-test", opened: false, detail: "forge test test_claim_heir_key_rotated_reverts_A8 passes. Not reproduced on diana: a key rotation message for an existing account was not available to this build." });

  // ---- A7 name an heir with no ML-DSA key (fresh random account)
  const stranger = "0x" + "9".repeat(40) as Hex;
  const t7 = termsFor({ heir: { ...heir, acc: { ...heir.acc, evm: stranger } } as Party, guardians: gs, quiet: 600, grace: 600, bundle: "0x01" });
  await chainAttack("A7", "Name an heir whose account has no ML-DSA key (takeover-able)", "Contract NoPqcKey at seal", "seal",
    [keccak256(toHex("a7")), owner.acc.evm, { heir: stranger, guardians: gs.map((g) => g.acc.evm), quietSeconds: 600n, graceSeconds: 600n, bundle: "0x01" }, 1n, BigInt(exp()), "0x" + "00".repeat(4627)], "NoPqcKey");
  void t7;

  // ---- A3 share before the owner is quiet
  {
    const share = "0x0102" as Hex, e = exp();
    await chainAttack("A3", "A guardian posts a piece before the owner is quiet", "Contract NotQuietYet(opensAt)", "releaseShare",
      [f1.id, 1, 0, share, BigInt(e), sign(g1, shareText(ctx(), f1.id as Hex, g1.acc.evm, 0, 1, Number(E1.lastCheckIn), keccak256(share), e))], "NotQuietYet");
  }
  // ---- A4 forged check-in (signature by a different ML-DSA key)
  {
    const e = exp(), n = Number(E1.ownerNonce) + 1;
    await chainAttack("A4", "Stolen owner classical key forges \"I'm here\" to lock the heirs out", "pqcVerify: BadPqcSignature", "checkIn",
      [f1.id, BigInt(n), BigInt(e), sign(thief, checkInText(ctx(), f1.id as Hex, 1, owner.acc.evm, n, e))], "BadPqcSignature");
  }
  // ---- A5 forged amend naming the thief as heir
  {
    const e = exp(), n = Number(E1.ownerNonce) + 1;
    const { t, th } = termsFor({ heir: thief, guardians: gs, quiet: 600, grace: 600, bundle: "0x0102" });
    await chainAttack("A5", "Stolen owner classical key amends the heir to the thief", "pqcVerify: BadPqcSignature", "amend",
      [f1.id, { heir: t.heir, guardians: t.guardians, quietSeconds: 600n, graceSeconds: 600n, bundle: t.bundle }, BigInt(n), BigInt(e), sign(thief, amendText(ctx(), f1.id as Hex, 2, owner.acc.evm, t, th, n, e))], "BadPqcSignature");
  }
  // ---- A6 replay an old check-in: one real check-in, then the same bytes again
  {
    const e = exp(), n = Number(E1.ownerNonce) + 1;
    const sig = sign(owner, checkInText(ctx(), f1.id as Hex, 1, owner.acc.evm, n, e));
    const ok = await relay("checkIn", [f1.id, BigInt(n), BigInt(e), sig]);
    push({ id: "L-checkin", title: "A real check-in (control)", stoppedBy: "accepted by design", kind: "chain", tx: ok.hash, opened: false, detail: "owner signature accepted" });
    await chainAttack("A6", "Replay an old check-in", "Contract NonceUsed", "checkIn", [f1.id, BigInt(n), BigInt(e), sig], "NonceUsed");
  }
  // ---- A11 old epoch after the owner amended
  {
    const e = exp(), n = Number((await getEstate(f1.id as Hex)).ownerNonce) + 1;
    const { t, th } = termsFor({ heir, guardians: gs, quiet: 600, grace: 600, bundle: "0x0a0b" });
    await relay("amend", [f1.id, { heir: t.heir, guardians: t.guardians, quietSeconds: 600n, graceSeconds: 600n, bundle: t.bundle }, BigInt(n), BigInt(e), sign(owner, amendText(ctx(), f1.id as Hex, 2, owner.acc.evm, t, th, n, e))]);
    const share = "0x0102" as Hex;
    await chainAttack("A11", "A piece from the old epoch after the owner amended", "Contract StaleEpoch", "releaseShare",
      [f1.id, 1, 0, share, BigInt(e), sign(g1, shareText(ctx(), f1.id as Hex, g1.acc.evm, 0, 1, Number(E1.lastCheckIn), keccak256(share), e))], "StaleEpoch");
  }

  // ---- fixture 3: L2 owner checks in during grace, release cancelled
  {
    const E3 = await getEstate(f3.id as Hex);
    await until(Number(E3.lastCheckIn) + 125);
    const st = await stateOf(f3.id as Hex);
    const n = Number(E3.ownerNonce) + 1, e = exp();
    const r = await relay("checkIn", [f3.id, BigInt(n), BigInt(e), sign(owner, checkInText(ctx(), f3.id as Hex, 1, owner.acc.evm, n, e))]);
    const after = await stateOf(f3.id as Hex);
    push({ id: "L2", title: "Owner checks in during the grace period; release is cancelled", stoppedBy: "Contract: a check-in resets the clock", kind: "chain", tx: r.hash, opened: false, detail: `state before: ${st}; after: ${after}` });
    if (after !== "living") throw new Error("L2 failed");
  }

  // ---- fixture 2: L3 hold, A10 forged share, A12 swapped bytes, L1 release with one guardian absent, A9 thief claims
  {
    const E2 = await getEstate(f2.id as Hex);
    await until(Number(E2.lastCheckIn) + 125);
    const e = exp();
    const hold = await relay("hold", [f2.id, 1, 0, BigInt(e), sign(g1, holdText(ctx(), f2.id as Hex, g1.acc.evm, 0, 1, Number(E2.lastCheckIn), e))]);
    push({ id: "L3a", title: "Guardian 1 presses Hold once", stoppedBy: "accepted by design", kind: "chain", tx: hold.hash, opened: false, detail: "opensAt pushed by one grace period" });
    await chainAttack("L3", "A second Hold by the same guardian", "Contract AlreadyHeld", "hold", [f2.id, 1, 0, BigInt(e), sign(g1, holdText(ctx(), f2.id as Hex, g1.acc.evm, 0, 1, Number(E2.lastCheckIn), e))], "AlreadyHeld");
    await until(Number(await opensAt(f2.id as Hex)));
    const L2 = decodeBundle(Uint8Array.from(Buffer.from((await fetchBundle(f2.id as Hex)).slice(2), "hex")));
    const E2b = await getEstate(f2.id as Hex);
    const resealed = (i: 0 | 1 | 2) => hex(guardianReseal({ ctx: f2.ectx, index: i, guardianEnvelope: L2.guardianEnvelopes[i], guardianKeys: gs[i].seal, heir: heir.recipient }));
    const r1 = resealed(1);
    const e2 = exp();
    // A10 forged guardian signature
    await chainAttack("A10", "Forged guardian signature on a piece", "pqcVerify: BadPqcSignature", "releaseShare",
      [f2.id, 1, 1, r1, BigInt(e2), sign(thief, shareText(ctx(), f2.id as Hex, g2.acc.evm, 1, 1, Number(E2b.lastCheckIn), keccak256(r1), e2))], "BadPqcSignature");
    // A12 relayer swaps the bytes in flight: honest signature over r1, different bytes sent
    await chainAttack("A12", "The relayer swaps the piece bytes in flight", "Signature covers keccak(sealedShare): BadPqcSignature", "releaseShare",
      [f2.id, 1, 1, "0xdeadbeef", BigInt(e2), sign(g2, shareText(ctx(), f2.id as Hex, g2.acc.evm, 1, 1, Number(E2b.lastCheckIn), keccak256(r1), e2))], "BadPqcSignature");
    // L1 two guardians release, guardian 1 never posts
    for (const [i, g] of [[1, g2], [2, g3]] as const) {
      const rs = resealed(i), ex = exp();
      const r = await relay("releaseShare", [f2.id, 1, i, rs, BigInt(ex), sign(g, shareText(ctx(), f2.id as Hex, g.acc.evm, i, 1, Number(E2b.lastCheckIn), keccak256(rs), ex))]);
      push({ id: `L1.${i}`, title: `Guardian ${i + 1} releases (guardian 1 absent)`, stoppedBy: "accepted by design", kind: "chain", tx: r.hash, opened: false, detail: "re-sealed to the heir" });
    }
    const st = await stateOf(f2.id as Hex);
    push({ id: "L1", title: "One of three guardians absent; the estate still opens on time", stoppedBy: "2-of-3 threshold", kind: "chain", opened: false, detail: `state: ${st}` });
    // A9 thief with the heir's classical key but not its ML-DSA key tries to claim
    const ex = exp();
    await chainAttack("A9", "Stolen heir classical key claims the bequest", "pqcVerify: BadPqcSignature", "claim",
      [f2.id, thief.acc.evm, ZERO, BigInt(ex), sign(thief, claimText(ctx(), f2.id as Hex, heir.acc.evm, thief.acc.evm, ZERO, 1, ex))], "BadPqcSignature");
    const left = await read<bigint>("bequestToken", [f2.id, ZERO]);
    push({ id: "A9b", title: "Bequest after the claim attempt", stoppedBy: "state check", kind: "chain", opened: false, detail: `bequest still held by the contract: ${left} wei` });
  }

  const attempts = rows.filter((r) => /^A\d+$/.test(r.id));
  const opened = attempts.filter((r) => r.opened).length;
  writeFileSync("docs/proof/attacks.json", JSON.stringify({ network: "qorechain-diana", ranAt: new Date().toISOString(), attempts: attempts.length, opened, rows, fixtures: { living: f1.id, release: f2.id, grace: f3.id } }, null, 2) + "\n");
  console.log(`done: ${attempts.length} attempts, ${opened} opened`);
  void FUSD; void explorerTx; void combine;
}
main().catch((e) => { console.error(e); writeFileSync("docs/proof/attacks-partial.json", JSON.stringify(rows, null, 2)); process.exit(1); });
