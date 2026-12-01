// Builds lib/generated/*.json from docs/proof/*. Every number on the site comes from here, never typed by hand.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
mkdirSync("lib/generated", { recursive: true });
const j = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const out: string[] = [];

if (existsSync("docs/proof/attacks.json")) {
  const a = j("docs/proof/attacks.json");
  writeFileSync("lib/generated/attacks-summary.json", JSON.stringify({ attempts: a.attempts, opened: a.opened, generatedAt: a.ranAt }, null, 2));
  writeFileSync("lib/generated/attacks.json", JSON.stringify(a, null, 2));
  out.push(`attacks: ${a.attempts} attempts, ${a.opened} opened`);
}
if (existsSync("docs/proof/recorded-run.json")) {
  const r = j("docs/proof/recorded-run.json");
  const letter = (readFileSync("scripts/recorded-run.ts", "utf8").match(/process\.env\.LETTER \?\? "([^"]+)"/) ?? [])[1] ?? "";
  writeFileSync("lib/generated/recorded-run.json", JSON.stringify({ ...r, letterPlaintext: letter }, null, 2));
  out.push(`recorded run: ${r.steps.length} steps, final state ${r.finalState}`);
}
const tests: Record<string, string> = {};
if (existsSync("docs/proof/tests.txt")) for (const l of readFileSync("docs/proof/tests.txt", "utf8").split("\n")) { const m = l.match(/^(\w+): (.*)$/); if (m) tests[m[1]] = m[2]; }
const dep = j("deployments/diana.json");
writeFileSync("lib/generated/proof.json", JSON.stringify({ deployment: dep, tests, accounts: existsSync("docs/proof/accounts.json") ? j("docs/proof/accounts.json") : {}, generatedAt: new Date().toISOString() }, null, 2));
out.push(`tests: ${tests.total_passed ?? "?"} passing`);
console.log(out.join("\n"));
