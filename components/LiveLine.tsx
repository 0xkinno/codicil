"use client";
import { useEffect, useState } from "react";
import { Ev } from "./Ev";
import { listSealed } from "@/lib/chain/reader";
import attacks from "@/lib/generated/attacks-summary.json";

export function LiveLine() {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => { listSealed().then((r) => setN(r.length)).catch(() => setN(null)); }, []);
  return (
    <p className="mt-6 flex flex-wrap items-center gap-2 text-sm text-ink-2">
      <Ev kind={n === null ? "no" : "obs"} />
      <span>Live on diana: {n === null ? "…" : n} estates sealed · {attacks.attempts} early-open attempts, {attacks.opened} opened</span>
    </p>
  );
}
