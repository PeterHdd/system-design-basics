"use client";
import { useMemo, useState } from "react";
import { SimFrame, Slider, Seg, Readout, Chart, C } from "./ui";

type Strategy = "none" | "immediate" | "backoff" | "breaker";

/** Deterministic-ish simulation of 60 s: the dependency is down from t=10 s to t=25 s. */
function simulate(strategy: Strategy, rate: number, capacity: number, maxRetries: number) {
  const STEP = 0.1, T = 60, OUT_START = 10, OUT_END = 25;
  let seed = 42;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const retries = new Map<number, { n: number; attempt: number }[]>();
  const loadS: number[] = [], okS: number[] = [];
  let breaker: "closed" | "open" | "half" = "closed", openedAt = 0;
  const recent: boolean[] = [];
  let ok = 0, fail = 0, firstOk = -1, peak = 0;

  for (let step = 0; step < T / STEP; step++) {
    const now = step * STEP;
    const attempts: number[] = []; // attempt numbers
    for (let i = 0; i < rate * STEP; i++) attempts.push(0);
    for (const r of retries.get(step) ?? []) for (let i = 0; i < r.n; i++) attempts.push(r.attempt);
    retries.delete(step);

    if (strategy === "breaker" && breaker === "open" && now - openedAt > 3) breaker = "half";
    let okNow = 0;
    const down = now >= OUT_START && now < OUT_END;
    const callers = attempts.filter(() => {
      if (strategy !== "breaker") return true;
      if (breaker === "open") return false;
      if (breaker === "half") return rnd() < 0.1;
      return true;
    });
    const fastFailed = attempts.length - callers.length;
    const sent = callers.length;
    const successP = down ? 0 : sent <= capacity * STEP ? 0.99 : Math.pow((capacity * STEP) / sent, 2) * 0.5; // overload collapses goodput
    const budgetLeft = { n: Math.max(1, Math.round(rate * STEP * 0.2)) }; // retry budget: retries ≤ ~20% of traffic
    const schedule = (attempt: number) => {
      if (strategy === "none" || attempt >= maxRetries) return false;
      if (strategy !== "immediate") {
        if (budgetLeft.n <= 0) return false;
        budgetLeft.n--;
      }
      const delay = strategy === "immediate" ? STEP : rnd() * Math.min(8, 0.2 * 2 ** attempt);
      const at = step + Math.max(1, Math.round(delay / STEP));
      const list = retries.get(at) ?? [];
      list.push({ n: 1, attempt: attempt + 1 });
      retries.set(at, list);
      return true;
    };
    for (const a of callers) {
      if (rnd() < successP) { okNow++; ok++; recent.push(true); }
      else { recent.push(false); if (!schedule(a)) fail++; }
    }
    fail += fastFailed;
    while (recent.length > 60) recent.shift();
    if (strategy === "breaker") {
      const failRate = recent.filter((x) => !x).length / Math.max(1, recent.length);
      if (breaker === "closed" && recent.length >= 20 && failRate > 0.5) { breaker = "open"; openedAt = now; }
      if (breaker === "half") { if (okNow > 0 && failRate < 0.5) breaker = "closed"; else if (sent > 0 && okNow === 0) { breaker = "open"; openedAt = now; } }
    }
    if (now >= OUT_END && firstOk < 0 && sent > 0 && okNow / sent > 0.9) firstOk = now;
    peak = Math.max(peak, sent / STEP);
    if (step % 5 === 0) { loadS.push(Math.round(sent / STEP)); okS.push(Math.round(okNow / STEP)); }
  }
  return { loadS, okS, ok, fail, peak, recoverAfter: firstOk < 0 ? null : firstOk - OUT_END };
}

export function RetrySim() {
  const [strategy, setStrategy] = useState<Strategy>("immediate");
  const [rate, setRate] = useState(80);
  const [capacity, setCapacity] = useState(120);
  const [maxRetries, setMaxRetries] = useState(4);
  const r = useMemo(() => simulate(strategy, rate, capacity, maxRetries), [strategy, rate, capacity, maxRetries]);

  return (
    <SimFrame title="Retry storms & circuit breakers" hint="The dependency is down from 10 s to 25 s. Compare how long it takes to recover once it comes back.">
      <div className="row" style={{ marginBottom: 14 }}>
        <Seg value={strategy} onChange={setStrategy} options={[{ value: "none", label: "No retries" }, { value: "immediate", label: "Immediate retries" }, { value: "backoff", label: "Backoff + jitter + budget" }, { value: "breaker", label: "+ Circuit breaker" }]} />
      </div>
      <div className="controls">
        <Slider label="Client traffic" value={rate} min={20} max={200} step={10} onChange={setRate} format={(v) => `${v} req/s`} />
        <Slider label="Dependency capacity" value={capacity} min={50} max={300} step={10} onChange={setCapacity} format={(v) => `${v} req/s`} />
        <Slider label="Max retries" value={maxRetries} min={1} max={8} onChange={setMaxRetries} />
      </div>
      <Chart
        height={180}
        series={[
          { values: r.loadS, color: C.bad, label: "calls hitting dependency/s" },
          { values: r.okS, color: C.accent, label: "successful/s" },
          { values: r.loadS.map(() => capacity), color: C.faint, label: "capacity", dashed: true },
        ]}
        markers={[{ at: 20, label: "down" }, { at: 50, label: "back up" }]}
        xLabels={["0s", "15s", "30s", "45s", "60s"]}
      />
      <div className="readouts">
        <Readout label="Peak load" value={`${r.peak.toFixed(0)}/s`} tone={r.peak > capacity ? "bad" : "good"} />
        <Readout label="Recovered after outage" value={r.recoverAfter === null ? "never (60 s)" : `${r.recoverAfter.toFixed(1)} s`} tone={r.recoverAfter === null || r.recoverAfter > 5 ? "bad" : "good"} />
        <Readout label="Successful · failed" value={`${r.ok} · ${r.fail}`} />
      </div>
    </SimFrame>
  );
}
