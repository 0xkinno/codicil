// Deploys CodicilEstate to diana from the DEPLOYER account through an EVM window.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createPublicClient, createWalletClient, defineChain, http, encodeDeployData, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { accountFor, NET, openWindow, windowLive } from "../lib/chain/native";

const FUSD = "0x97143B771D34ddb9130b807b135Ae675A5a963CA";
const chain = defineChain({ id: 9800, name: "QoreChain diana", nativeCurrency: { name: "QOR", symbol: "QOR", decimals: 18 }, rpcUrls: { default: { http: [NET.evm] } } });

async function main() {
  const art = JSON.parse(readFileSync("contracts/out/CodicilEstate.sol/CodicilEstate.json", "utf8"));
  const deployer = await accountFor("DEPLOYER");
  const w = await windowLive(deployer);
  let windowTx: string | null = null;
  if (!w.found || !w.live || w.remainingTxs < 3n) {
    windowTx = await openWindow(deployer, 3000n, 10n, 7_000_000n);
    console.log("window opened", windowTx);
    await new Promise((r) => setTimeout(r, 8000));
  }
  const account = privateKeyToAccount(deployer.privateKey as Hex);
  const pub = createPublicClient({ chain, transport: http() });
  const wallet = createWalletClient({ account, chain, transport: http() });
  const data = encodeDeployData({ abi: art.abi, bytecode: art.bytecode.object as Hex, args: [NET.chainId, FUSD] });
  const hash = await wallet.sendTransaction({ data, gas: 6_500_000n, maxFeePerGas: 250_000_000_000n, maxPriorityFeePerGas: 1_000_000_000n });
  console.log("deploy tx", hash);
  const rc = await pub.waitForTransactionReceipt({ hash, timeout: 90_000 });
  console.log("status", rc.status, "address", rc.contractAddress, "gasUsed", rc.gasUsed);
  if (rc.status !== "success" || !rc.contractAddress) throw new Error("deploy failed");
  mkdirSync("deployments", { recursive: true });
  writeFileSync("deployments/diana.json", JSON.stringify({
    network: "qorechain-diana", evmChainId: 9800, contract: rc.contractAddress, deployTx: hash, windowTx,
    deployer: deployer.evm, deployerCosmos: deployer.cosmos, fusd: FUSD, block: Number(rc.blockNumber), gasUsed: rc.gasUsed.toString(),
    deployedAt: new Date().toISOString(),
  }, null, 2) + "\n");
}
main().catch((e) => { console.error(e); process.exit(1); });
