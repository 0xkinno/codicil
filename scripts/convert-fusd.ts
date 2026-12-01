import { accountFor, convertCoinToErc20 } from "../lib/chain/native";
import { publicClient, deployment } from "../lib/chain/client";
import { parseAbi } from "viem";
const role = process.argv[2] ?? "RELAYER", amt = BigInt(process.argv[3] ?? "100000000");
const acc = await accountFor(role);
console.log("convert tx", await convertCoinToErc20(acc, deployment().fusd, amt));
await new Promise((r) => setTimeout(r, 5000));
console.log("erc20 balance", await publicClient.readContract({ address: deployment().fusd, abi: parseAbi(["function balanceOf(address) view returns (uint256)"]), functionName: "balanceOf", args: [acc.evm as any] }));
