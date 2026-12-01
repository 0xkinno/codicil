"use client";
import { useEffect, useState } from "react";
export function CounterPanel() {
  const [c, setC] = useState<{ since: string | null; counts: Record<string, number>; persistent: boolean } | null>(null);
  useEffect(() => { fetch("/api/counters").then((r) => r.json()).then(setC).catch(() => {}); }, []);
  return (
    <div className="card text-sm">
      <p className="label">Calls the app makes to QoreChain</p>
      {!c ? <p className="mt-2 text-ink-2">Reading…</p> : (
        <>
          <p className="mt-2 text-ink-2">Counting since {c.since ? c.since.slice(0, 10) : "the first call"}{c.persistent ? "" : " (this instance only; persistent storage is not connected)"}.</p>
          <ul className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 font-mono text-xs">{Object.entries(c.counts).sort().map(([k, v]) => <li key={k}>{k}: {v}</li>)}</ul>
        </>
      )}
    </div>
  );
}
