/** Public reads and the relayer's writes. The relayer can refuse to relay; it cannot forge, read or redirect anything. */
import { createPublicClient, createWalletClient, defineChain, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { codicilAbi } from "./abi";
import { accountFor, NET, openWindow, windowLive } from "./native";
import { readFileSync, existsSync } from "node:fs";

export const chain = defineChain({
  id: 9800, name: "QoreChain diana",
  nativeCurrency: { name: "QOR", symbol: "QOR", decimals: 18 },
  rpcUrls: { default: { http: [NET.evm] } },
});
export const publicClient = createPublicClient({ chain, transport: http() });

export function deployment(): { contract: Hex; fusd: Hex; deployTx: Hex } {
  if (process.env.CODICIL_ADDRESS) return { contract: process.env.CODICIL_ADDRESS as Hex, fusd: (process.env.FUSD_ADDRESS ?? "0x97143B771D34ddb9130b807b135Ae675A5a963CA") as Hex, deployTx: "0x" as Hex };
  const p = "deployments/diana.json";
  if (!existsSync(p)) throw new Error("no deployment: set CODICIL_ADDRESS or run scripts/deploy.ts");
  return JSON.parse(readFileSync(p, "utf8"));
}

/** The only functions the relayer will forward. Anything else is refused. */
export const RELAY_ALLOWLIST = ["seal", "checkIn", "hold", "releaseShare", "claim", "amend", "revoke", "repinHeir", "deposit"] as const;
export type RelayFn = (typeof RELAY_ALLOWLIST)[number];

let windowChecked = 0;
async function ensureWindow(role: string) {
  if (Date.now() - windowChecked < 20_000) return;
  const acc = await accountFor(role);
  const w = await windowLive(acc);
  if (!w.found || !w.live || w.remainingTxs < 3n || w.remainingBlocks < 200n) {
    await openWindow(acc, 3000n, 30n, 7_000_000n);
    await new Promise((r) => setTimeout(r, 7000));
  }
  windowChecked = Date.now();
}

// one transaction at a time per process so account nonces never collide
let chainLock: Promise<unknown> = Promise.resolve();
const serial = <T,>(f: () => Promise<T>): Promise<T> => { const run = chainLock.then(f, f); chainLock = run.catch(() => undefined); return run; };

export function relay(fn: RelayFn, args: readonly unknown[], opts: { role?: string; value?: bigint } = {}) {
  return serial(() => relayOnce(fn, args, opts));
}

/** For the break lab only: simulate to learn the refusal, then send the transaction anyway so the refusal has a receipt. */
export function attempt(fn: RelayFn, args: readonly unknown[], opts: { role?: string; value?: bigint } = {}) {
  return serial(async () => {
    const { contract } = deployment();
    const role = opts.role ?? "RELAYER";
    const acc = await accountFor(role);
    const account = privateKeyToAccount(acc.privateKey as Hex);
    let refusal: string | null = null;
    try {
      await publicClient.simulateContract({ address: contract, abi: codicilAbi, functionName: fn as any, args: args as any, account, value: opts.value });
    } catch (e: any) {
      refusal = (e?.cause?.data?.errorName ?? e?.cause?.errorName ?? /Error: (\w+)\(/.exec(String(e?.shortMessage ?? e?.message))?.[1] ?? String(e?.shortMessage ?? e).slice(0, 120)) as string;
    }
    await ensureWindow(role);
    const wallet = createWalletClient({ account, chain, transport: http() });
    const hash = await wallet.writeContract({ address: contract, abi: codicilAbi, functionName: fn as any, args: args as any, value: opts.value, gas: 2_000_000n, maxFeePerGas: 250_000_000_000n, maxPriorityFeePerGas: 1_000_000_000n } as any);
    const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 90_000 });
    return { hash, receipt, refusal, mined: receipt.status };
  });
}

async function relayOnce(fn: RelayFn, args: readonly unknown[], opts: { role?: string; value?: bigint } = {}) {
  if (!RELAY_ALLOWLIST.includes(fn)) throw new Error(`relay refused: ${String(fn)} is not allowlisted`);
  const { contract } = deployment();
  const role = opts.role ?? "RELAYER";
  // simulate first with a plain eth_call (no state-override object: F2), so a revert costs no gas
  const acc = await accountFor(role);
  const account = privateKeyToAccount(acc.privateKey as Hex);
  await publicClient.simulateContract({ address: contract, abi: codicilAbi, functionName: fn as any, args: args as any, account, value: opts.value });
  await ensureWindow(role);
  const wallet = createWalletClient({ account, chain, transport: http() });
  const hash = await wallet.writeContract({
    address: contract, abi: codicilAbi, functionName: fn as any, args: args as any, value: opts.value,
    gas: fn === "seal" || fn === "amend" ? 3_000_000n : fn === "releaseShare" ? 2_000_000n : 1_500_000n,
    maxFeePerGas: 250_000_000_000n, maxPriorityFeePerGas: 1_000_000_000n,
  } as any);
  const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 90_000 });
  if (receipt.status !== "success") throw new Error(`tx ${hash} reverted`);
  return { hash, receipt };
}

export async function read<T = unknown>(functionName: string, args: readonly unknown[] = []): Promise<T> {
  return (await publicClient.readContract({ address: deployment().contract, abi: codicilAbi, functionName: functionName as any, args: args as any })) as T;
}
