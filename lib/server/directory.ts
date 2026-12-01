import type { RecipientCard } from "@qorechain/qoreseal";
import { get, set } from "./kv";
import { recipientFromCard } from "@/lib/chain/recipients";

/** Public recipient cards by qor1 address. Cards are verified against the chain on every use, so the store needs no trust. */
export const saveCard = (card: RecipientCard) => set(`card:${card.address}`, JSON.stringify(card));
export async function loadCard(address: string): Promise<RecipientCard | null> {
  const raw = await get(`card:${address}`);
  return raw ? (JSON.parse(raw) as RecipientCard) : null;
}
export async function recipientFor(evmOrCosmos: string) {
  const { addressesFrom20 } = await import("@qorechain/sdk");
  const cosmos = evmOrCosmos.startsWith("0x") ? addressesFrom20(Uint8Array.from(Buffer.from(evmOrCosmos.slice(2), "hex"))).cosmos : evmOrCosmos;
  const card = await loadCard(cosmos);
  return card ? recipientFromCard(card) : null;
}
