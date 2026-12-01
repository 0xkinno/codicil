"use client";
/**
 * A person's identity in their own browser. The mnemonic is generated here and never leaves the browser.
 * Every ML-DSA-87 signature and every ML-KEM-1024 open happens here. The server only ever sees public keys.
 * Stored in localStorage for this demo; the backup button exports it as a file.
 */
import { generateMnemonic, english } from "viem/accounts";
import { deriveUnifiedAccount, type UnifiedAccount } from "@qorechain/sdk";
import { deriveSealKeys, recipientOf, type SealKeyPair, type SealRecipient } from "@qorechain/qoreseal";
import { balances, ensurePqcKey, kemRegistered, registerKem } from "@/lib/chain/txs";

export type Slot = "owner" | "heir" | "guardian";
export interface StoredIdentity { mnemonic: string; cosmos: string; evm: string; createdAt: string }
const key = (s: Slot) => `codicil.identity.v1.${s}`;

export const shortAddr = (a: string) => `${a.slice(0, 8)}…${a.slice(-4)}`;

export function loadIdentity(slot: Slot): StoredIdentity | null {
  try { const raw = localStorage.getItem(key(slot)); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
export function clearIdentity(slot: Slot) {
  try { localStorage.removeItem(key(slot)); } catch { /* storage unavailable */ }
  window.dispatchEvent(new Event("codicil:identity"));
}

export async function createIdentity(slot: Slot, mnemonic?: string): Promise<StoredIdentity> {
  const m = mnemonic ?? generateMnemonic(english, 256);
  const acc = await deriveUnifiedAccount(m, 0);
  const id: StoredIdentity = { mnemonic: m, cosmos: acc.cosmos, evm: acc.evm, createdAt: new Date().toISOString() };
  try { localStorage.setItem(key(slot), JSON.stringify(id)); } catch { /* storage unavailable: identity lives for this tab only */ }
  window.dispatchEvent(new Event("codicil:identity"));
  return id;
}

export interface Loaded { id: StoredIdentity; acc: UnifiedAccount; seal: SealKeyPair; recipient: SealRecipient }
export async function load(slot: Slot): Promise<Loaded | null> {
  const id = loadIdentity(slot);
  if (!id) return null;
  const acc = await deriveUnifiedAccount(id.mnemonic, 0);
  const seal = deriveSealKeys({ mnemonic: id.mnemonic, passphrase: "codicil/seal/v1" });
  return { id, acc, seal, recipient: recipientOf(seal) };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Fund (test QOR), then register the ML-DSA-87 key (with proof of possession) and the ML-KEM-1024 key. */
export async function enroll(l: Loaded, onStep: (s: string) => void): Promise<void> {
  const have = async () => BigInt((await balances(l.acc.cosmos).catch(() => [])).find((b) => b.denom === "uqor")?.amount ?? "0");
  if ((await have()) < 400_000n) {
    onStep("Asking the faucet for test QOR");
    let r: Response, j: any;
    for (let attempt = 0; ; attempt++) {
      r = await fetch("/api/fund", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address: l.acc.cosmos }) });
      j = await r.json();
      if (r.ok || attempt >= 6 || !/slow down/.test(j.error ?? "")) break;
      await sleep(5000);
    }
    if (!r.ok) throw new Error(j.error ?? "funding failed");
    for (let i = 0; i < 20 && (await have()) < 400_000n; i++) await sleep(1500);
  }
  onStep("Registering your ML-DSA-87 key with proof of possession");
  await ensurePqcKey(l.acc);
  await sleep(2500);
  onStep("Publishing your ML-KEM-1024 key");
  await registerKem(l.acc, l.seal.mlkemPublicKey);
  for (let i = 0; i < 20 && !(await kemRegistered(l.acc.cosmos)); i++) await sleep(1500);
  onStep("Enrolled");
}
