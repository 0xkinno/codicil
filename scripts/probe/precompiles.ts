// F1: do the PQC precompiles answer on diana with the ABI used by QorePQC.sol?
import { encodeAbiParameters, encodeFunctionData, decodeAbiParameters, parseAbi, toHex } from "viem";
import { PQC_STATUS, PQC_VERIFY, rpc, writeProbe } from "./lib";

const abi = parseAbi([
  "function pqcKeyStatus(address) view returns (bool registered, uint8 algorithmId, bytes pubkey, bool possessionProven)",
  "function pqcVerify(bytes pubkey, bytes signature, bytes message) view returns (bool)",
]);

async function main() {
  const who = "0x000000000000000000000000000000000000dEaD";
  const statusCall = encodeFunctionData({ abi, functionName: "pqcKeyStatus", args: [who] });
  const status = await rpc("eth_call", [{ to: PQC_STATUS, data: statusCall }, "latest"]);

  const zero = (n: number) => toHex(new Uint8Array(n));
  const verifyCall = encodeFunctionData({ abi, functionName: "pqcVerify", args: [zero(2592), zero(4627), "0x1234"] });
  const verify = await rpc("eth_call", [{ to: PQC_VERIFY, data: verifyCall }, "latest"]);

  // wrong argument order must not look like success
  const swapped = encodeFunctionData({ abi, functionName: "pqcVerify", args: [zero(4627), zero(2592), "0x1234"] });
  const verifySwapped = await rpc("eth_call", [{ to: PQC_VERIFY, data: swapped }, "latest"]);

  let decodedStatus: unknown = null;
  if (status.result && status.result !== "0x") {
    try {
      decodedStatus = decodeAbiParameters(
        [{ type: "bool" }, { type: "uint8" }, { type: "bytes" }, { type: "bool" }],
        status.result,
      ).map((v) => (typeof v === "string" && v.length > 80 ? `${v.slice(0, 20)}..(${(v.length - 2) / 2} bytes)` : v));
    } catch (e) {
      decodedStatus = `decode failed: ${(e as Error).message}`;
    }
  }
  writeProbe("F1-precompiles", {
    question: "Do pqcVerify and pqcKeyStatus answer on diana with the documented ABI?",
    pqcKeyStatus: { account: who, raw: status.result ?? null, error: status.error ?? null, decoded: decodedStatus },
    pqcVerify: {
      note: "zero key, zero signature, message 0x1234: expected false",
      raw: verify.result ?? null,
      error: verify.error ?? null,
      decodedBool: verify.result ? decodeAbiParameters([{ type: "bool" }], verify.result)[0] : null,
    },
    pqcVerifySwappedLengths: { raw: verifySwapped.result ?? null, error: verifySwapped.error ?? null },
  });
}
main().catch((e) => { console.error(e); process.exit(1); });
