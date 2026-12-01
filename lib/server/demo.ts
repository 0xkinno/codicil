/** Demo guardians run on the server so a judge can see a full release without three people. They are labelled as such. */
import { party, type Party } from "@/lib/chain/parties";
export const DEMO_ROLES = ["DEMO_GUARDIAN", "DEMO_GUARDIAN_2", "DEMO_GUARDIAN_3"] as const;
let cache: Party[] | null = null;
export async function demoGuardians(): Promise<Party[]> {
  if (!cache) cache = await Promise.all(DEMO_ROLES.map((r) => party(r)));
  return cache;
}
export const hexOf = (u: Uint8Array) => Buffer.from(u).toString("hex");
