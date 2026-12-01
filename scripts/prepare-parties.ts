import { balances, bankSend, accountFor } from "../lib/chain/native";
import { ensureRegistered, party } from "../lib/chain/parties";
import { writeFileSync } from "node:fs";

const ROLES = (process.argv[2] ? process.argv[2].split(",") : ["RECORDED_OWNER", "RECORDED_HEIR", "RECORDED_G1", "RECORDED_G2", "RECORDED_G3", "DEMO_GUARDIAN", "KEEPER_OWNER"]);
async function main() {
  const treasury = await accountFor("TREASURY");
  const log: Record<string, unknown> = {};
  for (const role of ROLES) {
    const p = await party(role);
    const have = BigInt((await balances(p.acc.cosmos)).find((b) => b.denom === "uqor")?.amount ?? "0");
    if (have < 600_000n) { log[`${role}.fund`] = await bankSend(treasury, p.acc.cosmos, 1_000_000n); await new Promise((r) => setTimeout(r, 3000)); }
    log[role] = await ensureRegistered(p);
    console.log(role, JSON.stringify(log[role]));
  }
  if (!process.argv[2]) writeFileSync("docs/proof/prepare-parties.json", JSON.stringify(log, null, 2) + "\n");
}
main().catch((e) => { console.error(e); process.exit(1); });
