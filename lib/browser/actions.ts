"use client";
import { keccak256, toHex, type Hex } from "viem";
import { recipientOf, type RecipientCard, type SealRecipient } from "@qorechain/qoreseal";
import { sealEstate, encodeBundle } from "@/lib/crypto/estate";
import { stringify } from "@/lib/json";
import { makeCard, recipientFromCard } from "@/lib/chain/recipients";
import { pqKeyOf } from "@/lib/chain/pqkey";
import { sealText, termsHash, checkInText, type TermsIn } from "@/lib/chain/texts";
import { CHAIN_ID, CONTRACT, estateIdOf, getEstate } from "@/lib/chain/reader";
import type { Loaded } from "./identity";

export interface RelayResult { hash: string; block: number; gasUsed: string }

export async function relayCall(fn: string, args: unknown[]): Promise<RelayResult> {
  const r = await fetch("/api/relay", { method: "POST", headers: { "content-type": "application/json" }, body: stringify({ fn, args }) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? "relay failed");
  return j;
}

export async function publishCard(l: Loaded): Promise<void> {
  const card = makeCard(l.acc, l.seal);
  try { localStorage.setItem(`codicil.card.${l.acc.cosmos}`, JSON.stringify(card)); } catch { /* storage unavailable */ }
  let last = "could not publish card";
  for (let i = 0; i < 10; i++) {
    const r = await fetch("/api/directory", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ card }) });
    if (r.ok) return;
    last = (await r.json()).error ?? last;
    await new Promise((x) => setTimeout(x, 2500)); // keys take a few seconds to become visible on chain
  }
  throw new Error(last);
}

export function localCard(address: string): RecipientCard | null {
  try { const raw = localStorage.getItem(`codicil.card.${address}`); return raw ? JSON.parse(raw) : null; } catch { return null; }
}

export async function recipientByAddress(address: string): Promise<SealRecipient> {
  const mine = localCard(address);
  if (mine) return recipientFromCard(mine);
  const r = await fetch(`/api/directory?address=${encodeURIComponent(address)}`);
  if (!r.ok) throw new Error(`${address} has not published a recipient card yet. Ask them to open Codicil once and press "Publish my card".`);
  return recipientFromCard(((await r.json()) as { card: RecipientCard }).card);
}

export interface DemoGuardian { role: string; label: string; cosmos: string; evm: string; mlkem: string; x25519: string }
export async function demoGuardians(): Promise<DemoGuardian[]> {
  return (await (await fetch("/api/demo")).json()).guardians;
}
const unhex = (h: string) => Uint8Array.from(h.match(/../g)!.map((b) => parseInt(b, 16)));
export const demoRecipient = (g: DemoGuardian): SealRecipient => ({ mlkemPublicKey: unhex(g.mlkem), x25519PublicKey: unhex(g.x25519) });

export interface SealPlan {
  letter: string;
  heirAddress: string;
  guardianAddresses: [string, string, string];
  quietSeconds: number;
  graceSeconds: number;
}

export interface Sealed { id: Hex; salt: Hex; tx: string }

export async function sealNewEstate(l: Loaded, plan: SealPlan, demo: DemoGuardian[], onStep: (s: string) => void): Promise<Sealed> {
  onStep("Checking everyone has a proven ML-DSA-87 key");
  const heir = await pqKeyOf(plan.heirAddress);
  if (!heir.found) throw new Error("the heir has no post-quantum key yet, so they cannot be named (the contract would refuse: NoPqcKey)");
  const gk = await Promise.all(plan.guardianAddresses.map((a) => pqKeyOf(a)));
  gk.forEach((g, i) => { if (!g.found) throw new Error(`guardian ${i + 1} has no post-quantum key yet`); });

  onStep("Resolving sealing keys");
  const byAddr = new Map(demo.map((g) => [g.cosmos, demoRecipient(g)]));
  const heirR = await recipientByAddress(heir.cosmos!);
  const gR = await Promise.all(gk.map((g) => (byAddr.get(g.cosmos!) ? Promise.resolve(byAddr.get(g.cosmos!)!) : recipientByAddress(g.cosmos!))));

  const salt = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const id = await estateIdOf(l.acc.evm, salt);
  onStep("Sealing the letter in your browser (ML-KEM-1024 + X25519, AES-256-GCM)");
  const bundle = await sealEstate({
    chainId: CHAIN_ID, estateId: id, epoch: 1, letter: plan.letter, heir: heirR, owner: recipientOf(l.seal),
    guardians: gR as [SealRecipient, SealRecipient, SealRecipient],
  });
  const bytes = toHex(encodeBundle(bundle));
  const t: TermsIn = { heir: heir.evm!, guardians: gk.map((g) => g.evm!) as [string, string, string], quietSeconds: plan.quietSeconds, graceSeconds: plan.graceSeconds, bundle: bytes };
  const th = termsHash(t, heir.keyHash!, gk.map((g) => g.keyHash!) as [Hex, Hex, Hex]);
  const nonce = 1, expiry = Math.floor(Date.now() / 1000) + 3600;
  onStep(l.mode === "qorex" ? "Approve the terms in QoreX (you will see every line)" : "Signing the terms with your ML-DSA-87 key");
  const sig = await l.signText(sealText({ contract: CONTRACT }, id, l.acc.evm, t, th, nonce, expiry));
  onStep("Sending to QoreChain (the relayer pays gas and cannot change anything)");
  const r = await relayCall("seal", [salt, l.acc.evm, { heir: t.heir, guardians: t.guardians, quietSeconds: BigInt(t.quietSeconds), graceSeconds: BigInt(t.graceSeconds), bundle: t.bundle }, BigInt(nonce), BigInt(expiry), sig]);
  rememberEstate(id, salt);
  return { id, salt, tx: r.hash };
}

export async function checkIn(l: Loaded, id: Hex): Promise<RelayResult> {
  const e = await getEstate(id);
  const nonce = Number(e.ownerNonce) + 1, expiry = Math.floor(Date.now() / 1000) + 3600;
  const sig = await l.signText(checkInText({ contract: CONTRACT }, id, e.epoch, l.acc.evm, nonce, expiry));
  return relayCall("checkIn", [id, BigInt(nonce), BigInt(expiry), sig]);
}

export function rememberEstate(id: string, salt?: string) {
  try {
    const list: { id: string; salt?: string; at: string }[] = JSON.parse(localStorage.getItem("codicil.estates") ?? "[]");
    if (!list.some((x) => x.id === id)) list.unshift({ id, salt, at: new Date().toISOString() });
    localStorage.setItem("codicil.estates", JSON.stringify(list.slice(0, 20)));
  } catch { /* storage unavailable */ }
}
export function myEstates(): { id: string; at: string }[] {
  try { return JSON.parse(localStorage.getItem("codicil.estates") ?? "[]"); } catch { return []; }
}
export { keccak256 };
