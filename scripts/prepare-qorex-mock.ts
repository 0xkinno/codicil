// Registers a QoreX-style account (secp256k1 coin 118 + canonical ML-DSA-87 key) so the QoreX wallet mock can sign for it in tests.
import { encodeSecp256k1Pubkey } from "@cosmjs/amino";
import { encodePubkey, makeAuthInfoBytes } from "@cosmjs/proto-signing";
import { SignMode } from "cosmjs-types/cosmos/tx/signing/v1beta1/signing";
import { TxBody } from "cosmjs-types/cosmos/tx/v1beta1/tx";
import { addressFromPublicKey, buildRegisterPqKeyMessage, deriveCanonicalPqKey, deriveClassicalKey, signHybrid } from "@qorechain/qoresign";
import { fetchPqKeyStatus, simulateTx, submitWithSignBytesFallback } from "@qorechain/qoresign/network";
import { accountFor, bankSend, balances, mnemonicFor, NET } from "../lib/chain/native";

const mnemonic = mnemonicFor("QOREX_MOCK");
const classicalKey = deriveClassicalKey({ mnemonic });
const address = addressFromPublicKey(classicalKey.publicKey, "secp256k1").bech32;
const pqKey = deriveCanonicalPqKey({ mnemonic, address });
console.log("qorex mock account", address);

const have = BigInt((await balances(address).catch(() => [])).find((b) => b.denom === "uqor")?.amount ?? "0");
if (have < 400_000n) { console.log("fund", await bankSend(await accountFor("TREASURY"), address, 1_000_000n)); await new Promise((r) => setTimeout(r, 4000)); }

if (!(await fetchPqKeyStatus({ rest: NET.rest, address })).registered) {
  const info: any = await (await fetch(`${NET.rest}/cosmos/auth/v1beta1/account_info/${address}`)).json();
  const accountNumber = BigInt(info.info.account_number), sequence = BigInt(info.info.sequence ?? "0");
  const msg = buildRegisterPqKeyMessage({ chainId: NET.chainId, account: address, pqKey, classicalPublicKey: classicalKey.publicKey }) as { typeUrl: string; value: Uint8Array };
  const bodyBytes = TxBody.encode(TxBody.fromPartial({ messages: [msg], memo: "" })).finish();
  const sign = (gas: bigint) => signHybrid({
    chainId: NET.chainId, accountNumber, bodyBytes, mode: "classicalOnly",
    authInfoBytes: makeAuthInfoBytes([{ pubkey: encodePubkey(encodeSecp256k1Pubkey(classicalKey.publicKey)), sequence }], [{ denom: "uqor", amount: ((gas + 9n) / 10n).toString() }], Number(gas), undefined, undefined, SignMode.SIGN_MODE_DIRECT),
    classicalKey, pqKey: undefined,
  }).txBytes;
  const sim = await simulateTx({ rest: NET.rest, txBytes: sign(400_000n) });
  const res = await submitWithSignBytesFallback({ rest: NET.rest, chainId: NET.chainId, sign: () => sign(sim.suggestedGasLimit) });
  console.log("register", res.code, res.txhash, res.log ?? "");
  for (let i = 0; i < 20 && !(await fetchPqKeyStatus({ rest: NET.rest, address })).registered; i++) await new Promise((r) => setTimeout(r, 1500));
}
console.log("registered:", (await fetchPqKeyStatus({ rest: NET.rest, address })).registered);
