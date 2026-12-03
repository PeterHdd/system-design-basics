"use client";
import { useMemo, useState } from "react";
import { SimFrame, Slider, Readout, fmt } from "./ui";

const N = 200;
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

export function PercentileSim() {
  const [slowPct, setSlowPct] = useState(3);
  const [slowMs, setSlowMs] = useState(2000);
  const [calls, setCalls] = useState(20);
  const [seed, setSeed] = useState(7);

  const sorted = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: N }, () => (r() * 100 < slowPct ? slowMs * (0.7 + r() * 0.6) : 60 + r() * 140)).sort((a, b) => a - b);
  }, [slowPct, slowMs, seed]);
  const p = (q: number) => sorted[Math.min(N - 1, Math.ceil(q * N) - 1)];
  const avg = sorted.reduce((s, v) => s + v, 0) / N;
  const max = Math.max(...sorted);
  const W = 640, H = 200, B = 22;
  const y = (v: number) => H - B - (v / max) * (H - B - 14);
  const bw = W / N;
  const marks = [["p50", 0.5], ["p95", 0.95], ["p99", 0.99]] as const;
  const pageHit = 1 - Math.pow(0.99, calls);

  return (
    <SimFrame title="Percentiles: line the requests up" hint="200 requests, sorted from fastest (left) to slowest (right). Add a few slow ones and watch the average barely move while p99 jumps.">
      <div className="controls">
        <Slider label="Slow requests" value={slowPct} min={0} max={20} onChange={setSlowPct} format={(v) => `${v}%`} />
        <Slider label="How slow they are" value={slowMs} min={400} max={5000} step={100} onChange={setSlowMs} format={(v) => `${fmt(v)} ms`} />
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", background: "var(--surface)", border: "1px solid var(--line)" }} role="img" aria-label={`Average ${fmt(avg)} ms, p50 ${fmt(p(0.5))} ms, p95 ${fmt(p(0.95))} ms, p99 ${fmt(p(0.99))} ms`}>
        {sorted.map((v, i) => (
          <rect key={i} x={i * bw} y={y(v)} width={Math.max(1, bw - 0.6)} height={H - B - y(v)} fill={v > 400 ? "var(--warn)" : "var(--blue)"} />
        ))}
        <line x1={0} x2={W} y1={y(avg)} y2={y(avg)} stroke="var(--bad)" strokeDasharray="5 4" />
        <text x={6} y={y(avg) - 5} fontSize={11.5} fill="var(--bad)">average {fmt(avg)} ms</text>
        {marks.map(([name, q]) => {
          const x = (Math.ceil(q * N) - 0.5) * bw;
          return (
            <g key={name}>
              <line x1={x} x2={x} y1={10} y2={H - B} stroke="var(--heading)" strokeWidth={1} />
              <text x={x - 4} y={H - 6} fontSize={11.5} fontWeight={700} textAnchor="end" fill="var(--heading)">{name}</text>
            </g>
          );
        })}
      </svg>
      <div className="readouts">
        <Readout label="Average" value={`${fmt(avg)} ms`} />
        <Readout label="p50 (half are faster)" value={`${fmt(p(0.5))} ms`} />
        <Readout label="p95" value={`${fmt(p(0.95))} ms`} tone={p(0.95) > 400 ? "warn" : undefined} />
        <Readout label="p99 (1 in 100 is slower)" value={`${fmt(p(0.99))} ms`} tone={p(0.99) > 400 ? "bad" : "good"} />
      </div>
      <div className="controls" style={{ marginTop: 18, marginBottom: 0 }}>
        <Slider label="API calls one page makes" value={calls} min={1} max={50} onChange={setCalls} />
        <Readout label="Chance a page load includes a p99-slow call" value={`${fmt(pageHit * 100)}%`} tone={pageHit > 0.15 ? "bad" : undefined} />
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn btn-sm" onClick={() => setSeed((s) => s + 1)}>New random requests</button>
      </div>
    </SimFrame>
  );
}
