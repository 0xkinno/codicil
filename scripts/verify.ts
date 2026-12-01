// Reads only the public chain (and the deployed site when SITE_URL is set). Exits non-zero if any claim in the proof files is false.
import { readFileSync, existsSync } from "node:fs";
import { publicClient, CONTRACT, stateOf } from "../lib/chain/reader";

let failed = 0;
const ok = (c: boolean, m: string) => { console.log(`${c ? "PASS" : "FAIL"}  ${m}`); if (!c) failed++; };
const j = (p: string) => JSON.parse(readFileSync(p, "utf8"));

async function main() {
  const dep = j("deployments/diana.json");
  const code = await publicClient.getCode({ address: dep.contract });
  ok(!!code && code.length > 2, `contract ${dep.contract} has code on diana`);
  const rc = await publicClient.getTransactionReceipt({ hash: dep.deployTx });
  ok(rc.status === "success" && rc.contractAddress?.toLowerCase() === dep.contract.toLowerCase(), "deployment receipt matches the contract address");

  if (existsSync("docs/proof/recorded-run.json")) {
    const r = j("docs/proof/recorded-run.json");
    ok((await stateOf(r.estateId)) === r.finalState, `recorded estate is ${r.finalState} on chain now`);
    for (const s of r.steps.filter((x: any) => x.hash)) {
      const h = (s.hash.startsWith("0x") ? s.hash : `0x${s.hash}`) as `0x${string}`;
      const t = await publicClient.getTransactionReceipt({ hash: h }).catch(() => null);
      ok(!!t && t.status === "success", `recorded step "${s.step.slice(0, 40)}" succeeded on chain`);
    }
  }
  if (existsSync("docs/proof/attacks.json")) {
    const a = j("docs/proof/attacks.json");
    for (const row of a.rows.filter((x: any) => x.kind === "chain" && x.refusal)) {
      const t = await publicClient.getTransactionReceipt({ hash: row.tx }).catch(() => null);
      ok(!!t && t.status === "reverted", `${row.id} refused on chain (${row.refusal}), receipt status reverted`);
    }
    ok(a.rows.filter((x: any) => /^A\d+$/.test(x.id) && x.opened).length === 0, "no recorded attack opened an estate");
  }
  if (process.env.SITE_URL) {
    const r = await fetch(process.env.SITE_URL);
    ok(r.ok, `site ${process.env.SITE_URL} answers ${r.status}`);
  }
  console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
