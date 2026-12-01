"use client";
import { useCallback, useEffect, useState } from "react";
import { createIdentity, createQorexIdentity, enroll, load, loadIdentity, shortAddr, type Loaded, type Slot } from "@/lib/browser/identity";
import { openInQorexUrl, waitForQorex } from "@/lib/browser/qorex";
import { publishCard } from "@/lib/browser/actions";
import { pqKeyOf } from "@/lib/chain/pqkey";
import { Ev } from "./Ev";

export function useIdentity(slot: Slot) {
  const [l, setL] = useState<Loaded | null>(null);
  const [ready, setReady] = useState(false);
  const refresh = useCallback(async () => { setL(await load(slot)); setReady(true); }, [slot]);
  useEffect(() => { refresh(); window.addEventListener("codicil:identity", refresh); return () => window.removeEventListener("codicil:identity", refresh); }, [refresh]);
  return { l, ready, refresh };
}

export function IdentityCard({ slot, title, blurb }: { slot: Slot; title: string; blurb: string }) {
  const { l, ready, refresh } = useIdentity(slot);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState("");
  const [err, setErr] = useState("");
  const [proven, setProven] = useState<boolean | null>(null);
  const [qx, setQx] = useState<"checking" | "ready" | "absent">("checking");
  useEffect(() => { if (slot === "owner") waitForQorex(2500).then((q) => setQx(q ? "ready" : "absent")); }, [slot]);
  useEffect(() => { if (l) pqKeyOf(l.acc.cosmos).then((r) => setProven(r.found)); }, [l]);

  async function create() {
    setBusy(true); setErr("");
    try {
      await createIdentity(slot);
      const loaded = await load(slot);
      if (!loaded) throw new Error("could not load identity");
      await enroll(loaded, setStep);
      setStep("Publishing your recipient card");
      await publishCard(loaded);
      setStep("Ready");
      await refresh();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  async function useQorex() {
    setBusy(true); setErr(""); setStep("Connecting to QoreX");
    try { await createQorexIdentity(slot); await refresh(); setStep("Connected. QoreX will ask you to approve every signature."); }
    catch (e) { setErr((e as Error).message); setStep(""); } finally { setBusy(false); }
  }
  async function retryEnroll() {
    if (!l) return; setBusy(true); setErr("");
    try { await enroll(l, setStep); await publishCard(l); await refresh(); setProven(true); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  function backup() {
    const id = loadIdentity(slot); if (!id) return;
    const blob = new Blob([JSON.stringify({ note: "Keep this file private. Anyone with this mnemonic can act as you on testnet.", ...id }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `codicil-${slot}-backup.json`; a.click();
  }
  return (
    <div className="card">
      <p className="label">{slot}</p>
      <h3 className="mt-1 text-2xl">{title}</h3>
      <p className="mt-1 text-sm text-ink-2">{blurb}</p>
      {l?.mode === "qorex" && <p className="mt-2 text-sm"><span className="ev ev-obs">QOREX</span> Signing happens in your QoreX wallet. Your letter is still sealed in this browser.</p>}
      {!ready ? null : l ? (
        <div className="mt-4 space-y-2 text-sm">
          <p className="flex flex-wrap items-center gap-2"><span className="font-mono">{shortAddr(l.acc.cosmos)}</span>{proven === null ? <Ev kind="no" /> : proven ? <><Ev kind="obs" /><span>ML-DSA-87 key proven</span></> : <span className="text-warn">key not registered yet</span>}</p>
          <p className="font-mono break-all text-xs text-ink-2">{l.acc.cosmos}</p>
          <div className="flex flex-wrap gap-2 pt-2">
            {!proven && l.mode === "local" && <button className="btn btn-primary" disabled={busy} onClick={retryEnroll}>Finish enrolling</button>}
            <button className="btn btn-ghost" onClick={backup}>Back up this identity</button>
          </div>
        </div>
      ) : (
        <>
        <div className="mt-4 flex flex-wrap gap-3">
          <button className="btn btn-primary" disabled={busy} onClick={create}>{busy ? "Working…" : `Create ${slot} identity here`}</button>
          {slot === "owner" && qx === "ready" && <button className="btn btn-ghost" disabled={busy} onClick={useQorex}>Use my QoreX wallet</button>}
          {slot === "owner" && qx === "absent" && <a className="btn btn-ghost" href={typeof window !== "undefined" ? openInQorexUrl(window.location.href) : "#"}>Open in QoreX</a>}
        </div>
        </>
      )}
      {step && <p className="mt-3 text-sm text-ink-2" aria-live="polite">{step}</p>}
      {err && <p className="mt-3 text-sm text-seal" role="alert">{err}</p>}
    </div>
  );
}
