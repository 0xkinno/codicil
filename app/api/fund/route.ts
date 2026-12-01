import { NextResponse } from "next/server";
import { accountFor, bankSend, balances } from "@/lib/chain/native";
import { setNx, incr } from "@/lib/server/kv";
import { count } from "@/lib/server/counters";

export const maxDuration = 60;
const AMOUNT = 1_000_000n; // 1 test QOR
const DAILY_CAP = 150;

export async function POST(req: Request) {
  const { address } = (await req.json()) as { address: string };
  if (!/^qor1[02-9ac-hj-np-z]{38}$/.test(address ?? "")) return NextResponse.json({ error: "not a qor1 address" }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  const day = new Date().toISOString().slice(0, 10);
  if (!(await setNx(`fund:addr:${address}`, "1", 86400))) return NextResponse.json({ error: "this address was already funded today" }, { status: 429 });
  if (!(await setNx(`fund:ip:${ip}`, "1", 20))) return NextResponse.json({ error: "slow down" }, { status: 429 });
  if ((await incr(`fund:day:${day}`)) > DAILY_CAP) return NextResponse.json({ error: "the test faucet is empty for today" }, { status: 429 });
  try {
    const treasury = await accountFor("TREASURY");
    const have = BigInt((await balances(treasury.cosmos)).find((b) => b.denom === "uqor")?.amount ?? "0");
    if (have < 3_000_000n) return NextResponse.json({ error: "treasury is low; ask the author to refill" }, { status: 503 });
    const hash = await bankSend(treasury, address, AMOUNT);
    await count("fund");
    return NextResponse.json({ hash, amountUqor: AMOUNT.toString() });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message.slice(0, 200) }, { status: 500 });
  }
}
