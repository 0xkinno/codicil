/** Node-only: reads role mnemonics from env or .keys/. Everything else lives in txs.ts so the browser can use it. */
import { deriveUnifiedAccount, type UnifiedAccount } from "@qorechain/sdk";
import { readFileSync } from "node:fs";
export * from "./txs";

export function mnemonicFor(role: string): string {
  const env = process.env[`${role}_MNEMONIC`];
  if (env) return env.trim();
  return JSON.parse(readFileSync(".keys/mnemonics.json", "utf8"))[role];
}
export const accountFor = (role: string): Promise<UnifiedAccount> => deriveUnifiedAccount(mnemonicFor(role), 0);

