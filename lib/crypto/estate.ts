/**
 * Client-side cryptography for one estate. Runs only in a person's own browser or in tests.
 *
 *   CK       = HKDF-SHA3-256(K_heir || K_release, info = "codicil/v1|" + estateId + "|" + epoch)
 *   letterCT = AES-256-GCM(CK, letter, aad = estateId|epoch)
 *   K_heir   32 random bytes, sealed to the heir          (purpose codicil/heir)
 *   K_release 32 random bytes, split 2-of-3 (Shamir), each share sealed to one guardian (codicil/share)
 *   owner copy of both secrets, sealed to the owner         (codicil/owner)
 *
 * At release a guardian opens their share and re-seals it to the heir (codicil/release).
 * The heir opens K_heir and any two released shares, rebuilds K_release, derives CK, reads the letter.
 */
import { open, seal, type SealKeyPair, type SealRecipient } from "@qorechain/qoreseal";
import { gcm } from "@noble/ciphers/aes.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha3_256 } from "@noble/hashes/sha3.js";
import { randomBytes } from "@noble/hashes/utils.js";
import { combine, split } from "shamir-secret-sharing";

export const MAX_LETTER_BYTES = 4096;
export const PURPOSE = {
  heir: "codicil/heir",
  share: "codicil/share",
  owner: "codicil/owner",
  release: "codicil/release",
} as const;

const enc = new TextEncoder();
const dec = new TextDecoder();

export interface EstateContext {
  chainId: string;
  /** 0x-prefixed 32-byte estate id, lowercase hex */
  estateId: string;
  epoch: number;
}

export interface SealInputs extends EstateContext {
  letter: string;
  heir: SealRecipient;
  guardians: [SealRecipient, SealRecipient, SealRecipient];
  owner: SealRecipient;
}

/** What goes on chain. Every field is ciphertext. */
export interface SealedBundle {
  letterCt: Uint8Array;
  heirEnvelope: Uint8Array;
  guardianEnvelopes: [Uint8Array, Uint8Array, Uint8Array];
  ownerEnvelope: Uint8Array;
}

const info = (c: EstateContext) => enc.encode(`codicil/v1|${c.estateId}|${c.epoch}`);
const aadBase = (c: EstateContext) => `${c.estateId}|${c.epoch}`;
const aadFor = (c: EstateContext, extra?: string | number) => enc.encode(extra === undefined ? aadBase(c) : `${aadBase(c)}|${extra}`);

export function contentKey(kHeir: Uint8Array, kRelease: Uint8Array, c: EstateContext): Uint8Array {
  const ikm = new Uint8Array(kHeir.length + kRelease.length);
  ikm.set(kHeir, 0);
  ikm.set(kRelease, kHeir.length);
  return hkdf(sha3_256, ikm, undefined, info(c), 32);
}

function aesSeal(ck: Uint8Array, plaintext: Uint8Array, aad: Uint8Array): Uint8Array {
  const nonce = randomBytes(12);
  const ct = gcm(ck, nonce, aad).encrypt(plaintext);
  const out = new Uint8Array(12 + ct.length);
  out.set(nonce, 0);
  out.set(ct, 12);
  return out;
}

function aesOpen(ck: Uint8Array, blob: Uint8Array, aad: Uint8Array): Uint8Array {
  if (blob.length < 12 + 16) throw new Error("letter ciphertext too short");
  return gcm(ck, blob.slice(0, 12), aad).decrypt(blob.slice(12));
}

export async function sealEstate(i: SealInputs): Promise<SealedBundle> {
  const letterBytes = enc.encode(i.letter);
  if (letterBytes.length === 0) throw new Error("the letter is empty");
  if (letterBytes.length > MAX_LETTER_BYTES) throw new Error(`the letter is ${letterBytes.length} bytes; the limit is ${MAX_LETTER_BYTES}`);

  const kHeir = randomBytes(32);
  const kRelease = randomBytes(32);
  const ck = contentKey(kHeir, kRelease, i);
  const letterCt = aesSeal(ck, letterBytes, aadFor(i));

  const shares = await split(kRelease, 3, 2);
  const sealTo = (purpose: string, to: SealRecipient, plaintext: Uint8Array, extra?: string | number) =>
    seal({ chainId: i.chainId, purpose, recipients: [to], plaintext, aad: aadFor(i, extra) });

  const bundle: SealedBundle = {
    letterCt,
    heirEnvelope: sealTo(PURPOSE.heir, i.heir, kHeir),
    guardianEnvelopes: [
      sealTo(PURPOSE.share, i.guardians[0], shares[0], 0),
      sealTo(PURPOSE.share, i.guardians[1], shares[1], 1),
      sealTo(PURPOSE.share, i.guardians[2], shares[2], 2),
    ],
    ownerEnvelope: sealTo(PURPOSE.owner, i.owner, concat(kHeir, kRelease)),
  };
  kHeir.fill(0);
  kRelease.fill(0);
  ck.fill(0);
  return bundle;
}

