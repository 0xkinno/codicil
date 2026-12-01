/** A person in the family loop: their chain account and their sealing keys. Seal keys derive from the same mnemonic. */
import { deriveSealKeys, recipientOf, type SealKeyPair, type SealRecipient } from "@qorechain/qoreseal";
import { msg } from "@qorechain/sdk";
import { fetchKemKey } from "@qorechain/qoreseal/network";
import type { UnifiedAccount } from "@qorechain/sdk";
import { accountFor, broadcast, ensurePqcKey, NET, mnemonicFor } from "./native";

export interface Party { role: string; acc: UnifiedAccount; seal: SealKeyPair; recipient: SealRecipient }

export async function party(role: string): Promise<Party> {
  const acc = await accountFor(role);
  const seal = deriveSealKeys({ mnemonic: mnemonicFor(role), passphrase: "codicil/seal/v1" });
  return { role, acc, seal, recipient: recipientOf(seal) };
}

/** Registers the ML-DSA-87 key and the ML-KEM-1024 key on chain when missing. Returns the tx hashes that were sent. */
export async function ensureRegistered(p: Party): Promise<{ pqc: string | null; kem: string | null }> {
  const pqc = await ensurePqcKey(p.acc);
  let kem: string | null = null;
  const st = await fetchKemKey({ rest: NET.rest, address: p.acc.cosmos }).catch(() => ({ registered: false }) as any);
  if (!st.registered) {
    const m = msg.pqc.registerKemKey({ sender: p.acc.cosmos, algorithmId: 2, publicKey: p.seal.mlkemPublicKey } as any);
    kem = await broadcast(p.acc, "hybrid", [m]);
  }
  return { pqc, kem };
}
