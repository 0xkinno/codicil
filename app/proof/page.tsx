import proof from "@/lib/generated/proof.json";
import attacks from "@/lib/generated/attacks-summary.json";
import recorded from "@/lib/generated/recorded-run.json";
import { Ev } from "@/components/Ev";
import { explorerAddr, explorerTx } from "@/lib/chain/reader";
import { CounterPanel } from "@/components/CounterPanel";

export const metadata = { title: "Proof · Codicil" };
export default function Proof() {
  const d = proof.deployment;
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <p className="label">Proof</p><h1 className="mt-2 text-5xl">What is on chain</h1>
      <div className="mt-8 space-y-4">
        <div className="card text-sm"><p className="label">Contract</p>
          <p className="mt-2 font-mono break-all">{d.contract}</p>
          <p className="mt-1">Deployment: <a className="underline font-mono text-xs" href={explorerTx(d.deployTx)} target="_blank" rel="noreferrer">{d.deployTx.slice(0, 24)}…</a> · block {d.block} · <a className="underline" href={explorerAddr(d.contract)} target="_blank" rel="noreferrer">explorer</a></p>
          <p className="mt-1 text-xs text-ink-2">Switch the explorer to Testnet at the top.</p></div>
        <div className="card text-sm"><p className="label">Tests</p>
          <p className="mt-2">{proof.tests.total_passed} Foundry tests passing, {proof.tests.invariants_passed} invariants, {proof.tests.fuzz_passed} fuzz properties. Recorded {proof.tests.generated}. <Ev kind="rev" /></p></div>
        <div className="card text-sm"><p className="label">Break campaign</p><p className="mt-2">{attacks.attempts} early-open attempts, {attacks.opened} opened. See the <a className="underline" href="/lab">lab</a>.</p></div>
        <div className="card text-sm"><p className="label">Recorded live run</p>
          <p className="mt-2">Final state: {recorded.finalState ?? "n/a"} · {recorded.steps.length} steps · {recorded.recordedAt?.slice(0, 10)}</p>
          <ul className="mt-2 space-y-1">{recorded.steps.filter((s) => s.hash).map((s, i) => (<li key={i}>{s.step}: <a className="underline font-mono text-xs" href={explorerTx(s.hash!)} target="_blank" rel="noreferrer">{s.hash!.slice(0, 18)}…</a></li>))}</ul></div>
        <CounterPanel />
        <div className="card text-sm"><p className="label">Verify it yourself</p><pre className="mt-2 overflow-x-auto rounded-md bg-paper p-3 font-mono text-xs">git clone https://github.com/0xkinno/codicil && cd codicil{"\n"}npm install && npm run verify</pre>
          <p className="mt-2 text-ink-2">The verify script reads only the public chain and the deployed site.</p></div>
      </div>
    </div>
  );
}
