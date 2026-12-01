"use client";
import { useRef, useState } from "react";
import { SimFrame, Slider, Seg, Readout, Chart, useInterval, C } from "./ui";

export function TokenBucketSim() {
  const [algo, setAlgo] = useState<"bucket" | "window">("bucket");
  const [rate, setRate] = useState(5);
  const [cap, setCap] = useState(10);
  const [traffic, setTraffic] = useState(3);
  const [view, setView] = useState({ tokens: 10, allowed: 0, rejected: 0, a: [] as number[], r: [] as number[] });

  const tokens = useRef(10);
  const t = useRef(0);
  const win = useRef({ id: 0, count: 0 });
  const sec = useRef({ a: 0, r: 0, ticks: 0 });
  const totals = useRef({ a: 0, r: 0 });

  function request(n: number) {
    for (let i = 0; i < n; i++) {
      let ok: boolean;
      if (algo === "bucket") {
        ok = tokens.current >= 1;
        if (ok) tokens.current -= 1;
      } else {
        const id = Math.floor(t.current / 10); // 10-second windows, limit = rate × 10
        if (id !== win.current.id) win.current = { id, count: 0 };
        ok = win.current.count < rate * 10;
        if (ok) win.current.count++;
      }
      if (ok) { sec.current.a++; totals.current.a++; } else { sec.current.r++; totals.current.r++; }
    }
  }

  useInterval(() => {
    const STEP = 0.1;
    t.current += STEP;
    tokens.current = Math.min(cap, tokens.current + rate * STEP);
    const n = traffic * STEP;
    request(Math.floor(n) + (Math.random() < n % 1 ? 1 : 0));
    sec.current.ticks++;
    const flush = sec.current.ticks >= 5;
    const snap = { a: sec.current.a * 2, r: sec.current.r * 2 };
    setView((v) => ({
      tokens: tokens.current,
      allowed: totals.current.a,
      rejected: totals.current.r,
      a: flush ? [...v.a, snap.a].slice(-60) : v.a,
      r: flush ? [...v.r, snap.r].slice(-60) : v.r,
    }));
    if (flush) sec.current = { a: 0, r: 0, ticks: 0 };
  }, 100);

  const windowLeft = 10 - (t.current % 10);

  return (
    <SimFrame title="Rate limiter" hint="Steady traffic under the limit always passes. Fire a burst and see the bucket absorb it up to its capacity, then reject. Compare a fixed window, especially near the window edge.">
      <div className="row" style={{ marginBottom: 14 }}>
        <Seg value={algo} onChange={setAlgo} options={[{ value: "bucket", label: "Token bucket" }, { value: "window", label: "Fixed window (10 s)" }]} />
      </div>
      <div className="controls">
        <Slider label="Limit (refill rate)" value={rate} min={1} max={20} onChange={setRate} format={(v) => `${v}/s`} />
        {algo === "bucket" && <Slider label="Bucket capacity (burst)" value={cap} min={1} max={50} onChange={setCap} />}
        <Slider label="Background traffic" value={traffic} min={0} max={30} onChange={setTraffic} format={(v) => `${v}/s`} />
      </div>
      {algo === "bucket" ? (
        <div style={{ marginBottom: 12 }}>
          <div className="muted" style={{ fontSize: 13, marginBottom: 4 }}>
            Tokens: <span className="mono">{view.tokens.toFixed(1)} / {cap}</span>
          </div>
          <div className="bar" style={{ height: 14 }}>
            <div style={{ width: `${(view.tokens / cap) * 100}%`, transition: "width .1s" }} />
          </div>
        </div>
      ) : (
        <div className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
          This window: <span className="mono">{win.current.count} / {rate * 10}</span> · resets in <span className="mono">{windowLeft.toFixed(1)} s</span>
        </div>
      )}
      <div className="row" style={{ marginBottom: 12 }}>
        <button className="btn btn-sm" onClick={() => request(1)}>Send 1</button>
        <button className="btn btn-sm" onClick={() => request(25)}>Burst 25</button>
        <button className="btn btn-sm" onClick={() => request(100)}>Burst 100</button>
      </div>
      <Chart series={[{ values: view.a, color: C.accent, label: "allowed/s" }, { values: view.r, color: C.bad, label: "rejected (429)/s" }]} height={150} />
      <div className="readouts">
        <Readout label="Allowed" value={view.allowed} tone="good" />
        <Readout label="Rejected (429)" value={view.rejected} tone={view.rejected ? "bad" : undefined} />
      </div>
    </SimFrame>
  );
}
