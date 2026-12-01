/** Public, browser-safe chain reads. Nothing here needs a key. */
import { createPublicClient, defineChain, http, parseAbiItem, type Hex } from "viem";
import { codicilAbi } from "./abi";
import dep from "../../deployments/diana.json";

export const EVM_RPC = process.env.NEXT_PUBLIC_EVM_RPC ?? "https://evm-testnet.qore.host";
export const CONTRACT = ((process.env.NEXT_PUBLIC_CODICIL_ADDRESS ?? process.env.CODICIL_ADDRESS) || dep.contract) as Hex;
export const FUSD = (process.env.NEXT_PUBLIC_FUSD_ADDRESS || dep.fusd) as Hex;
export const DEPLOY_BLOCK = BigInt(dep.block);
export const CHAIN_ID = process.env.NEXT_PUBLIC_CHAIN_ID ?? "qorechain-diana";

export const chain = defineChain({
  id: 9800, name: "QoreChain diana",
  nativeCurrency: { name: "QOR", symbol: "QOR", decimals: 18 },
  rpcUrls: { default: { http: [EVM_RPC] } },
});
export const publicClient = createPublicClient({ chain, transport: http() });

export async function read<T = unknown>(functionName: string, args: readonly unknown[] = []): Promise<T> {
  return (await publicClient.readContract({ address: CONTRACT, abi: codicilAbi, functionName: functionName as any, args: args as any })) as T;
}

export interface EstateView {
  owner: Hex; heir: Hex; guardians: readonly [Hex, Hex, Hex]; heirKeyHash: Hex; guardianKeyHash: readonly [Hex, Hex, Hex];
  quietSeconds: bigint; graceSeconds: bigint; lastCheckIn: bigint; holdUntil: bigint; epoch: number;
  holdsUsed: number; sharesPosted: number; demoPace: boolean; state: number; sealedHash: Hex; ownerNonce: bigint;
}
export const getEstate = (id: Hex) => read<EstateView>("getEstate", [id]);
export const stateOf = (id: Hex) => read<string>("stateOf", [id]);
export const opensAt = (id: Hex) => read<bigint>("opensAt", [id]);
export const estateIdOf = (owner: string, salt: Hex) => read<Hex>("estateIdOf", [owner, salt]);

const sealedEvent = parseAbiItem("event Sealed(bytes32 indexed id, address indexed owner, address indexed heir, uint32 epoch, uint64 quiet, uint64 grace, bool demoPace, bytes bundle)");
const amendedEvent = parseAbiItem("event Amended(bytes32 indexed id, uint32 epoch, bytes bundle)");

/** The node refuses eth_getLogs ranges above about 10,000 blocks, so history is read in parallel chunks of 9,000. */
const CHUNK = 9_000n;
async function chunked<T>(fetchRange: (from: bigint, to: bigint) => Promise<T[]>): Promise<T[]> {
  const latest = await publicClient.getBlockNumber();
  const ranges: [bigint, bigint][] = [];
  for (let from = DEPLOY_BLOCK; from <= latest; from += CHUNK) ranges.push([from, from + CHUNK - 1n > latest ? latest : from + CHUNK - 1n]);
  const out: T[] = [];
  for (let i = 0; i < ranges.length; i += 6) out.push(...(await Promise.all(ranges.slice(i, i + 6).map(([a, b]) => fetchRange(a, b)))).flat());
  return out;
}

export interface SealedRow { id: Hex; owner: Hex; heir: Hex; block: bigint; tx: Hex; demoPace: boolean }

/** Every estate ever sealed, from the public record. Block range is bounded to what the node serves per call. */
export async function listSealed(): Promise<SealedRow[]> {
  const logs = await chunked((from, to) => publicClient.getLogs({ address: CONTRACT, event: sealedEvent, fromBlock: from, toBlock: to }));
  return logs.map((l) => ({ id: l.args.id!, owner: l.args.owner!, heir: l.args.heir!, block: l.blockNumber!, tx: l.transactionHash!, demoPace: l.args.demoPace! }));
}

export async function fetchBundle(id: Hex): Promise<Hex> {
  const [sealed, amended] = await Promise.all([
    chunked((from, to) => publicClient.getLogs({ address: CONTRACT, event: sealedEvent, args: { id }, fromBlock: from, toBlock: to })),
    chunked((from, to) => publicClient.getLogs({ address: CONTRACT, event: amendedEvent, args: { id }, fromBlock: from, toBlock: to })),
  ]);
  let best: { block: bigint; bundle: Hex } | null = null;
  for (const l of [...sealed, ...amended]) if (!best || l.blockNumber! >= best.block) best = { block: l.blockNumber!, bundle: (l.args as any).bundle as Hex };
  if (!best) throw new Error("no sealed bundle found for this estate");
  return best.bundle;
}

export const explorerTx = (h: string) => `https://explore.qore.network/tx/${h.replace(/^0x/, "")}`;
export const explorerAddr = (a: string) => `https://explore.qore.network/address/${a}`;

const shareEvent = parseAbiItem("event ShareReleased(bytes32 indexed id, uint8 guardian, uint32 epoch, bytes sealedShare)");
/** The sealed-to-heir shares posted in the current cycle, read from events and checked against the hash the contract kept. */
export async function fetchShares(id: Hex): Promise<{ index: 0 | 1 | 2; envelope: Uint8Array }[]> {
  const logs = await chunked((from, to) => publicClient.getLogs({ address: CONTRACT, event: shareEvent, args: { id }, fromBlock: from, toBlock: to }));
  const found = new Map<number, Hex>();
  for (const l of logs) found.set(Number(l.args.guardian), l.args.sealedShare as Hex);
  const { keccak256 } = await import("viem");
  const out: { index: 0 | 1 | 2; envelope: Uint8Array }[] = [];
  for (const [i, bytes] of found) {
    const onChain = await read<Hex>("releasedShareHashOf", [id, i]);
    if (onChain !== "0x0000000000000000000000000000000000000000000000000000000000000000" && keccak256(bytes) === onChain) out.push({ index: i as 0 | 1 | 2, envelope: Uint8Array.from(Buffer.from(bytes.slice(2), "hex")) });
  }
  return out;
}
