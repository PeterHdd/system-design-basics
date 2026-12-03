"use client";
import { useState } from "react";
import { SimFrame, Slider, Seg, Readout, fmt } from "./ui";

const SIZES = [1e3, 1e4, 1e5, 1e6, 1e7, 5e7, 1e8, 1e9];
const label = (n: number) => (n >= 1e9 ? `${n / 1e9} billion` : n >= 1e6 ? `${n / 1e6} million` : fmt(n));
const FANOUT = 300; // keys per B-tree page

export function IndexSim() {
  const [si, setSi] = useState(5);
  const [mode, setMode] = useState<"scan" | "index">("scan");
  const [extra, setExtra] = useState(1);
  const rows = SIZES[si];
  const depth = Math.max(1, Math.ceil(Math.log(rows) / Math.log(FANOUT)));
  const scanMs = rows * 0.000084; // ~4.2 s for 50M rows
  const idxMs = depth * 0.15 + 0.1;
  const ms = mode === "scan" ? scanMs : idxMs;
  const writeMs = 0.05 * (1 + extra);
  return (
    <SimFrame title="Index lookup" hint="Find the 12 orders of customer 42. Without an index the database reads every row. With one it walks down a sorted tree.">
      <div className="controls">
        <Slider label="Rows in the table" value={si} min={0} max={SIZES.length - 1} onChange={setSi} format={(v) => label(SIZES[v])} />
        <div className="control">
          <label>Lookup</label>
          <Seg value={mode} onChange={setMode} options={[{ value: "scan", label: "No index (full scan)" }, { value: "index", label: "B-tree index" }]} />
        </div>
      </div>
      <svg viewBox="0 0 640 150" width="100%" style={{ display: "block", background: "var(--surface)", border: "1px solid var(--line)" }} role="img" aria-label={mode === "scan" ? `Reading all ${label(rows)} rows` : `Walking ${depth} levels of the index`}>
        {mode === "scan" ? (
          <>
            {Array.from({ length: 40 }, (_, i) => (
              <rect key={i} x={20 + i * 15} y={60} width={12} height={30} fill={i % 13 === 5 ? "var(--good)" : "var(--warn)"} opacity={0.85} />
            ))}
            <text x={320} y={40} fontSize={13} textAnchor="middle" fill="var(--heading)">
              Reading every row: {label(rows)} rows checked
            </text>
            <text x={320} y={118} fontSize={12} textAnchor="middle" fill="var(--muted)">
              (green = a match, orange = checked and thrown away)
            </text>
          </>
        ) : (
          Array.from({ length: depth }, (_, lvl) => {
            const n = Math.min(7, lvl * 3 + 1);
            const y = 18 + lvl * (110 / Math.max(1, depth));
            return (
              <g key={lvl}>
                {Array.from({ length: n }, (_, k) => {
                  const w = 56, x = 320 - (n * (w + 10)) / 2 + k * (w + 10);
                  const onPath = k === Math.floor(n / 2);
                  return <rect key={k} x={x} y={y} width={w} height={20} rx={3} fill={onPath ? "var(--good)" : "var(--soft-blue)"} stroke="var(--blue)" />;
                })}
                <text x={18} y={y + 14} fontSize={11} fill="var(--muted)">level {lvl + 1}</text>
              </g>
            );
          })
        )}
      </svg>
      <div className="readouts">
        <Readout label={mode === "scan" ? "Rows read" : "Index pages read"} value={mode === "scan" ? label(rows) : depth} tone={mode === "scan" && rows > 1e6 ? "bad" : "good"} />
        <Readout label="Query time" value={ms >= 1000 ? `${fmt(ms / 1000, 1)} s` : `${fmt(ms, ms < 10 ? 1 : 0)} ms`} tone={ms > 200 ? "bad" : "good"} />
        <Readout label="Speed-up from the index" value={`${fmt(scanMs / idxMs)}×`} />
      </div>
      <div className="controls" style={{ marginTop: 18, marginBottom: 0 }}>
        <Slider label="Indexes on the table" value={extra} min={0} max={8} onChange={setExtra} />
        <Readout label="Time per INSERT (every index is updated)" value={`${fmt(writeMs, 2)} ms`} tone={extra > 5 ? "warn" : undefined} />
      </div>
    </SimFrame>
  );
}
