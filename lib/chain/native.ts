/** Native-lane helpers: registering the ML-DSA-87 key, opening the EVM window, bank sends. Server and scripts only. */
import { StargateClient } from "@cosmjs/stargate";
import {
  EthNativeSigner, buildRegisterPqcKeyMsg, deriveUnifiedAccount, fetchPqcStatus, openEvmWindowMsg,
  signProofOfPossession, MSG_SEND_TYPE_URL, type UnifiedAccount,
} from "@qorechain/sdk";
import { evmWindowCost, evmWindowStatus } from "@qorechain/evm";
import { readFileSync } from "node:fs";

export const NET = {
  chainId: process.env.NEXT_PUBLIC_CHAIN_ID ?? "qorechain-diana",
  rest: process.env.NEXT_PUBLIC_REST ?? "https://api-testnet.qore.host",
  rpc: process.env.NEXT_PUBLIC_RPC ?? "https://rpc-testnet.qore.host",
  evm: process.env.NEXT_PUBLIC_EVM_RPC ?? "https://evm-testnet.qore.host",
};
export const FEE = { amount: [{ denom: "uqor", amount: "100000" }], gas: "800000" };

export function mnemonicFor(role: string): string {
  const env = process.env[`${role}_MNEMONIC`];
  if (env) return env.trim();
  return JSON.parse(readFileSync(".keys/mnemonics.json", "utf8"))[role];
}
export const accountFor = (role: string): Promise<UnifiedAccount> => deriveUnifiedAccount(mnemonicFor(role), 0);

async function accountSequence(address: string) {
  const res = await fetch(`${NET.rest}/cosmos/auth/v1beta1/accounts/${address}`);
  if (!res.ok) throw new Error(`${address} not on chain yet (HTTP ${res.status}); fund it first`);
  const body: any = await res.json();
  const a = body.account?.base_account ?? body.account ?? {};
  return { accountNumber: BigInt(a.account_number ?? "0"), sequence: BigInt(a.sequence ?? "0") };
}

export async function broadcast(acc: UnifiedAccount, mode: "hybrid" | "classical", messages: any[], fee = FEE): Promise<string> {
  const { accountNumber, sequence } = await accountSequence(acc.cosmos);
  const signer = new EthNativeSigner(acc, { signMode: mode, rest: NET.rest });
  const transport = await StargateClient.connect(NET.rpc);
  try {
    const res: any = await signer.signAndBroadcast(transport, { chainId: NET.chainId, accountNumber, sequence, fee, messages });
    if (res.code && res.code !== 0) throw new Error(`tx ${res.transactionHash} failed: code ${res.code} ${res.rawLog ?? ""}`);
    return res.transactionHash;
  } finally {
    transport.disconnect();
  }
}

export async function ensurePqcKey(acc: UnifiedAccount): Promise<string | null> {
  const st = await fetchPqcStatus({ rest: NET.rest, address: acc.cosmos });
  if (st.registered) return null;
  const proofOfPossession = signProofOfPossession({ chainId: NET.chainId, account: acc.cosmos, keypair: acc.pqc });
  const msg = buildRegisterPqcKeyMsg(acc.cosmos, { pqcKeypair: acc.pqc, proofOfPossession });
  return broadcast(acc, "classical", [msg]);
}

export async function openWindow(acc: UnifiedAccount, blocks = 2000n, maxTxs = 20n, gas = 3_000_000n): Promise<string> {
  const perTx = evmWindowCost({ gas, maxFeePerGas: 250_000_000_000n });
  const msg = openEvmWindowMsg({ sender: acc.cosmos, blocks, maxTxs, maxValue: perTx * maxTxs });
  return broadcast(acc, "hybrid", [msg]);
}

export async function windowLive(acc: UnifiedAccount) {
  return evmWindowStatus({ rest: NET.rest, address: acc.cosmos });
}

export async function bankSend(from: UnifiedAccount, to: string, uqor: bigint): Promise<string> {
  const msg = { typeUrl: MSG_SEND_TYPE_URL, value: { fromAddress: from.cosmos, toAddress: to, amount: [{ denom: "uqor", amount: uqor.toString() }] } };
  return broadcast(from, "hybrid", [msg]);
}

export async function balances(address: string) {
  const r: any = await (await fetch(`${NET.rest}/cosmos/bank/v1beta1/balances/${address}`)).json();
  return r.balances as { denom: string; amount: string }[];
}
