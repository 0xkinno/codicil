/**
 * TypeScript mirror of the texts CodicilEstate rebuilds on chain. A signature only verifies when these
 * bytes equal the contract's. tests and the live probe compare them against the contract's own getters.
 * Signed bytes (QoreSign message signing v1): "qorechain-msg-v1|" + chainId + "|" + text.
 */
import { encodeAbiParameters, keccak256, type Hex } from "viem";
import { addressesFrom20 } from "@qorechain/sdk";
import { messagePqSignBytes } from "@qorechain/qoresign";
import { pqSign } from "@qorechain/qoresign";

export const qor1 = (evm: string): string => addressesFrom20(Uint8Array.from(Buffer.from(evm.slice(2), "hex"))).cosmos;
const low = (h: string) => h.toLowerCase();

export interface Ctx { contract: string; }
const head = (c: Ctx, action: string, id: Hex) => `codicil/v1|${action}|estate:${low(id)}|contract:${low(c.contract)}|`;

export interface TermsIn { heir: string; guardians: [string, string, string]; quietSeconds: number; graceSeconds: number; bundle: Hex }

export function termsHash(t: TermsIn, heirKeyHash: Hex, guardianKeyHashes: [Hex, Hex, Hex]): Hex {
  return keccak256(encodeAbiParameters(
    [{ type: "address" }, { type: "bytes32" }, { type: "address[3]" }, { type: "bytes32[3]" }, { type: "bytes32" }],
    [t.heir as Hex, heirKeyHash, t.guardians as [Hex, Hex, Hex], guardianKeyHashes, keccak256(t.bundle)],
  ));
}

export const sealText = (c: Ctx, id: Hex, owner: string, t: TermsIn, th: Hex, nonce: number, expiry: number) =>
  `${head(c, "seal", id)}owner:${qor1(owner)}|heir:${qor1(t.heir)}|quiet:${t.quietSeconds}|grace:${t.graceSeconds}|terms:${low(th)}|nonce:${nonce}|expires:${expiry}`;

export const checkInText = (c: Ctx, id: Hex, epoch: number, owner: string, nonce: number, expiry: number) =>
  `${head(c, "checkin", id)}owner:${qor1(owner)}|epoch:${epoch}|nonce:${nonce}|expires:${expiry}`;

export const revokeText = (c: Ctx, id: Hex, epoch: number, owner: string, nonce: number, expiry: number) =>
  `${head(c, "revoke", id)}owner:${qor1(owner)}|epoch:${epoch}|nonce:${nonce}|expires:${expiry}`;

export const amendText = (c: Ctx, id: Hex, newEpoch: number, owner: string, t: TermsIn, th: Hex, nonce: number, expiry: number) =>
  `${head(c, "amend", id)}owner:${qor1(owner)}|epoch:${newEpoch}|heir:${qor1(t.heir)}|quiet:${t.quietSeconds}|grace:${t.graceSeconds}|terms:${low(th)}|nonce:${nonce}|expires:${expiry}`;

export const holdText = (c: Ctx, id: Hex, guardian: string, i: number, epoch: number, cycle: number, expiry: number) =>
  `${head(c, "hold", id)}guardian:${qor1(guardian)}|index:${i}|epoch:${epoch}|cycle:${cycle}|expires:${expiry}`;

export const shareText = (c: Ctx, id: Hex, guardian: string, i: number, epoch: number, cycle: number, shareHash: Hex, expiry: number) =>
  `${head(c, "share", id)}guardian:${qor1(guardian)}|index:${i}|epoch:${epoch}|cycle:${cycle}|share:${low(shareHash)}|expires:${expiry}`;

export const claimText = (c: Ctx, id: Hex, heir: string, to: string, token: string, epoch: number, expiry: number) =>
  `${head(c, "claim", id)}heir:${qor1(heir)}|to:${qor1(to)}|token:${low(token)}|epoch:${epoch}|expires:${expiry}`;

export const repinText = (c: Ctx, id: Hex, guardian: string, i: number, epoch: number, heir: string, newKeyHash: Hex, expiry: number) =>
  `${head(c, "repin", id)}guardian:${qor1(guardian)}|index:${i}|epoch:${epoch}|heir:${qor1(heir)}|newkey:${low(newKeyHash)}|expires:${expiry}`;

/** ML-DSA-87 signature over the QoreSign v1 bytes of `text`, as `0x` hex for calldata. */
export function signText(chainId: string, secretKey: Uint8Array, text: string): Hex {
  return `0x${Buffer.from(pqSign(secretKey, messagePqSignBytes(chainId, text))).toString("hex")}` as Hex;
}
