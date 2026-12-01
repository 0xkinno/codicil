// The full lifecycle on diana with real keys, at demo pace, recorded to docs/proof/recorded-run.json.
// seal -> bequest -> check-in -> quiet -> guardian hold -> two guardians release (one absent) -> heir opens -> heir claims.
import { writeFileSync } from "node:fs";
import { keccak256, toHex, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { createWalletClient, http, encodeFunctionData, parseAbi } from "viem";
import { guardianReseal, heirOpen, sealEstate, encodeBundle, decodeBundle, ownerOpen } from "../lib/crypto/estate";
import { party } from "../lib/chain/parties";
import { relay, publicClient, chain, deployment } from "../lib/chain/client";
import { accountFor, bankSend, balances } from "../lib/chain/native";
import { checkInTx, ctx, estateId, fetchBundle, getEstate, hex, nowSec, opensAt, sealEstateTx, sign, stateOf, explorerTx } from "../lib/chain/estate";
import { claimText, holdText, shareText } from "../lib/chain/texts";
import { NET } from "../lib/chain/native";
import { fetchShares } from "../lib/chain/reader";

const LETTER = process.env.LETTER ?? "Marco, the seed phrase is in the grey tin under the stairs, the second word is lantern. Forgive me for the quiet. I love you both. Dana";
const steps: { step: string; hash?: string; note?: string; at: string; explorer?: string }[] = [];
const rec = (step: string, hash?: string, note?: string) => { steps.push({ step, hash, note, at: new Date().toISOString(), explorer: hash ? explorerTx(hash) : undefined }); console.log(step, hash ?? "", note ?? ""); };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (target: number) => { while (nowSec() <= target + 4) await sleep(3000); };

async function main() {
  const [owner, heir, g1, g2, g3] = await Promise.all(["RECORDED_OWNER", "RECORDED_HEIR", "RECORDED_G1", "RECORDED_G2", "RECORDED_G3"].map(party));
  const gs: [typeof g1, typeof g1, typeof g1] = [g1, g2, g3];
  const salt = keccak256(toHex(`recorded-run-${Date.now()}`));
  const id = await estateId(owner.acc.evm, salt);
  const ectx = { chainId: NET.chainId, estateId: id, epoch: 1 };

  // seal the letter client-side, then put only ciphertext on chain
  const bundle = await sealEstate({ ...ectx, letter: LETTER, heir: heir.recipient, owner: owner.recipient, guardians: [g1.recipient, g2.recipient, g3.recipient] });
  const bytes = hex(encodeBundle(bundle));
  const sealed = await sealEstateTx({ owner, salt, heir, guardians: gs, quiet: 120, grace: 60, bundle: bytes });
  rec("seal (owner ML-DSA-87 signature, relayer paid gas)", sealed.hash, `estate ${id}; bundle ${(bytes.length - 2) / 2} bytes; gas ${sealed.gasUsed}`);

  // bequest: 0.2 QOR and 5 fUSD, deposited by the relayer account on the owner's behalf (anyone may deposit)
  const dep = await relay("deposit", [id, "0x0000000000000000000000000000000000000000", 200_000_000_000_000_000n], { value: 200_000_000_000_000_000n });
  rec("deposit 0.2 QOR", dep.hash);
  const relayerAcc = await accountFor("RELAYER");
  const wallet = createWalletClient({ account: privateKeyToAccount(relayerAcc.privateKey as Hex), chain, transport: http() });
  const erc = parseAbi(["function approve(address,uint256) returns (bool)"]);
  const FUSD = deployment().fusd;
  const ap = await wallet.writeContract({ address: FUSD, abi: erc, functionName: "approve", args: [deployment().contract, 5_000_000n], gas: 200_000n, maxFeePerGas: 250_000_000_000n, maxPriorityFeePerGas: 1_000_000_000n });
  await publicClient.waitForTransactionReceipt({ hash: ap });
  const depF = await relay("deposit", [id, FUSD, 5_000_000n]);
  rec("deposit 5 fUSD", depF.hash);

  // the owner says "I'm here"
  const ci = await checkInTx(owner, id);
  rec("check-in (owner signature)", ci.hash);
  const e1 = await getEstate(id);
  const quietEnd = Number(e1.lastCheckIn) + 120;
  rec("state now", undefined, await stateOf(id));

  // go quiet
  console.log("waiting for quiet time...");
  await until(quietEnd);
  rec("state after quiet time", undefined, await stateOf(id));

  // guardian 1 asks for more time (L3)
  const e2 = await getEstate(id);
  const holdExp = nowSec() + 3600;
  const hold = await relay("hold", [id, e2.epoch, 0, BigInt(holdExp), sign(g1, holdText(ctx(), id, g1.acc.evm, 0, e2.epoch, Number(e2.lastCheckIn), holdExp))]);
  rec("guardian 1 hold (+60s)", hold.hash);
  const opens = Number(await opensAt(id));
  rec("opensAt after hold", undefined, new Date(opens * 1000).toISOString());
  await until(opens);

  // guardians 2 and 3 release; guardian 1 never posts a share (L1: one guardian absent)
  const live = decodeBundle(Uint8Array.from(Buffer.from((await fetchBundle(id)).slice(2), "hex")));
  const e3 = await getEstate(id);
  for (const [i, g] of [[1, g2], [2, g3]] as const) {
    const resealed = hex(guardianReseal({ ctx: ectx, index: i, guardianEnvelope: live.guardianEnvelopes[i], guardianKeys: g.seal, heir: heir.recipient }));
    const exp = nowSec() + 3600;
    const sig = sign(g, shareText(ctx(), id, g.acc.evm, i, e3.epoch, Number(e3.lastCheckIn), keccak256(resealed), exp));
    const r = await relay("releaseShare", [id, e3.epoch, i, resealed, BigInt(exp), sig]);
    rec(`guardian ${i + 1} releases share (re-sealed to the heir)`, r.hash);
  }
  rec("state", undefined, await stateOf(id));

  // heir opens the letter in their own keys, from the public record only
  const shares = await fetchShares(id);
  rec("heir reads released shares from the public record", undefined, `${shares.length} shares verified against the on-chain hash`);
  const text = await heirOpen({ ctx: ectx, bundle: live, heirKeys: heir.seal, released: shares });
  const ok = text === LETTER;
  rec("heir opens the letter", undefined, ok ? "decrypted letter matches the sealed text" : "MISMATCH");
  if (!ok) throw new Error("letter mismatch");
  const ownerCopy = ownerOpen({ ctx: ectx, bundle: live, ownerKeys: owner.seal });
  rec("owner copy still readable", undefined, ownerCopy === LETTER ? "yes" : "NO");

  // heir claims both assets to a fresh address
  const dest = privateKeyToAccount(keccak256(toHex(`dest-${id}`)) as Hex).address;
  const e4 = await getEstate(id);
  for (const token of ["0x0000000000000000000000000000000000000000", FUSD] as const) {
    const exp = nowSec() + 3600;
    const sig = sign(heir, claimText(ctx(), id, heir.acc.evm, dest, token, e4.epoch, exp));
    const r = await relay("claim", [id, dest, token, BigInt(exp), sig]);
    rec(`heir claims ${token === FUSD ? "fUSD" : "QOR"} to ${dest}`, r.hash);
  }
  rec("final state", undefined, await stateOf(id));
  writeFileSync("docs/proof/recorded-run.json", JSON.stringify({
    network: "qorechain-diana", contract: deployment().contract, estateId: id, salt, demoPace: true, quietSeconds: 120, graceSeconds: 60,
    parties: { owner: owner.acc.cosmos, heir: heir.acc.cosmos, guardians: [g1, g2, g3].map((g) => g.acc.cosmos), claimedTo: dest },
    letterBytes: LETTER.length, finalState: await stateOf(id), steps, label: "recorded live run on diana", recordedAt: new Date().toISOString(),
  }, null, 2) + "\n");
  console.log("recorded");
  void bankSend; void balances;
}

main().catch((e) => { console.error(e); process.exit(1); });