/** A guardian opens their share and re-seals it to the heir. Nothing leaves the guardian's browser unsealed. */
export function guardianReseal(args: {
  ctx: EstateContext;
  index: 0 | 1 | 2;
  guardianEnvelope: Uint8Array;
  guardianKeys: SealKeyPair;
  heir: SealRecipient;
}): Uint8Array {
  const share = open({
    chainId: args.ctx.chainId,
    purpose: PURPOSE.share,
    envelope: args.guardianEnvelope,
    keys: args.guardianKeys,
    aad: aadFor(args.ctx, args.index),
  });
  try {
    return seal({
      chainId: args.ctx.chainId,
      purpose: PURPOSE.release,
      recipients: [args.heir],
      plaintext: share,
      aad: aadFor(args.ctx, args.index),
    });
  } finally {
    share.fill(0);
  }
}

/** The heir reads the letter from K_heir and any two released shares. */
export async function heirOpen(args: {
  ctx: EstateContext;
  bundle: Pick<SealedBundle, "letterCt" | "heirEnvelope">;
  heirKeys: SealKeyPair;
  released: { index: 0 | 1 | 2; envelope: Uint8Array }[];
}): Promise<string> {
  if (args.released.length < 2) throw new Error("two released shares are needed");
  const kHeir = open({
    chainId: args.ctx.chainId,
    purpose: PURPOSE.heir,
    envelope: args.bundle.heirEnvelope,
    keys: args.heirKeys,
    aad: aadFor(args.ctx),
  });
  const shares = args.released.slice(0, 2).map((r) =>
    open({
      chainId: args.ctx.chainId,
      purpose: PURPOSE.release,
      envelope: r.envelope,
      keys: args.heirKeys,
      aad: aadFor(args.ctx, r.index),
    }),
  );
  const kRelease = await combine(shares);
  const ck = contentKey(kHeir, kRelease, args.ctx);
  return dec.decode(aesOpen(ck, args.bundle.letterCt, aadFor(args.ctx)));
}

/** The owner can always read their own letter. */
export function ownerOpen(args: { ctx: EstateContext; bundle: Pick<SealedBundle, "letterCt" | "ownerEnvelope">; ownerKeys: SealKeyPair }): string {
  const both = open({
    chainId: args.ctx.chainId,
    purpose: PURPOSE.owner,
    envelope: args.bundle.ownerEnvelope,
    keys: args.ownerKeys,
    aad: aadFor(args.ctx),
  });
  const ck = contentKey(both.slice(0, 32), both.slice(32, 64), args.ctx);
  return dec.decode(aesOpen(ck, args.bundle.letterCt, aadFor(args.ctx)));
}

// ---- wire format: version byte, then 6 length-prefixed parts (u32 big endian)
const VERSION = 1;

export function encodeBundle(b: SealedBundle): Uint8Array {
  const parts = [b.letterCt, b.heirEnvelope, ...b.guardianEnvelopes, b.ownerEnvelope];
  const total = 1 + parts.reduce((n, p) => n + 4 + p.length, 0);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  out[0] = VERSION;
  let o = 1;
  for (const p of parts) {
    view.setUint32(o, p.length);
    out.set(p, o + 4);
    o += 4 + p.length;
  }
  return out;
}

export function decodeBundle(bytes: Uint8Array): SealedBundle {
  if (bytes[0] !== VERSION) throw new Error(`unsupported bundle version ${bytes[0]}`);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts: Uint8Array[] = [];
  let o = 1;
  for (let n = 0; n < 6; n++) {
    if (o + 4 > bytes.length) throw new Error("bundle truncated");
    const len = view.getUint32(o);
    if (o + 4 + len > bytes.length) throw new Error("bundle truncated");
    parts.push(bytes.slice(o + 4, o + 4 + len));
    o += 4 + len;
  }
  if (o !== bytes.length) throw new Error("bundle has trailing bytes");
  return {
    letterCt: parts[0],
    heirEnvelope: parts[1],
    guardianEnvelopes: [parts[2], parts[3], parts[4]],
    ownerEnvelope: parts[5],
  };
}

function concat(a: Uint8Array, b: Uint8Array): Uint8Array {
  const o = new Uint8Array(a.length + b.length);
  o.set(a, 0);
  o.set(b, a.length);
  return o;
}
