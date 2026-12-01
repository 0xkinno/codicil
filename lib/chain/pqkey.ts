import { keccak256, type Hex } from "viem";
import { parseAddress } from "@qorechain/qoresign";
import { NET } from "./txs";

export interface PqInfo { found: boolean; key?: Uint8Array; keyHash?: Hex; evm?: string; cosmos?: string }

/** The ML-DSA-87 key an account has registered on chain (what `seal` will pin). */
export async function pqKeyOf(address: string): Promise<PqInfo> {
  let a;
  try { a = parseAddress(address.trim()); } catch { return { found: false }; }
  const r = await fetch(`${NET.rest}/qorechain/pqc/v1/account/${a.bech32}`);
  if (!r.ok) return { found: false, evm: a.hex, cosmos: a.bech32 };
  const j: any = await r.json();
  if (!j.found || !j.account?.public_key) return { found: false, evm: a.hex, cosmos: a.bech32 };
  const key = Uint8Array.from(atob(j.account.public_key), (c) => c.charCodeAt(0));
  return { found: key.length === 2592, key, keyHash: keccak256(("0x" + Array.from(key, (b) => b.toString(16).padStart(2, "0")).join("")) as Hex), evm: a.hex, cosmos: a.bech32 };
}
