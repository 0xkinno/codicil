"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { Hex } from "viem";
import { Ev } from "@/components/Ev";
import { useIdentity } from "@/components/Identity";
import { Timeline, fmtDur, useEstate, useNow } from "@/components/EstateBits";
import { checkIn, rememberEstate, localCard } from "@/lib/browser/actions";
import { useEffect } from "react";
import { qor1 } from "@/lib/chain/texts";
import { explorerTx } from "@/lib/chain/reader";

export default function EstatePage() {
  const { id } = useParams<{ id: string }>();
  const sealedTx = useSearchParams().get("sealed");
  const { snap, err } = useEstate(id as Hex);
  const owner = useIdentity("owner");
  const now = useNow();
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<{ what: string; tx: string }[]>(sealedTx ? [{ what: "Sealed", tx: sealedTx }] : []);
  const [msg, setMsg] = useState("");
  if (typeof window !== "undefined") rememberEstate(id);

  const mine = snap && owner.l && snap.e.owner.toLowerCase() === owner.l.acc.evm.toLowerCase();
  const live = snap && ["living", "quiet", "releasable"].includes(snap.state);

  async function here() {
    if (!owner.l) return; setBusy(true); setMsg("");
    try { const r = await checkIn(owner.l, id as Hex); setLog((x) => [{ what: "I'm here", tx: r.hash }, ...x]); }
    catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }

  // an open page doubles as the watcher: once releasable, ask the demo guardians to post their pieces
  useEffect(() => {
    if (!snap || snap.state !== "releasable") return;
    const card = localCard(qor1(snap.e.heir));
    if (!card) return;
    const go = () => fetch("/api/release", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, card }) }).catch(() => {});
    go(); const h = setInterval(go, 20000);
    return () => clearInterval(h);
  }, [snap?.state, id]); // eslint-disable-line react-hooks/exhaustive-deps

  const remaining = snap ? snap.opens - now : 0;
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <p className="label">Estate</p>
      <h1 className="mt-2 text-5xl">The pulse</h1>
      <p className="mt-2 font-mono text-xs break-all text-ink-2">{id}</p>
      {err && <p className="mt-4 text-seal">{err}</p>}
      {!snap ? <p className="mt-6 text-ink-2">Reading the chain…</p> : (
        <div className="mt-8 space-y-6">
          <div className="card">
            <div className="flex items-center gap-2"><Ev kind="obs" /><span className="text-sm text-ink-2">read from diana a few seconds ago{snap.e.demoPace ? " · demo pace" : ""}</span></div>
            <div className="mt-4"><Timeline state={snap.state} /></div>
            {live && <p className="mt-6 font-display text-5xl">{remaining > 0 ? fmtDur(remaining) : "open now"}</p>}
            {live && <p className="text-sm text-ink-2">until the estate can be released, if you do not check in</p>}
            {snap.state === "released" && <p className="mt-4 text-lg">Released. The heir can open the letter. <Link className="underline" href={`/heir/${id}`}>Heir page</Link></p>}
            {snap.state === "settled" && <p className="mt-4 text-lg">Settled. The bequest has been claimed.</p>}
            {live && (
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button className="btn btn-primary" disabled={!mine || busy} onClick={here}>{busy ? "Signing…" : "I'm here"}</button>
                {!mine && <span className="text-sm text-ink-2">Only the owner's browser identity can check in.</span>}
              </div>
            )}
            {msg && <p className="mt-3 text-sm text-seal" role="alert">{msg}</p>}
          </div>
          <div className="card text-sm">
            <p className="label">Who is involved</p>
            <p className="mt-2">Holds used: {snap.e.holdsUsed.toString(2).replace(/0/g, "").length} of 3 · Shares posted: {snap.e.sharesPosted.toString(2).replace(/0/g, "").length} of 2 needed · Epoch {snap.e.epoch}</p>
            <p className="mt-2 flex flex-wrap gap-4">
              <Link className="underline" href={`/heir/${id}`}>Heir page</Link>
              <Link className="underline" href={`/card/${id}`}>Printable heir card</Link>
              <Link className="underline" href="/guardian">Guardian inbox</Link>
            </p>
          </div>
          {log.length > 0 && (
            <div className="card">
              <p className="label">Receipts</p>
              <ul className="mt-2 space-y-1 text-sm">{log.map((l, i) => <li key={i}>{l.what}: <a className="underline font-mono text-xs" href={explorerTx(l.tx)} target="_blank" rel="noreferrer">{l.tx.slice(0, 18)}…</a></li>)}</ul>
              <p className="mt-2 text-xs text-ink-2">The explorer opens on mainnet by default: switch it to Testnet at the top.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
