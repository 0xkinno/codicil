// F5: block time on diana and drift of block.timestamp against the wall clock.
// Usage: tsx scripts/probe/blocktime.ts [minutes]  (default 5; the 2-hour run uses 120)
import { rpc, writeProbe } from "./lib";

const minutes = Number(process.argv[2] ?? 5);

async function sample() {
  const r = await rpc("eth_getBlockByNumber", ["latest", false]);
  return { number: parseInt(r.result.number, 16), blockTs: parseInt(r.result.timestamp, 16), wallTs: Math.floor(Date.now() / 1000) };
}

async function main() {
  const samples = [];
  const end = Date.now() + minutes * 60_000;
  do {
    samples.push(await sample());
    await new Promise((r) => setTimeout(r, 10_000));
  } while (Date.now() < end);
  const first = samples[0], last = samples[samples.length - 1];
  const blocks = last.number - first.number;
  const secs = last.blockTs - first.blockTs;
  const drifts = samples.map((s) => s.wallTs - s.blockTs);
  writeProbe("F5-blocktime", {
    question: "Block time on diana, and drift of block.timestamp against wall clock",
    windowMinutes: minutes,
    sampleCount: samples.length,
    blocks,
    chainSeconds: secs,
    avgBlockTimeSeconds: blocks > 0 ? +(secs / blocks).toFixed(3) : null,
    driftSeconds: { min: Math.min(...drifts), max: Math.max(...drifts), mean: +(drifts.reduce((a, b) => a + b, 0) / drifts.length).toFixed(2) },
    samples,
  });
}
main().catch((e) => { console.error(e); process.exit(1); });
