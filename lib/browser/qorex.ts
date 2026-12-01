"use client";
/**
 * QoreX wallet as the owner's signer. QoreX holds the account's ML-DSA-87 key on the person's device;
 * the page asks it to sign Codicil's readable text with signArbitrary (QoreSign message signing v1),
 * and the contract rebuilds and verifies exactly those bytes. No transaction is signed by the wallet,
 * so there is no fee to the owner. The wallet is detected by capability, never by version.
 */
import { getQorexNative } from "@qorechain/qorex-types";
import { messagePqSignBytes, parseAddress, pqVerify } from "@qorechain/qoresign";
import { pqKeyOf } from "@/lib/chain/pqkey";
import type { Hex } from "viem";
import { CHAIN_ID } from "@/lib/chain/reader";

interface QorexNative {
  capabilities: readonly string[];
  enable(chainId: string): Promise<unknown>;
  getKey(chainId: string): Promise<{ bech32Address: string }>;
  signArbitrary(chainId: string, signer: string, data: string | Uint8Array): Promise<{ signatureType?: string; pq?: { algorithmId: number; signature: string } }>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const qorexNative = (): QorexNative | null => (getQorexNative() as unknown as QorexNative | undefined) ?? null;

/** QoreX injects window.qorex a moment after load. */
export async function waitForQorex(ms = 2000): Promise<QorexNative | null> {
  for (let t = 0; t < ms; t += 100) { const q = qorexNative(); if (q) return q; await sleep(100); }
  return qorexNative();
}

/** Today's QoreX does not list signArbitrary in its capabilities, so the build is probed by asking for one harmless signature. */
export const declaresMessageSigning = (q: QorexNative | null) => !!q && Array.isArray(q.capabilities) && q.capabilities.includes("signArbitrary");

/** Link that opens this page inside the QoreX mobile browser, which injects window.qorex. */
export const openInQorexUrl = (href: string) => `https://link.qore.network/browse?url=${encodeURIComponent(href)}`;

export async function connectQorex(): Promise<{ cosmos: string; evm: string }> {
  const q = await waitForQorex();
  if (!q) throw new Error("QoreX was not found in this browser. On a phone, open this page inside QoreX with the button below.");
  await q.enable(CHAIN_ID);
  const key = await q.getKey(CHAIN_ID);
  const a = parseAddress(key.bech32Address);
  // Probe: one readable sign-in message. It proves this build can sign for sites, and that the wallet's ML-DSA-87 key is the one registered on chain.
  const text = `codicil/v1|connect|signer:${a.bech32}|at:${new Date().toISOString().slice(0, 19)}Z`;
  let sig: Hex;
  try { sig = await qorexSignText(a.bech32, text); }
  catch (e) {
    const m = (e as Error).message ?? "";
    if (/not yet supported|not supported/i.test(m)) throw new Error("This QoreX build cannot sign messages for sites yet. Update QoreX, or use a browser identity.");
    throw e;
  }
  const chainKey = await pqKeyOf(a.bech32);
  if (!chainKey.found || !chainKey.key) throw new Error("Your QoreX account has no post-quantum key registered on chain yet.");
  const ok = pqVerify(chainKey.key, messagePqSignBytes(CHAIN_ID, text), Uint8Array.from(sig.slice(2).match(/../g)!.map((x) => parseInt(x, 16))));
  if (!ok) throw new Error("The signature from QoreX does not match the ML-DSA-87 key registered for this account, so the contract would refuse it.");
  return { cosmos: a.bech32, evm: a.hex };
}

/** ML-DSA-87 signature over the QoreSign v1 bytes of `text`, as calldata hex. The user reads the whole text before approving. */
export async function qorexSignText(cosmos: string, text: string): Promise<Hex> {
  const q = qorexNative();
  if (!q) throw new Error("QoreX is not available in this tab");
  const sig = await q.signArbitrary(CHAIN_ID, cosmos, text);
  if (!sig?.pq?.signature) throw new Error("QoreX returned a signature without the ML-DSA-87 layer. Register your post-quantum key in QoreX first.");
  const bin = atob(sig.pq.signature);
  let hex = "0x";
  for (let i = 0; i < bin.length; i++) hex += bin.charCodeAt(i).toString(16).padStart(2, "0");
  return hex as Hex;
}
