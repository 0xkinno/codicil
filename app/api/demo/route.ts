import { NextResponse } from "next/server";
import { demoGuardians, hexOf } from "@/lib/server/demo";
export const dynamic = "force-dynamic";
/** Public recipient material of the demo guardians (addresses and public keys only). */
export async function GET() {
  const gs = await demoGuardians();
  return NextResponse.json({ guardians: gs.map((g) => ({ role: g.role, label: "Demo guardian (runs on the server)", cosmos: g.acc.cosmos, evm: g.acc.evm, mlkem: hexOf(g.recipient.mlkemPublicKey), x25519: hexOf(g.recipient.x25519PublicKey!) })) });
}
