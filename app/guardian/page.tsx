"use client";
import { useEffect, useState } from "react";
import { keccak256, type Hex } from "viem";
import { IdentityCard, useIdentity } from "@/components/Identity";
import { Ev } from "@/components/Ev";
import { fmtDur, useNow } from "@/components/EstateBits";
import { listSealed, getEstate, stateOf, opensAt, fetchBundle, CHAIN_ID, CONTRACT, type EstateView } from "@/lib/chain/reader";
import { holdText, shareText, signText } from "@/lib/chain/texts";
import { guardianReseal, decodeBundle } from "@/lib/crypto/estate";
import { recipientByAddress, relayCall } from "@/lib/browser/actions";
import { qor1 } from "@/lib/chain/texts";

interface Row { id: Hex; e: EstateView; state: string; opens: number; idx: number }

export default function Guardian() {
  const g = useIdentity("guardian");
  const now = useNow();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  async function load() {
    if (!g.l) return;
    const out: Row[] = [];
    for (const s of await listSealed()) {
      const e = await getEstate(s.id);
      const idx = e.guardians.findIndex((a) => a.toLowerCase() === g.l!.acc.evm.toLowerCase());
      if (idx >= 0) out.push({ id: s.id, e, idx, state: await stateOf(s.id), opens: Number(await opensAt(s.id)) });
    }
    setRows(out);
  }
  useEffect(() => { load(); const h = setInterval(load, 8000); return () => clearInterval(h); /* eslint-disable-next-line */ }, [g.l]);

  async function hold(r: Row) {
    if (!g.l) return; setBusy(r.id); setMsg("");
    try {
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const sig = signText(CHAIN_ID, g.l.acc.pqc.secretKey, holdText({ contract: CONTRACT }, r.id, g.l.acc.evm, r.idx, r.e.epoch, Number(r.e.lastCheckIn), exp));
      await relayCall("hold", [r.id, r.e.epoch, r.idx, BigInt(exp), sig]); await load();
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(""); }
  }
  async function release(r: Row) {
    if (!g.l) return; setBusy(r.id); setMsg("");
    try {
      const bundle = decodeBundle(Uint8Array.from(Buffer.from((await fetchBundle(r.id)).slice(2), "hex")));
      const heirR = await recipientByAddress(qor1(r.e.heir));
      const resealed = guardianReseal({ ctx: { chainId: CHAIN_ID, estateId: r.id, epoch: r.e.epoch }, index: r.idx as 0 | 1 | 2, guardianEnvelope: bundle.guardianEnvelopes[r.idx], guardianKeys: g.l.seal, heir: heirR });
      const hex = ("0x" + Buffer.from(resealed).toString("hex")) as Hex;
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const sig = signText(CHAIN_ID, g.l.acc.pqc.secretKey, shareText({ contract: CONTRACT }, r.id, g.l.acc.evm, r.idx, r.e.epoch, Number(r.e.lastCheckIn), keccak256(hex), exp));
      await relayCall("releaseShare", [r.id, r.e.epoch, r.idx, hex, BigInt(exp), sig]); await load();
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(""); }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <p className="label">Guardian</p><h1 className="mt-2 text-5xl">Guardian inbox</h1>
      <p className="mt-3 text-ink-2">Your piece cannot open anything on its own. If the owner goes quiet you may press Hold once to give them more time, or, after the grace period, release your piece to the heir.</p>
      <div className="mt-8"><IdentityCard slot="guardian" title="Your guardian identity" blurb="Share your qor1 address with the person who names you." /></div>
      <div className="mt-6 space-y-4">
        {g.l && rows === null && <p className="text-ink-2">Reading the chain…</p>}
        {rows?.length === 0 && <p className="text-ink-2">No estate names you as a guardian yet.</p>}
        {rows?.map((r) => {
          const quietEnd = Number(r.e.lastCheckIn) + Number(r.e.quietSeconds);
          const canHold = r.state === "quiet" && (r.e.holdsUsed & (1 << r.idx)) === 0;
          const canRelease = r.state === "releasable" && (r.e.sharesPosted & (1 << r.idx)) === 0;
          const reason = r.state === "living" ? `The owner is still checking in. Quiet time ends in ${fmtDur(quietEnd - now)}.` : r.state === "quiet" ? `Grace period: you can release in ${fmtDur(r.opens - now)}.` : r.state === "released" || r.state === "settled" ? "Already released." : "";
          return (
            <div key={r.id} className="card">
              <div className="flex items-center gap-2"><Ev kind="obs" /><span className="font-mono text-xs break-all">{r.id.slice(0, 22)}…</span></div>
              <p className="mt-2 text-lg">State: <b>{r.state}</b> · you are guardian {r.idx + 1}</p>
              {reason && <p className="text-sm text-ink-2">{reason}</p>}
              <div className="mt-4 flex flex-wrap gap-3">
                <button className="btn btn-ghost" disabled={!canHold || busy === r.id} onClick={() => hold(r)}>Hold (once)</button>
                <button className="btn btn-primary" disabled={!canRelease || busy === r.id} onClick={() => release(r)}>{busy === r.id ? "Working…" : "Release my piece"}</button>
              </div>
            </div>
          );
        })}
        {msg && <p className="text-seal" role="alert">{msg}</p>}
      </div>
    </div>
  );
}
