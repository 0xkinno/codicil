"use client";
import { useEffect, useState } from "react";
import { Ev } from "@/components/Ev";
import { publicClient, explorerTx } from "@/lib/chain/reader";
import data from "@/lib/generated/attacks.json";

type Row = { id: string; title: string; stoppedBy: string; kind: string; refusal?: string | null; tx?: string; reverted?: boolean; detail?: string; opened: boolean };

export default function Lab() {
  const rows = (data.rows ?? []) as Row[];
  const attacks = rows.filter((r) => /^A\d+$/.test(r.id)).sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
  const live = rows.filter((r) => !/^A\d+$/.test(r.id) && r.id.startsWith("L") && !r.id.startsWith("L-"));
  const [status, setStatus] = useState<Record<string, string>>({});
  useEffect(() => {
    (async () => {
      const out: Record<string, string> = {};
      for (const r of rows) if (r.tx) { try { const rc = await publicClient.getTransactionReceipt({ hash: r.tx as `0x${string}` }); out[r.tx] = rc.status; } catch { out[r.tx] = "unreadable"; } }
      setStatus(out);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const opened = attacks.filter((a) => a.opened).length;
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <p className="label">Break lab</p>
      <h1 className="mt-2 text-5xl">{attacks.length} ways to open it early: {opened} opened</h1>
      <p className="mt-3 text-ink-2">Each attack below was run for real on QoreChain testnet. Chain attacks have a transaction that the contract refused. Off-chain attacks show the exact inputs. The number above is generated from the recorded file, never typed.</p>
      <div className="mt-8 space-y-3">
        {attacks.map((a) => (
          <div key={a.id} className="card">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm">{a.id}</span>
              <Ev kind={a.kind === "chain" ? "obs" : a.kind === "transcript" ? "rev" : "no"}>{a.kind === "chain" ? "ON CHAIN" : a.kind === "transcript" ? "TRANSCRIPT" : "CONTRACT TEST"}</Ev>
              <span className={`text-sm ${a.opened ? "text-seal" : "text-ok"}`}>{a.opened ? "OPENED" : "refused"}</span>
            </div>
            <h3 className="mt-2 text-xl">{a.title}</h3>
            <p className="text-sm text-ink-2">Stopped by: {a.stoppedBy}{a.refusal ? ` · refusal: ${a.refusal}` : ""}</p>
            {a.detail && <p className="mt-1 text-sm">{a.detail}</p>}
            {a.tx && <p className="mt-1 text-xs font-mono">receipt <a className="underline" href={explorerTx(a.tx)} target="_blank" rel="noreferrer">{a.tx.slice(0, 20)}…</a> · status now: {status[a.tx] ?? "reading…"}</p>}
          </div>
        ))}
      </div>
      <h2 className="mt-12 text-3xl">Liveness runs</h2>
      <div className="mt-4 space-y-3">
        {live.map((a) => (
          <div key={a.id} className="card text-sm"><span className="font-mono">{a.id}</span> · {a.title}{a.detail ? ` · ${a.detail}` : ""}{a.tx ? <> · <a className="underline font-mono text-xs" href={explorerTx(a.tx)} target="_blank" rel="noreferrer">receipt</a></> : null}</div>
        ))}
      </div>
      <p className="mt-6 text-xs text-ink-2">The explorer opens on mainnet by default: switch it to Testnet at the top. A refused transaction shows status reverted: that is the contract saying no.</p>
    </div>
  );
}
