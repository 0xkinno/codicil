"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import type { Hex } from "viem";
import { Ev } from "@/components/Ev";
import { Timeline, fmtDur, useEstate, useNow } from "@/components/EstateBits";
import { useIdentity } from "@/components/Identity";
import { relayCall } from "@/lib/browser/actions";
import { CHAIN_ID, CONTRACT, FUSD, fetchBundle, fetchShares, explorerTx } from "@/lib/chain/reader";
import { claimText, signText } from "@/lib/chain/texts";
import { decodeBundle, heirOpen } from "@/lib/crypto/estate";
import recorded from "@/lib/generated/recorded-run.json";

export default function HeirPage() {
  const params = useParams<{ id: string }>();
  const isRecorded = params.id === "recorded";
  const id = (isRecorded ? recorded.estateId : params.id) as Hex;
  const { snap, err } = useEstate(id);
  const heir = useIdentity("heir");
  const now = useNow();
  const [letter, setLetter] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [claims, setClaims] = useState<{ what: string; tx: string }[]>([]);
  const [to, setTo] = useState("");

  const mine = snap && heir.l && snap.e.heir.toLowerCase() === heir.l.acc.evm.toLowerCase();

  async function open() {
    if (!heir.l) return; setBusy("open"); setMsg("");
    try {
      const bundle = decodeBundle(Uint8Array.from(Buffer.from((await fetchBundle(id)).slice(2), "hex")));
      const released = await fetchShares(id);
      const text = await heirOpen({ ctx: { chainId: CHAIN_ID, estateId: id, epoch: snap!.e.epoch }, bundle, heirKeys: heir.l.seal, released });
      setLetter(text);
    } catch (e) { setMsg(`Could not open: ${(e as Error).message}`); } finally { setBusy(""); }
  }
  async function claim(token: string, label: string) {
    if (!heir.l || !snap) return; setBusy(label); setMsg("");
    try {
      const dest = to.trim() || heir.l.acc.evm;
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const sig = signText(CHAIN_ID, heir.l.acc.pqc.secretKey, claimText({ contract: CONTRACT }, id, heir.l.acc.evm, dest, token, snap.e.epoch, exp));
      const r = await relayCall("claim", [id, dest, token, BigInt(exp), sig]);
      setClaims((c) => [{ what: `Claimed ${label}`, tx: r.hash }, ...c]);
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(""); }
  }

  const stateWords = !snap ? "" : snap.state === "living" ? `The owner is still checking in. Nothing to do.` : snap.state === "quiet" ? `The owner has been quiet. The guardians are in their grace period (${fmtDur(snap.opens - now)} left).` : snap.state === "releasable" ? "The grace period is over. Waiting for two guardians to release their pieces." : snap.state === "released" ? "Released. You can open the letter." : snap.state === "settled" ? "Settled. Everything has been claimed." : snap.state;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <p className="label">Heir</p>
      <h1 className="mt-2 text-5xl">{isRecorded ? "A letter that opened" : "A letter for you"}</h1>
      {isRecorded && <p className="mt-3 rounded-[10px] stitch p-3 text-sm">Recorded live run on diana, {recorded.recordedAt.slice(0, 10)}. Demo pace, test keys. The state below is read from the chain now.</p>}
      <p className="mt-2 font-mono text-xs break-all text-ink-2">{id}</p>
      {err && <p className="mt-4 text-seal">{err}</p>}
      {snap && (
        <div className="mt-8 space-y-6">
          <div className="card">
            <div className="flex items-center gap-2"><Ev kind="obs" /><span className="text-sm text-ink-2">read from diana just now</span></div>
            <div className="mt-4"><Timeline state={snap.state} /></div>
            <p className="mt-4 text-lg">{stateWords}</p>
          </div>
          {isRecorded && (
            <div className="card">
              <p className="label">What was recorded</p>
              <ol className="mt-3 space-y-2 text-sm">
                {recorded.steps.map((s, i) => (<li key={i}><b>{s.step}</b>{s.note ? <span className="text-ink-2"> · {s.note}</span> : null}{s.hash ? <> · <a className="underline font-mono text-xs" href={explorerTx(s.hash)} target="_blank" rel="noreferrer">receipt</a></> : null}</li>))}
              </ol>
              <p className="mt-3 text-sm text-ink-2">The letter, as decrypted by the heir from the public record: <i>&ldquo;{recorded.letterPlaintext}&rdquo;</i></p>
              <p className="mt-2 text-xs text-ink-2">The explorer opens on mainnet by default: switch it to Testnet at the top.</p>
            </div>
          )}
          {!isRecorded && (
            <div className="card">
              {!heir.l ? <p>Create or open your heir identity on the <Link className="underline" href="/heir">Heir page</Link> first.</p> : !mine ? <p className="text-ink-2">This browser&apos;s heir identity is not the named heir of this estate.</p> : (
                <>
                  <div className="flex flex-wrap gap-3">
                    <button className="btn btn-primary" disabled={snap.state !== "released" && snap.state !== "settled" || busy === "open"} onClick={open}>{busy === "open" ? "Decrypting…" : "Open the letter"}</button>
                  </div>
                  {letter && <blockquote className="mt-4 whitespace-pre-wrap rounded-[14px] bg-paper p-4 font-display text-xl">{letter}</blockquote>}
                  <div className="mt-6">
                    <label className="label" htmlFor="to">Send the bequest to (optional 0x address)</label>
                    <input id="to" value={to} onChange={(e) => setTo(e.target.value)} placeholder={heir.l.acc.evm} />
                    <div className="mt-3 flex flex-wrap gap-3">
                      <button className="btn btn-ghost" disabled={snap.state !== "released" || !!busy} onClick={() => claim("0x0000000000000000000000000000000000000000", "QOR")}>Claim QOR</button>
                      <button className="btn btn-ghost" disabled={snap.state !== "released" || !!busy} onClick={() => claim(FUSD, "fUSD")}>Claim fUSD</button>
                    </div>
                  </div>
                  {claims.map((c, i) => <p key={i} className="mt-2 text-sm">{c.what}: <a className="underline font-mono text-xs" href={explorerTx(c.tx)} target="_blank" rel="noreferrer">{c.tx.slice(0, 18)}…</a></p>)}
                </>
              )}
              {msg && <p className="mt-3 text-sm text-seal" role="alert">{msg}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
