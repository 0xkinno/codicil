import { NextResponse } from "next/server";
import type { Hex } from "viem";
import { getEstate, read } from "@/lib/chain/reader";
import { relay } from "@/lib/chain/client";
import { setNx } from "@/lib/server/kv";
import { count } from "@/lib/server/counters";

export const maxDuration = 120;
const AMOUNT = 10_000_000_000_000_000n; // 0.01 test QOR
/** Test treasury adds a small demo bequest to a demo-pace estate, once. Real bequests are deposited by their owners. */
export async function POST(req: Request) {
  const { id } = (await req.json()) as { id: Hex };
  const e = await getEstate(id).catch(() => null);
  if (!e || e.state !== 1 || !e.demoPace) return NextResponse.json({ error: "only a living demo-pace estate can receive a demo bequest" }, { status: 400 });
  if ((await read<bigint>("bequestToken", [id, "0x0000000000000000000000000000000000000000"])) > 0n) return NextResponse.json({ error: "already funded" }, { status: 400 });
  if (!(await setNx(`bequest:${id}`, "1", 3600))) return NextResponse.json({ error: "already funded" }, { status: 429 });
  try {
    const r = await relay("deposit", [id, "0x0000000000000000000000000000000000000000", AMOUNT], { value: AMOUNT });
    await count("demoBequest");
    return NextResponse.json({ hash: r.hash });
  } catch (err) { return NextResponse.json({ error: (err as Error).message.slice(0, 200) }, { status: 500 }); }
}
