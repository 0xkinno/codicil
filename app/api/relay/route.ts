import { NextResponse } from "next/server";
import { parse } from "@/lib/json";
import { relay, RELAY_ALLOWLIST, type RelayFn } from "@/lib/chain/client";
import { count } from "@/lib/server/counters";
import { setNx } from "@/lib/server/kv";

export const maxDuration = 120;

/** Forwards allowlisted CodicilEstate calls. It simulates first, pays gas, and can neither forge nor read anything. */
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  const body = parse(await req.text()) as { fn: string; args: unknown[] };
  if (!RELAY_ALLOWLIST.includes(body.fn as RelayFn) || body.fn === "deposit") return NextResponse.json({ error: `relay refused: ${body.fn} is not allowlisted` }, { status: 400 });
  if (!(await setNx(`rl:${ip}:${body.fn}`, "1", body.fn === "seal" ? 20 : 2))) return NextResponse.json({ error: "rate limited, try again in a few seconds" }, { status: 429 });
  try {
    const r = await relay(body.fn as RelayFn, body.args);
    await count(`relay.${body.fn}`);
    return NextResponse.json({ hash: r.hash, block: Number(r.receipt.blockNumber), gasUsed: r.receipt.gasUsed.toString() });
  } catch (e) {
    const msg = (e as Error).message ?? String(e);
    const reason = /NotQuietYet|BadPqcSignature|NoPqcKey|KeyNotProven|HeirKeyChanged|StaleEpoch|NonceUsed|Expired|AlreadyHeld|AlreadyPosted|WrongState|BadParams|NothingToClaim/.exec(msg)?.[0];
    await count(`refused.${reason ?? "other"}`);
    const raced = !reason && /reverted/.test(msg);
    return NextResponse.json({ error: reason ? `the contract refused: ${reason}` : raced ? "The estate changed state while this was being sent (for example it was just released), so the contract refused it. Refresh and look at the current state." : msg.slice(0, 300), reason }, { status: 422 });
  }
}
