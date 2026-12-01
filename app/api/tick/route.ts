import { NextResponse } from "next/server";
import { listSealed, stateOf, getEstate } from "@/lib/chain/reader";
import { releaseDemoShares } from "@/lib/server/release";
import { recipientFor } from "@/lib/server/directory";
import { count } from "@/lib/server/counters";
import { setNx, set } from "@/lib/server/kv";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

/** The watcher. Reads every estate's clock and moves releasable estates forward through the demo guardians. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!(await setNx("tick:lock", "1", 25))) return NextResponse.json({ skipped: "another tick is running" });
  const summary: Record<string, number> = {};
  const log: string[] = [];
  for (const row of await listSealed()) {
    const st = await stateOf(row.id);
    summary[st] = (summary[st] ?? 0) + 1;
    if (st !== "releasable") continue;
    const heir = await recipientFor((await getEstate(row.id)).heir).catch(() => null);
    if (!heir) { log.push(`${row.id}: heir card not in the directory`); continue; }
    log.push(...(await releaseDemoShares(row.id, heir)));
  }
  await count("tick");
  await set("tick:last", JSON.stringify({ at: new Date().toISOString(), summary }));
  return NextResponse.json({ at: new Date().toISOString(), summary, log });
}
