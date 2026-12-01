import { NextResponse } from "next/server";
import type { Hex } from "viem";
import type { RecipientCard } from "@qorechain/qoreseal";
import { recipientFromCard } from "@/lib/chain/recipients";
import { releaseDemoShares } from "@/lib/server/release";
import { setNx } from "@/lib/server/kv";

export const maxDuration = 120;
/** Called by an open estate page: lets the demo guardians release once the estate is releasable. The heir card is verified against the chain. */
export async function POST(req: Request) {
  const { id, card } = (await req.json()) as { id: Hex; card: RecipientCard };
  if (!(await setNx(`release:${id}`, "1", 20))) return NextResponse.json({ skipped: true });
  try {
    const heir = await recipientFromCard(card);
    return NextResponse.json({ log: await releaseDemoShares(id, heir) });
  } catch (e) { return NextResponse.json({ error: (e as Error).message.slice(0, 200) }, { status: 400 }); }
}
