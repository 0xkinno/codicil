import { NextResponse } from "next/server";
import type { RecipientCard } from "@qorechain/qoreseal";
import { loadCard, saveCard } from "@/lib/server/directory";
import { recipientFromCard } from "@/lib/chain/recipients";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const address = new URL(req.url).searchParams.get("address") ?? "";
  const card = await loadCard(address);
  return card ? NextResponse.json({ card }) : NextResponse.json({ error: "no card for this address" }, { status: 404 });
}
export async function POST(req: Request) {
  const { card } = (await req.json()) as { card: RecipientCard };
  try { await recipientFromCard(card); } catch (e) { return NextResponse.json({ error: `card does not verify against the chain: ${(e as Error).message}` }, { status: 400 }); }
  await saveCard(card);
  return NextResponse.json({ ok: true });
}
