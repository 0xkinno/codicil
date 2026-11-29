// F10: can a browser read the public endpoints directly? Sends a CORS preflight from a foreign origin.
import { EVM, REST, RPC, writeProbe } from "./lib";

async function check(name: string, url: string, method: "GET" | "POST", path = "") {
  const origin = "https://codicil.example";
  const pre = await fetch(url + path, {
    method: "OPTIONS",
    headers: { origin, "access-control-request-method": method, "access-control-request-headers": "content-type" },
  }).catch((e) => ({ status: 0, headers: new Headers(), err: String(e) }) as any);
  const actual = await fetch(url + path, {
    method,
    headers: { origin, "content-type": "application/json" },
    body: method === "POST" ? JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }) : undefined,
  }).catch((e) => ({ status: 0, headers: new Headers(), err: String(e) }) as any);
  return {
    name, url: url + path,
    preflightStatus: pre.status,
    preflightAllowOrigin: pre.headers.get("access-control-allow-origin"),
    preflightAllowHeaders: pre.headers.get("access-control-allow-headers"),
    actualStatus: actual.status,
    actualAllowOrigin: actual.headers.get("access-control-allow-origin"),
  };
}

async function main() {
  const results = [
    await check("EVM JSON-RPC", EVM, "POST"),
    await check("REST", REST, "GET", "/cosmos/base/tendermint/v1beta1/node_info"),
    await check("CometBFT RPC", RPC, "GET", "/status"),
  ];
  writeProbe("F10-cors", {
    question: "Can the browser read the public REST and EVM endpoints without our gateway?",
    results,
    browserDirectRead: results.every((r) => r.actualAllowOrigin === "*" || r.actualAllowOrigin === "https://codicil.example"),
  });
}
main().catch((e) => { console.error(e); process.exit(1); });
