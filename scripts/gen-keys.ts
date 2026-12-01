// Generates the testnet-only accounts Codicil needs and stores their mnemonics in .keys/ (gitignored).
// Prints addresses only. Never prints a mnemonic. Re-running keeps existing keys.
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { generateMnemonic, english } from "viem/accounts";
import { deriveUnifiedAccount } from "@qorechain/sdk";

const ROLES = ["TREASURY", "RELAYER", "DEPLOYER", "DEMO_GUARDIAN", "DEMO_GUARDIAN_2", "DEMO_GUARDIAN_3", "KEEPER_OWNER", "RECORDED_OWNER", "RECORDED_HEIR", "RECORDED_G1", "RECORDED_G2", "RECORDED_G3"] as const;
const file = ".keys/mnemonics.json";
mkdirSync(".keys", { recursive: true });
const store: Record<string, string> = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
for (const r of ROLES) if (!store[r]) store[r] = generateMnemonic(english, 256);
writeFileSync(file, JSON.stringify(store, null, 2));
chmodSync(file, 0o600);

const out: Record<string, { evm: string; cosmos: string }> = {};
for (const r of ROLES) {
  const a = await deriveUnifiedAccount(store[r], 0);
  out[r] = { evm: a.evm, cosmos: a.cosmos };
  console.log(`${r.padEnd(15)} ${a.cosmos}  ${a.evm}`);
}
mkdirSync("docs/proof", { recursive: true });
writeFileSync("docs/proof/accounts.json", JSON.stringify(out, null, 2) + "\n");
