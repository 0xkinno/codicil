import { mkdirSync, writeFileSync } from "node:fs";

export const EVM = process.env.NEXT_PUBLIC_EVM_RPC ?? "https://evm-testnet.qore.host";
export const REST = process.env.NEXT_PUBLIC_REST ?? "https://api-testnet.qore.host";
export const RPC = process.env.NEXT_PUBLIC_RPC ?? "https://rpc-testnet.qore.host";
export const PQC_VERIFY = "0x0000000000000000000000000000000000000a01";
export const PQC_STATUS = "0x0000000000000000000000000000000000000a02";

export async function rpc(method: string, params: unknown[] = [], url = EVM): Promise<any> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  return res.json();
}

export function writeProbe(name: string, data: unknown): void {
  mkdirSync("docs/proof/probes", { recursive: true });
  const body = { probe: name, ranAt: new Date().toISOString(), endpoints: { EVM, REST, RPC }, ...(data as object) };
  writeFileSync(`docs/proof/probes/${name}.json`, JSON.stringify(body, null, 2) + "\n");
  console.log(`wrote docs/proof/probes/${name}.json`);
}
