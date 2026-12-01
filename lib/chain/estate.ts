/** Building and reading estates. Used by the recorded run, the attack lab, the watcher and the API routes. */
import { keccak256, toHex, type Hex } from "viem";
import { deployment, read, relay } from "./client";
import { checkInText, sealText, signText, termsHash, type TermsIn } from "./texts";
import type { Party } from "./parties";
import { NET } from "./native";

export const ctx = () => ({ contract: deployment().contract });
export const hex = (u: Uint8Array): Hex => toHex(u);
export const keyHash = (p: Party): Hex => keccak256(hex(p.acc.pqc.publicKey));
export const nowSec = () => Math.floor(Date.now() / 1000);
export const sign = (p: Party, text: string) => signText(NET.chainId, p.acc.pqc.secretKey, text);

export interface Rec { hash: Hex; step: string }

export async function estateId(owner: string, salt: Hex): Promise<Hex> {
  return read<Hex>("estateIdOf", [owner, salt]);
}

export function termsFor(args: { heir: Party; guardians: [Party, Party, Party]; quiet: number; grace: number; bundle: Hex }): { t: TermsIn; th: Hex } {
  const t: TermsIn = { heir: args.heir.acc.evm, guardians: args.guardians.map((g) => g.acc.evm) as [string, string, string], quietSeconds: args.quiet, graceSeconds: args.grace, bundle: args.bundle };
  return { t, th: termsHash(t, keyHash(args.heir), args.guardians.map(keyHash) as [Hex, Hex, Hex]) };
}

export async function sealEstateTx(args: { owner: Party; salt: Hex; heir: Party; guardians: [Party, Party, Party]; quiet: number; grace: number; bundle: Hex; nonce?: number }) {
  const id = await estateId(args.owner.acc.evm, args.salt);
  const { t, th } = termsFor(args);
  const nonce = args.nonce ?? 1, expiry = nowSec() + 3600;
  const sig = sign(args.owner, sealText(ctx(), id, args.owner.acc.evm, t, th, nonce, expiry));
  const r = await relay("seal", [args.salt, args.owner.acc.evm, { heir: t.heir, guardians: t.guardians, quietSeconds: BigInt(t.quietSeconds), graceSeconds: BigInt(t.graceSeconds), bundle: t.bundle }, BigInt(nonce), BigInt(expiry), sig]);
  return { id, hash: r.hash, block: r.receipt.blockNumber, gasUsed: r.receipt.gasUsed };
}

export { getEstate, stateOf, opensAt, type EstateView } from "./reader";
import { getEstate } from "./reader";

export async function checkInTx(owner: Party, id: Hex) {
  const e = await getEstate(id);
  const nonce = Number(e.ownerNonce) + 1, expiry = nowSec() + 3600;
  const sig = sign(owner, checkInText(ctx(), id, e.epoch, owner.acc.evm, nonce, expiry));
  return relay("checkIn", [id, BigInt(nonce), BigInt(expiry), sig]);
}

export { fetchBundle, explorerTx } from "./reader";
