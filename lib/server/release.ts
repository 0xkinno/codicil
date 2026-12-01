import { keccak256, type Hex } from "viem";
import type { SealRecipient } from "@qorechain/qoreseal";
import { getEstate, stateOf, fetchBundle, CONTRACT, CHAIN_ID } from "@/lib/chain/reader";
import { relay } from "@/lib/chain/client";
import { demoGuardians } from "@/lib/server/demo";
import { guardianReseal, decodeBundle } from "@/lib/crypto/estate";
import { shareText, signText } from "@/lib/chain/texts";
import { count } from "@/lib/server/counters";

/** Once an estate is releasable, the demo guardians (server-held, labelled) post their pieces, re-sealed to the heir. */
export async function releaseDemoShares(id: Hex, heir: SealRecipient): Promise<string[]> {
  const log: string[] = [];
  if ((await stateOf(id)) !== "releasable") return log;
  const demo = await demoGuardians();
  const byEvm = new Map(demo.map((g) => [g.acc.evm.toLowerCase(), g]));
  const e = await getEstate(id);
  const bundle = decodeBundle(Uint8Array.from(Buffer.from((await fetchBundle(id)).slice(2), "hex")));
  for (let i = 0; i < 3; i++) {
    const g = byEvm.get(e.guardians[i].toLowerCase());
    if (!g || (e.sharesPosted & (1 << i)) !== 0) continue;
    try {
      const ctx = { chainId: CHAIN_ID, estateId: id, epoch: e.epoch };
      const resealed = ("0x" + Buffer.from(guardianReseal({ ctx, index: i as 0 | 1 | 2, guardianEnvelope: bundle.guardianEnvelopes[i], guardianKeys: g.seal, heir })).toString("hex")) as Hex;
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const sig = signText(CHAIN_ID, g.acc.pqc.secretKey, shareText({ contract: CONTRACT }, id, g.acc.evm, i, e.epoch, Number(e.lastCheckIn), keccak256(resealed), exp));
      await relay("releaseShare", [id, e.epoch, i, resealed, BigInt(exp), sig]);
      await count("demoGuardian.share");
      log.push(`demo guardian ${i + 1} released`);
    } catch (err) { log.push(`guardian ${i + 1}: ${(err as Error).message.slice(0, 120)}`); }
  }
  return log;
}
