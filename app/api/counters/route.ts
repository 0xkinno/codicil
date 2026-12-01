import { NextResponse } from "next/server";
import { counters } from "@/lib/server/counters";
import { kvConfigured } from "@/lib/server/kv";
export const dynamic = "force-dynamic";
export async function GET() { return NextResponse.json({ ...(await counters()), persistent: kvConfigured }); }
