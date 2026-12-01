/** Recipient cards: how a sender learns an account's X25519 key, checked against the keys the account has on chain. */
import { signRecipientCard, type RecipientCard, type SealKeyPair, type SealRecipient } from "@qorechain/qoreseal";
import { resolveRecipient } from "@qorechain/qoreseal/network";
import { classicalKeyFromPrivate } from "@qorechain/qoresign";
import type { UnifiedAccount } from "@qorechain/sdk";
import { NET } from "./txs";

export function makeCard(acc: UnifiedAccount, seal: SealKeyPair): RecipientCard {
  const classicalKey = classicalKeyFromPrivate(Uint8Array.from(Buffer.from(acc.privateKey.slice(2), "hex")), "eth_secp256k1");
  return signRecipientCard({ chainId: NET.chainId, address: acc.cosmos, keys: seal, classicalKey, pqKey: acc.pqc });
}

/** Verifies the card against the account's ML-DSA-87 and ML-KEM-1024 keys on chain and returns the hybrid recipient. */
export function recipientFromCard(card: RecipientCard): Promise<SealRecipient> {
  return resolveRecipient({ rest: NET.rest, chainId: NET.chainId, address: card.address, card });
}
