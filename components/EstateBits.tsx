"use client";
import { useEffect, useState } from "react";
import type { Hex } from "viem";
import { getEstate, stateOf, opensAt, type EstateView } from "@/lib/chain/reader";

export interface Snap { e: EstateView; state: string; opens: number; now: number }
export function useEstate(id: Hex | undefined, every = 4000) {
  const [snap, setSnap] = useState<Snap | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!id) return;
    let alive = true;
    const tick = async () => {
      try {
        const [e, state, opens] = await Promise.all([getEstate(id), stateOf(id), opensAt(id)]);
        if (alive) { setSnap({ e, state, opens: Number(opens), now: Math.floor(Date.now() / 1000) }); setErr(""); }
      } catch (x) { if (alive) setErr((x as Error).message); }
    };
    tick(); const h = setInterval(tick, every);
    return () => { alive = false; clearInterval(h); };
  }, [id, every]);
  return { snap, err };
}

export function useNow() {
  const [n, setN] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => { const h = setInterval(() => setN(Math.floor(Date.now() / 1000)), 1000); return () => clearInterval(h); }, []);
  return n;
}

export const fmtDur = (s: number) => {
  if (s <= 0) return "now";
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : m ? `${m}m ${x}s` : `${x}s`;
};

const STAGES = ["living", "quiet", "releasable", "released", "settled"] as const;
export function Timeline({ state }: { state: string }) {
  const idx = STAGES.indexOf(state as (typeof STAGES)[number]);
  return (
    <ol className="flex flex-wrap items-center gap-2" aria-label="Estate state timeline">
      {STAGES.map((s, i) => (
        <li key={s} className="flex items-center gap-2">
          <span className={`rounded-md px-2 py-1 font-mono text-[11px] uppercase tracking-wider hair ${i <= idx ? "bg-ink text-paper" : "text-ink-2"}`} aria-current={i === idx ? "step" : undefined}>{s}</span>
          {i < STAGES.length - 1 && <span className="h-px w-5 bg-ink/20" />}
        </li>
      ))}
      {state === "revoked" && <li className="rounded-md px-2 py-1 font-mono text-[11px] uppercase text-seal hair">revoked</li>}
    </ol>
  );
}
