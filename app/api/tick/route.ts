import { NextResponse } from "next/server";
import { keccak256, type Hex } from "viem";
import { listSealed, getEstate, stateOf, opensAt, fetchBundle, read } from "@/lib/chain/reader";
import { relay } from "@/lib/chain/client";
import { demoGuardians } from "@/lib/server/demo";
import { guardianReseal, decodeBundle } from "@/lib/crypto/estate";
import { shareText, signText } from "@/lib/chain/texts";
import { CONTRACT, CHAIN_ID } from "@/lib/chain/reader";
import { recipientFor } from "@/lib/server/directory";
import { count } from "@/lib/server/counters";
import { setNx, set } from "@/lib/server/kv";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

/** The watcher. Reads every estate's clock and, once an estate is releasable, lets demo guardians post their shares. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!(await setNx("tick:lock", "1", 25))) return NextResponse.json({ skipped: "another tick is running" });
  const demo = await demoGuardians();
  const demoEvm = new Map(demo.map((g, i) => [g.acc.evm.toLowerCase(), { g, i }]));
  const summary: Record<string, number> = { living: 0, quiet: 0, releasable: 0, released: 0, settled: 0, revoked: 0, shares: 0 };
  const log: string[] = [];
  for (const row of await listSealed()) {
    const st = await stateOf(row.id);
    summary[st] = (summary[st] ?? 0) + 1;
    if (st !== "releasable") continue;
    const e = await getEstate(row.id);
    const bundle = decodeBundle(Uint8Array.from(Buffer.from((await fetchBundle(row.id)).slice(2), "hex")));
    const heirRecipient = await recipientFor(e.heir);
    if (!heirRecipient) { log.push(`${row.id}: heir recipient card unavailable`); continue; }
    for (let i = 0; i < 3; i++) {
      const d = demoEvm.get(e.guardians[i].toLowerCase());
      if (!d || (e.sharesPosted & (1 << i)) !== 0) continue;
      try {
        const ctx = { chainId: CHAIN_ID, estateId: row.id, epoch: e.epoch };
        const resealed = ("0x" + Buffer.from(guardianReseal({ ctx, index: i as 0 | 1 | 2, guardianEnvelope: bundle.guardianEnvelopes[i], guardianKeys: d.g.seal, heir: heirRecipient })).toString("hex")) as Hex;
        const exp = Math.floor(Date.now() / 1000) + 3600;
        const sig = signText(CHAIN_ID, d.g.acc.pqc.secretKey, shareText({ contract: CONTRACT }, row.id, d.g.acc.evm, i, e.epoch, Number(e.lastCheckIn), keccak256(resealed), exp));
        await relay("releaseShare", [row.id, e.epoch, i, resealed, BigInt(exp), sig]);
        summary.shares++; await count("tick.demoShare"); log.push(`${row.id}: demo guardian ${i + 1} released`);
        if (summary.shares >= 4) break;
      } catch (err) { log.push(`${row.id}: guardian ${i + 1}: ${(err as Error).message.slice(0, 120)}`); }
    }
  }
  await count("tick");
  await set("tick:last", JSON.stringify({ at: new Date().toISOString(), summary }));
  void opensAt; void read;
  return NextResponse.json({ at: new Date().toISOString(), summary, log });
}
