import { describe, expect, it } from "vitest";
import { generateSealKeys, open, recipientOf, type SealKeyPair } from "@qorechain/qoreseal";
import { combine } from "shamir-secret-sharing";
import {
  contentKey, decodeBundle, encodeBundle, guardianReseal, heirOpen, ownerOpen, PURPOSE, sealEstate,
  type EstateContext, type SealedBundle,
} from "../../lib/crypto/estate";

const ctx: EstateContext = { chainId: "qorechain-diana", estateId: "0x" + "ab".repeat(32), epoch: 1 };
const LETTER = "Marco, the seed is in the grey tin under the stairs. Forgive me for the quiet. Dana";

async function setup() {
  const owner = generateSealKeys(), heir = generateSealKeys();
  const g = [generateSealKeys(), generateSealKeys(), generateSealKeys()] as [SealKeyPair, SealKeyPair, SealKeyPair];
  const bundle = await sealEstate({
    ...ctx, letter: LETTER, heir: recipientOf(heir), owner: recipientOf(owner),
    guardians: [recipientOf(g[0]), recipientOf(g[1]), recipientOf(g[2])],
  });
  return { owner, heir, g, bundle };
}

const release = (s: Awaited<ReturnType<typeof setup>>, i: 0 | 1 | 2, c = ctx) => ({
  index: i,
  envelope: guardianReseal({ ctx: c, index: i, guardianEnvelope: s.bundle.guardianEnvelopes[i], guardianKeys: s.g[i], heir: recipientOf(s.heir) }),
});

