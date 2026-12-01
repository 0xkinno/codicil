// Registers each account's ML-DSA-87 key and distributes testnet QOR from the treasury. Idempotent.
import { accountFor, balances, bankSend, ensurePqcKey } from "../lib/chain/native";

const PLAN: Record<string, bigint> = { DEPLOYER: 25_000_000n, RELAYER: 45_000_000n };
async function main() {
  const treasury = await accountFor("TREASURY");
  console.log("treasury", treasury.cosmos, (await balances(treasury.cosmos)).find((b) => b.denom === "uqor")?.amount);
  console.log("treasury key:", (await ensurePqcKey(treasury)) ?? "already registered");
  for (const [role, amt] of Object.entries(PLAN)) {
    const a = await accountFor(role);
    const have = BigInt((await balances(a.cosmos)).find((b) => b.denom === "uqor")?.amount ?? "0");
    if (have < amt / 2n) console.log(role, "funded:", await bankSend(treasury, a.cosmos, amt));
    else console.log(role, "already funded", have);
  }
  for (const role of Object.keys(PLAN)) {
    const a = await accountFor(role);
    console.log(role, "key:", (await ensurePqcKey(a)) ?? "already registered");
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
