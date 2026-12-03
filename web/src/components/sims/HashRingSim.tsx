"use client";
import { useMemo, useRef, useState } from "react";
import { SimFrame, Seg, Readout } from "./ui";

const COLORS = ["var(--good)", "var(--blue)", "var(--warn)", "var(--purple)", "var(--bad)", "var(--teal)", "#ca8a04", "#db2777"];
const KEYS = Array.from({ length: 160 }, (_, i) => `user:${i}`);

function hash(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296; // 0..1 around the ring
}

function assign(nodes: number[], mode: "mod" | "ring", vnodes: number) {
  if (mode === "mod") return KEYS.map((k) => nodes[Math.floor(hash(k) * 1e9) % nodes.length]);
  const points = nodes.flatMap((n) => Array.from({ length: vnodes }, (_, v) => ({ pos: hash(`node${n}#${v}`), n }))).sort((a, b) => a.pos - b.pos);
  return KEYS.map((k) => {
    const p = hash(k);
    return (points.find((pt) => pt.pos >= p) ?? points[0]).n;
  });
}

export function HashRingSim() {
  const [mode, setMode] = useState<"mod" | "ring">("ring");
  const [vnodes, setVnodes] = useState(1);
  const [nodes, setNodes] = useState([0, 1, 2, 3]);
  const prev = useRef<number[] | null>(null);
  const [moved, setMoved] = useState<Set<number>>(new Set());

  const owners = useMemo(() => assign(nodes, mode, vnodes), [nodes, mode, vnodes]);

  function change(nextNodes: number[]) {
    const before = assign(nodes, mode, vnodes);
    const after = assign(nextNodes, mode, vnodes);
    setMoved(new Set(after.map((o, i) => (o !== before[i] ? i : -1)).filter((i) => i >= 0)));
    prev.current = before;
    setNodes(nextNodes);
  }

  const counts = nodes.map((n) => owners.filter((o) => o === n).length);
  const ideal = KEYS.length / nodes.length;
  const imbalance = Math.max(...counts) / ideal;

  const R = 110, cx = 130, cy = 130;
  const pt = (f: number, r = R) => [cx + r * Math.sin(f * 2 * Math.PI), cy - r * Math.cos(f * 2 * Math.PI)];

  return (
    <SimFrame title="Sharding: modulo vs consistent hashing" hint="Add or remove a shard and count how many keys have to move (outlined). Then try virtual nodes.">
      <div className="row" style={{ marginBottom: 14 }}>
        <Seg value={mode} onChange={(m) => { setMode(m); setMoved(new Set()); }} options={[{ value: "mod", label: "hash % N" }, { value: "ring", label: "Consistent hash ring" }]} />
        {mode === "ring" && (
          <Seg value={String(vnodes)} onChange={(v) => { setVnodes(Number(v)); setMoved(new Set()); }} options={[{ value: "1", label: "1 point / node" }, { value: "40", label: "40 virtual nodes" }]} />
        )}
        <button className="btn btn-sm" disabled={nodes.length >= 8} onClick={() => change([...nodes, Math.max(...nodes) + 1])}>+ Add shard</button>
        <button className="btn btn-sm" disabled={nodes.length <= 2} onClick={() => change(nodes.slice(0, -1))}>− Remove shard</button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: mode === "ring" ? "260px 1fr" : "1fr", gap: 18, alignItems: "center" }}>
        {mode === "ring" && (
          <svg viewBox="0 0 260 260" width="100%" style={{ maxWidth: 260 }}>
            <circle cx={cx} cy={cy} r={R} fill="none" stroke="var(--line)" strokeWidth="10" />
            {KEYS.map((k, i) => {
              const [x, y] = pt(hash(k), R);
              return <circle key={k} cx={x} cy={y} r={2.4} fill={COLORS[owners[i] % 8]} opacity={0.9} />;
            })}
            {nodes.flatMap((n) =>
              Array.from({ length: vnodes }, (_, v) => {
                const [x, y] = pt(hash(`node${n}#${v}`), R);
                return <circle key={`${n}-${v}`} cx={x} cy={y} r={vnodes > 1 ? 3.5 : 8} fill={COLORS[n % 8]} stroke="var(--surface)" strokeWidth="2" />;
              }),
            )}
            <text x={cx} y={cy + 4} textAnchor="middle" fontSize="11" fill="var(--muted)">keys → next node clockwise</text>
          </svg>
        )}
        <div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(20, 1fr)", gap: 3 }}>
            {owners.map((o, i) => (
              <div key={i} title={KEYS[i]} style={{ aspectRatio: "1", borderRadius: 3, background: COLORS[o % 8], opacity: moved.size && !moved.has(i) ? 0.35 : 1, outline: moved.has(i) ? "2px solid #fff" : "none", outlineOffset: -1 }} />
            ))}
          </div>
          <div className="row" style={{ marginTop: 10, fontSize: 12 }}>
            {nodes.map((n, k) => (
              <span key={n} className="row" style={{ gap: 5 }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: COLORS[n % 8], display: "inline-block" }} />
                shard {n + 1}: {counts[k]}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="readouts">
        <Readout label="Keys moved by last change" value={moved.size ? `${Math.round((moved.size / KEYS.length) * 100)}%` : "—"} tone={moved.size / KEYS.length > 0.5 ? "bad" : moved.size ? "good" : undefined} />
        <Readout label="Shards" value={nodes.length} />
        <Readout label="Busiest shard vs ideal" value={`${imbalance.toFixed(2)}×`} tone={imbalance > 1.6 ? "warn" : "good"} />
      </div>
    </SimFrame>
  );
}
