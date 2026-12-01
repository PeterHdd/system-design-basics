"use client";
import { useRef, useState } from "react";
import { SimFrame, Slider, Seg, Readout, Chart, useInterval, C, fmt } from "./ui";

const KEYS = 500;
const DB_TIME = 0.2; // seconds per DB query
const STEP = 0.05; // simulated seconds per tick
// Zipf-like popularity: key 0 is the hottest
const weights = Array.from({ length: KEYS }, (_, i) => 1 / Math.pow(i + 1, 1.1));
const cum = weights.reduce<number[]>((a, w) => [...a, (a[a.length - 1] ?? 0) + w], []);
const pick = () => {
  const r = Math.random() * cum[cum.length - 1];
  let lo = 0, hi = cum.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < r) lo = m + 1; else hi = m; }
  return lo;
};

type Entry = { expires: number; used: number };

export function CacheSim() {
  const [rate, setRate] = useState(400);
  const [ttl, setTtl] = useState(10);
  const [size, setSize] = useState(100);
  const [jitter, setJitter] = useState(false);
  const [single, setSingle] = useState(false);
  const [running, setRunning] = useState(true);
  const [series, setSeries] = useState<{ db: number[]; hit: number[] }>({ db: [], hit: [] });
  const [totals, setTotals] = useState({ req: 0, hit: 0, db: 0, peak: 0 });

  const t = useRef(0);
  const cache = useRef(new Map<number, Entry>());
  const inflight = useRef(new Map<number, number>()); // key -> finish time
  const win = useRef({ req: 0, hit: 0, db: 0, ticks: 0 });

  useInterval(
    () => {
      t.current += STEP;
      const now = t.current;
      for (const [k, done] of inflight.current) {
        if (done <= now) {
          inflight.current.delete(k);
          const life = jitter ? ttl * (0.8 + Math.random() * 0.4) : ttl;
          cache.current.set(k, { expires: now + life, used: now });
          if (cache.current.size > size) {
            let lru = -1, oldest = Infinity;
            for (const [kk, e] of cache.current) if (e.used < oldest) { oldest = e.used; lru = kk; }
            cache.current.delete(lru);
          }
        }
      }
      const n = Math.round(rate * STEP);
      let hits = 0, db = 0;
      for (let i = 0; i < n; i++) {
        const k = pick();
        const e = cache.current.get(k);
        if (e && e.expires > now) { e.used = now; hits++; continue; }
        if (single && inflight.current.has(k)) continue; // wait for the in-flight load
        db++;
        if (!inflight.current.has(k)) inflight.current.set(k, now + DB_TIME);
      }
      const w = win.current;
      w.req += n; w.hit += hits; w.db += db; w.ticks++;
      if (w.ticks === 10) {
        const dbPerSec = w.db / (STEP * 10);
        setSeries((s) => ({ db: [...s.db, dbPerSec].slice(-80), hit: [...s.hit, (w.hit / Math.max(1, w.req)) * 100].slice(-80) }));
        setTotals((x) => ({ req: x.req + w.req, hit: x.hit + w.hit, db: x.db + w.db, peak: Math.max(x.peak, dbPerSec) }));
        win.current = { req: 0, hit: 0, db: 0, ticks: 0 };
      }
    },
    running ? 50 : null,
  );

  const flush = () => cache.current.clear();
  const expireHot = () => [0, 1, 2].forEach((k) => cache.current.delete(k));
  const reset = () => { flush(); inflight.current.clear(); setSeries({ db: [], hit: [] }); setTotals({ req: 0, hit: 0, db: 0, peak: 0 }); };

  const lastDb = series.db[series.db.length - 1] ?? 0;
  const hitRate = totals.req ? (totals.hit / totals.req) * 100 : 0;

  return (
    <SimFrame title="Cache-aside under load" hint="500 keys, a few very hot ones. Each DB query takes 200 ms. Flush the cache (like a deploy) or expire the hottest keys and watch the DB spike. Then turn on single-flight.">
      <div className="controls">
        <Slider label="Traffic" value={rate} min={50} max={1500} step={50} onChange={setRate} format={(v) => `${v} req/s`} />
        <Slider label="TTL" value={ttl} min={1} max={60} onChange={setTtl} format={(v) => `${v} s`} />
        <Slider label="Cache size" value={size} min={10} max={500} step={10} onChange={setSize} format={(v) => `${v} keys`} />
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        <Seg value={jitter ? "on" : "off"} onChange={(v) => setJitter(v === "on")} options={[{ value: "off", label: "Fixed TTL" }, { value: "on", label: "Jittered TTL ±20%" }]} />
        <Seg value={single ? "on" : "off"} onChange={(v) => setSingle(v === "on")} options={[{ value: "off", label: "Naive" }, { value: "on", label: "Single-flight" }]} />
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        <button className="btn btn-sm" onClick={expireHot}>Expire hottest keys</button>
        <button className="btn btn-sm" onClick={flush}>Flush cache (deploy)</button>
        <button className="btn btn-sm" onClick={() => setRunning((r) => !r)}>{running ? "Pause" : "Run"}</button>
        <button className="btn btn-sm" onClick={reset}>Reset</button>
      </div>
      <Chart series={[{ values: series.db, color: C.bad, label: "DB queries/s" }, { values: series.hit, color: C.accent, label: "hit rate %", dashed: true }]} height={170} />
      <div className="readouts">
        <Readout label="Hit rate" value={`${hitRate.toFixed(1)}%`} tone={hitRate > 90 ? "good" : hitRate > 70 ? "warn" : "bad"} />
        <Readout label="DB load now" value={`${fmt(lastDb)}/s`} tone={lastDb > 150 ? "bad" : undefined} />
        <Readout label="Peak DB load" value={`${fmt(totals.peak)}/s`} />
      </div>
    </SimFrame>
  );
}
