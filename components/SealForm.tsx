"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { demoGuardians, sealNewEstate, type DemoGuardian } from "@/lib/browser/actions";
import { useIdentity } from "./Identity";
import { pqKeyOf } from "@/lib/chain/pqkey";
import { MAX_LETTER_BYTES } from "@/lib/crypto/estate";

const PACES = [
  { id: "demo", label: "Demo pace: 2 min quiet + 1 min grace", quiet: 120, grace: 60 },
  { id: "30", label: "30 days quiet + 7 days grace", quiet: 30 * 86400, grace: 7 * 86400 },
  { id: "90", label: "90 days quiet + 14 days grace", quiet: 90 * 86400, grace: 14 * 86400 },
  { id: "180", label: "180 days quiet + 30 days grace", quiet: 180 * 86400, grace: 30 * 86400 },
];

export function SealForm({ presetHeir, presetLetter }: { presetHeir?: string; presetLetter?: string }) {
  const router = useRouter();
  const owner = useIdentity("owner");
  const [letter, setLetter] = useState(presetLetter ?? "");
  const [heir, setHeir] = useState(presetHeir ?? "");
  const [heirStatus, setHeirStatus] = useState<"" | "ok" | "no">("");
  const [demo, setDemo] = useState<DemoGuardian[]>([]);
  const [gs, setGs] = useState<[string, string, string]>(["", "", ""]);
  const [pace, setPace] = useState("demo");
  const [bequest, setBequest] = useState(true);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => { demoGuardians().then((d) => { setDemo(d); setGs((g) => (g[0] ? g : [d[0].cosmos, d[1].cosmos, d[2].cosmos])); }); }, []);
  useEffect(() => { if (presetHeir) setHeir(presetHeir); }, [presetHeir]);
  useEffect(() => {
    if (!heir.trim()) { setHeirStatus(""); return; }
    let alive = true;
    const check = () => pqKeyOf(heir).then((r) => { if (alive) setHeirStatus(r.found ? "ok" : "no"); });
    const t = setTimeout(check, 400);
    const poll = setInterval(() => { if (heirStatus !== "ok") check(); }, 4000); // the key may still be registering
    return () => { alive = false; clearTimeout(t); clearInterval(poll); };
  }, [heir, heirStatus]);

  const bytes = new TextEncoder().encode(letter).length;
  const p = PACES.find((x) => x.id === pace)!;
  const can = owner.l && letter.trim() && bytes <= MAX_LETTER_BYTES && heirStatus === "ok" && gs.every(Boolean) && new Set(gs).size === 3 && !busy;

  async function submit() {
    if (!owner.l) return;
    setBusy(true); setErr("");
    try {
      const s = await sealNewEstate(owner.l, { letter, heirAddress: heir.trim(), guardianAddresses: gs, quietSeconds: p.quiet, graceSeconds: p.grace }, demo, setStep);
      if (pace === "demo" && bequest) { setStep("Adding a demo bequest of 0.01 test QOR from the test treasury"); await fetch("/api/bequest", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: s.id }) }).catch(() => {}); }
      router.push(`/estate/${s.id}?sealed=${s.tx}`);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }

  return (
    <div className="space-y-6">
      <div className="card">
        <p className="label">01 · Write</p>
        <textarea aria-label="Your letter" rows={7} value={letter} onChange={(e) => setLetter(e.target.value)} placeholder="Write the letter your heir will read. The seed, the account, the words you never said." />
        <p className={`mt-2 font-mono text-xs ${bytes > MAX_LETTER_BYTES ? "text-seal" : "text-ink-2"}`}>{bytes} / {MAX_LETTER_BYTES} bytes</p>
      </div>
      <div className="card">
        <p className="label">02 · Heir</p>
        <input aria-label="Heir address" value={heir} onChange={(e) => setHeir(e.target.value)} placeholder="qor1… address of the person who may open it" />
        <p className="mt-2 text-sm">
          {heirStatus === "ok" && <span className="text-ok">ML-DSA-87 key proven. This person can be named.</span>}
          {heirStatus === "no" && <span className="text-seal">Cannot be named yet: this account has no post-quantum key. The contract would refuse it (NoPqcKey), because an account without one can be taken over by whoever holds its classical key.</span>}
        </p>
      </div>
      <div className="card">
        <p className="label">03 · Guardians (any two release; none can open alone)</p>
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-2 sm:flex-row">
              <select aria-label={`Guardian ${i + 1} choice`} value={demo.some((d) => d.cosmos === gs[i]) ? gs[i] : "custom"} onChange={(e) => { const v = e.target.value; setGs((g) => { const n = [...g] as [string, string, string]; n[i] = v === "custom" ? "" : v; return n; }); }}>
                {demo.map((d) => <option key={d.cosmos} value={d.cosmos}>Demo guardian {demo.indexOf(d) + 1} (runs on the server)</option>)}
                <option value="custom">A friend by qor1 address</option>
              </select>
              {!demo.some((d) => d.cosmos === gs[i]) && <input aria-label={`Guardian ${i + 1} address`} value={gs[i]} onChange={(e) => setGs((g) => { const n = [...g] as [string, string, string]; n[i] = e.target.value.trim(); return n; })} placeholder="qor1…" />}
            </div>
          ))}
        </div>
      </div>
      <div className="card">
        <p className="label">04 · Quiet time</p>
        <select aria-label="Quiet time" value={pace} onChange={(e) => setPace(e.target.value)}>{PACES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
        {pace === "demo" && <p className="mt-2 text-sm text-warn">Demo pace is labelled on chain and in the app. Real estates use 30 days or more.</p>}
        {pace === "demo" && <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" className="!w-auto" checked={bequest} onChange={(e) => setBequest(e.target.checked)} /> Add a demo bequest of 0.01 test QOR (paid by the test treasury, so the heir has something to claim)</label>}
      </div>
      <div className="card">
        <p className="label">05 · Review and sign</p>
        <p className="text-sm text-ink-2">One ML-DSA-87 signature from this browser. The relayer pays gas and can neither read nor change anything.</p>
        <button className="btn btn-primary mt-4" disabled={!can} onClick={submit}>{busy ? "Sealing…" : owner.l ? "Seal it" : "Create an owner identity first"}</button>
        {step && <p className="mt-3 text-sm text-ink-2" aria-live="polite">{step}</p>}
        {err && <p className="mt-3 text-sm text-seal" role="alert">{err}</p>}
      </div>
    </div>
  );
}
