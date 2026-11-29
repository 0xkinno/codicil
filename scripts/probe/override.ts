// F2: does an eth_call with a state-override object drop the PQC precompiles?
import { encodeFunctionData, parseAbi } from "viem";
import { PQC_STATUS, rpc, writeProbe } from "./lib";

const abi = parseAbi(["function pqcKeyStatus(address) view returns (bool, uint8, bytes, bool)"]);

async function main() {
  const data = encodeFunctionData({ abi, functionName: "pqcKeyStatus", args: ["0x000000000000000000000000000000000000dEaD"] });
  const plain = await rpc("eth_call", [{ to: PQC_STATUS, data }, "latest"]);
  const withEmptyOverride = await rpc("eth_call", [{ to: PQC_STATUS, data }, "latest", {}]);
  const withBalanceOverride = await rpc("eth_call", [
    { to: PQC_STATUS, data },
    "latest",
    { "0x000000000000000000000000000000000000dEaD": { balance: "0x1" } },
  ]);
  const short = (r: any) => ({ result: r.result ? `${String(r.result).slice(0, 18)}.. (${(String(r.result).length - 2) / 2} bytes)` : null, error: r.error ?? null });
  writeProbe("F2-state-override", {
    question: "Does eth_call with a state-override object drop the PQC precompiles?",
    plain: short(plain),
    emptyOverrideObject: short(withEmptyOverride),
    balanceOverride: short(withBalanceOverride),
    dropped: Boolean(plain.result && plain.result !== "0x") && (withBalanceOverride.result === "0x" || !!withBalanceOverride.error),
    consequence: "The relayer simulates with plain eth_call and never passes a state-override object.",
  });
}
main().catch((e) => { console.error(e); process.exit(1); });