describe("estate crypto", () => {
  it("round trip: heir opens with K_heir and two released shares", async () => {
    const s = await setup();
    const text = await heirOpen({ ctx, bundle: s.bundle, heirKeys: s.heir, released: [release(s, 0), release(s, 2)] });
    expect(text).toBe(LETTER);
  });

  it("any two of three guardians are enough, in any order", async () => {
    const s = await setup();
    for (const pair of [[0, 1], [1, 0], [0, 2], [2, 1], [1, 2]] as [0 | 1 | 2, 0 | 1 | 2][]) {
      expect(await heirOpen({ ctx, bundle: s.bundle, heirKeys: s.heir, released: [release(s, pair[0]), release(s, pair[1])] })).toBe(LETTER);
    }
  });

  it("owner can always read their own letter", async () => {
    const s = await setup();
    expect(ownerOpen({ ctx, bundle: s.bundle, ownerKeys: s.owner })).toBe(LETTER);
  });

  it("one released share is not enough", async () => {
    const s = await setup();
    await expect(heirOpen({ ctx, bundle: s.bundle, heirKeys: s.heir, released: [release(s, 0)] })).rejects.toThrow(/two released shares/);
  });

  it("A1: the heir alone cannot open the letter (K_heir without K_release)", async () => {
    const s = await setup();
    const kHeir = open({ chainId: ctx.chainId, purpose: PURPOSE.heir, envelope: s.bundle.heirEnvelope, keys: s.heir, aad: new TextEncoder().encode(`${ctx.estateId}|${ctx.epoch}`) });
    // every guess of K_release fails the AEAD tag
    for (let n = 0; n < 20; n++) {
      const ck = contentKey(kHeir, crypto.getRandomValues(new Uint8Array(32)), ctx);
      expect(() => tryDecrypt(ck, s.bundle.letterCt, ctx)).toThrow();
    }
  });

  it("A2: all three guardians together rebuild K_release but cannot open without K_heir", async () => {
    const s = await setup();
    const aad = (i: number) => new TextEncoder().encode(`${ctx.estateId}|${ctx.epoch}|${i}`);
    const shares = [0, 1, 2].map((i) => open({ chainId: ctx.chainId, purpose: PURPOSE.share, envelope: s.bundle.guardianEnvelopes[i], keys: s.g[i], aad: aad(i) }));
    const kRelease = await combine(shares);
    expect(kRelease.length).toBe(32);
    for (let n = 0; n < 20; n++) {
      const ck = contentKey(crypto.getRandomValues(new Uint8Array(32)), kRelease, ctx);
      expect(() => tryDecrypt(ck, s.bundle.letterCt, ctx)).toThrow();
    }
    // a guardian cannot open another guardian's envelope or the heir's
    expect(() => open({ chainId: ctx.chainId, purpose: PURPOSE.share, envelope: s.bundle.guardianEnvelopes[1], keys: s.g[0], aad: aad(1) })).toThrow();
    expect(() => open({ chainId: ctx.chainId, purpose: PURPOSE.heir, envelope: s.bundle.heirEnvelope, keys: s.g[0], aad: new TextEncoder().encode(`${ctx.estateId}|${ctx.epoch}`) })).toThrow();
  });

  it("A13: Q-Day replay. A broken X25519 half with every public envelope opens nothing", async () => {
    const s = await setup();
    // The attacker is handed the heir's real X25519 secret key, and every envelope on the public record.
    // The ML-KEM-1024 secret is not available to them, so they hold a random one.
    const attacker = generateSealKeys();
    const partial: SealKeyPair = { ...attacker, x25519SecretKey: s.heir.x25519SecretKey, x25519PublicKey: s.heir.x25519PublicKey };
    const aad = new TextEncoder().encode(`${ctx.estateId}|${ctx.epoch}`);
    const envelopes: [string, Uint8Array][] = [
      [PURPOSE.heir, s.bundle.heirEnvelope], [PURPOSE.owner, s.bundle.ownerEnvelope],
      ...s.bundle.guardianEnvelopes.map((e, i) => [PURPOSE.share, e] as [string, Uint8Array]),
    ];
    let opened = 0;
    for (const [purpose, envelope] of envelopes) {
      for (const a of [aad, new TextEncoder().encode(`${ctx.estateId}|${ctx.epoch}|0`), new TextEncoder().encode(`${ctx.estateId}|${ctx.epoch}|1`), new TextEncoder().encode(`${ctx.estateId}|${ctx.epoch}|2`)]) {
        try { open({ chainId: ctx.chainId, purpose, envelope, keys: partial, aad: a }); opened++; } catch { /* expected */ }
      }
    }
    expect(opened).toBe(0);
  });

  it("an old-epoch share cannot rebuild a new-epoch key", async () => {
    const s = await setup();
    const stale = { ...ctx, epoch: 0 };
    expect(() => release(s, 0, stale)).toThrow();
  });

  it("wrong chain id or wrong purpose fails to open", async () => {
    const s = await setup();
    const aad = new TextEncoder().encode(`${ctx.estateId}|${ctx.epoch}`);
    expect(() => open({ chainId: "qorechain-other", purpose: PURPOSE.heir, envelope: s.bundle.heirEnvelope, keys: s.heir, aad })).toThrow();
    expect(() => open({ chainId: ctx.chainId, purpose: PURPOSE.owner, envelope: s.bundle.heirEnvelope, keys: s.heir, aad })).toThrow();
  });

  it("a tampered letter ciphertext is rejected", async () => {
    const s = await setup();
    const bad: SealedBundle = { ...s.bundle, letterCt: s.bundle.letterCt.map((b, i) => (i === 20 ? b ^ 1 : b)) };
    await expect(heirOpen({ ctx, bundle: bad, heirKeys: s.heir, released: [release(s, 0), release(s, 1)] })).rejects.toThrow();
  });

  it("the letter cap is enforced", async () => {
    const k = generateSealKeys();
    const r = recipientOf(k);
    await expect(sealEstate({ ...ctx, letter: "x".repeat(4097), heir: r, owner: r, guardians: [r, r, r] })).rejects.toThrow(/limit is 4096/);
    await expect(sealEstate({ ...ctx, letter: "", heir: r, owner: r, guardians: [r, r, r] })).rejects.toThrow(/empty/);
  });

  it("a 4 KB letter fits the on-chain bundle cap with room to spare", async () => {
    const k = generateSealKeys();
    const r = recipientOf(k);
    const b = await sealEstate({ ...ctx, letter: "x".repeat(4096), heir: r, owner: r, guardians: [r, r, r] });
    const bytes = encodeBundle(b);
    expect(bytes.length).toBeLessThan(32768);
    console.log("max sealed bundle bytes:", bytes.length);
  });

  it("bundle wire format round-trips and rejects damage", async () => {
    const s = await setup();
    const bytes = encodeBundle(s.bundle);
    const back = decodeBundle(bytes);
    expect(back.letterCt).toEqual(s.bundle.letterCt);
    expect(back.guardianEnvelopes[2]).toEqual(s.bundle.guardianEnvelopes[2]);
    expect(() => decodeBundle(bytes.slice(0, bytes.length - 5))).toThrow(/truncated/);
    expect(() => decodeBundle(new Uint8Array([9, ...bytes.slice(1)]))).toThrow(/version/);
    expect(() => decodeBundle(new Uint8Array([...bytes, 0]))).toThrow(/trailing/);
  });

  it("nothing about the plaintext appears in the bundle", async () => {
    const s = await setup();
    const hay = Buffer.from(encodeBundle(s.bundle)).toString("latin1");
    expect(hay.includes("grey tin")).toBe(false);
    expect(hay.includes("Marco")).toBe(false);
  });
});

import { gcm } from "@noble/ciphers/aes.js";
function tryDecrypt(ck: Uint8Array, blob: Uint8Array, c: EstateContext) {
  return gcm(ck, blob.slice(0, 12), new TextEncoder().encode(`${c.estateId}|${c.epoch}`)).decrypt(blob.slice(12));
}
