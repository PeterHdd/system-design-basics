"use client";
import { useMemo, useState } from "react";
import { SimFrame, Seg, Readout, fmt } from "./ui";

const W = 640, H = 400, DRIVERS = 400;
const GRIDS = { coarse: [4, 3], medium: [8, 5], fine: [16, 10] } as const;
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

export function GeoSim() {
  const [grid, setGrid] = useState<keyof typeof GRIDS>("fine");
  const [rider, setRider] = useState({ x: 300, y: 210 });
  const drivers = useMemo(() => {
    const r = rng(42);
    // clustered like a real city: denser in the middle
    return Array.from({ length: DRIVERS }, () => {
      const c = r() < 0.4;
      return { x: c ? 320 + (r() - 0.5) * 300 : r() * W, y: c ? 200 + (r() - 0.5) * 200 : r() * H };
    });
  }, []);
  const [cols, rows] = GRIDS[grid];
  const cw = W / cols, ch = H / rows;
  const cell = (p: { x: number; y: number }) => [Math.min(cols - 1, Math.floor(p.x / cw)), Math.min(rows - 1, Math.floor(p.y / ch))];
  const [rc, rr] = cell(rider);
  const near = (c: number, r: number) => Math.abs(c - rc) <= 1 && Math.abs(r - rr) <= 1;
  const cands = drivers.filter((d) => {
    const [c, r] = cell(d);
    return near(c, r);
  });
  const dist = (d: { x: number; y: number }) => Math.hypot(d.x - rider.x, d.y - rider.y);
  const best = cands.length ? cands.reduce((a, b) => (dist(a) < dist(b) ? a : b)) : null;

  return (
    <SimFrame title="Finding nearby drivers" hint="Click the map to move the rider. Instead of checking every driver, the geo index only looks at the rider's cell and the 8 cells around it.">
      <div className="row" style={{ marginBottom: 12 }}>
        <Seg value={grid} onChange={setGrid} options={[{ value: "coarse", label: "Big cells" }, { value: "medium", label: "Medium" }, { value: "fine", label: "Small cells" }]} />
        <button className="btn btn-sm" onClick={() => setRider({ x: 40 + Math.random() * (W - 80), y: 40 + Math.random() * (H - 80) })}>Move rider</button>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        style={{ display: "block", background: "var(--surface-2)", border: "1px solid var(--line)", cursor: "crosshair" }}
        role="img"
        aria-label={`Geo index checks ${cands.length} of ${DRIVERS} drivers`}
        onClick={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          setRider({ x: ((e.clientX - b.left) / b.width) * W, y: ((e.clientY - b.top) / b.height) * H });
        }}
      >
        {Array.from({ length: cols * rows }, (_, i) => {
          const c = i % cols, r = Math.floor(i / cols);
          return <rect key={i} x={c * cw} y={r * ch} width={cw} height={ch} fill={near(c, r) ? "var(--soft-blue)" : "none"} stroke="var(--line)" />;
        })}
        {drivers.map((d, i) => {
          const [c, r] = cell(d);
          const isBest = d === best;
          return <circle key={i} cx={d.x} cy={d.y} r={isBest ? 6 : 2.6} fill={isBest ? "var(--good)" : near(c, r) ? "var(--blue)" : "var(--faint)"} stroke={isBest ? "var(--surface)" : "none"} strokeWidth={2} />;
        })}
        {best && <line x1={rider.x} y1={rider.y} x2={best.x} y2={best.y} stroke="var(--good)" strokeWidth={2} />}
        <circle cx={rider.x} cy={rider.y} r={8} fill="var(--bad)" stroke="var(--surface)" strokeWidth={2} />
      </svg>
      <div className="readouts">
        <Readout label="Drivers checked without an index" value={DRIVERS} tone="bad" />
        <Readout label="Drivers checked with the geo index" value={cands.length} tone="good" />
        <Readout label="Work saved" value={`${fmt(100 - (cands.length / DRIVERS) * 100)}%`} />
        <Readout label="Nearest driver" value={best ? `${fmt(dist(best) * 10)} m` : "none nearby"} tone={best ? undefined : "warn"} />
      </div>
    </SimFrame>
  );
}
