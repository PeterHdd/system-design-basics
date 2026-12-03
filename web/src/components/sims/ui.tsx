"use client";
import { useEffect, useId, useRef } from "react";

export function SimFrame({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="sim">
      <div className="sim-head">
        <span className="sim-badge">interactive</span>
        <h3>{title}</h3>
      </div>
      <div className="sim-body">
        {hint && <p className="sim-hint">{hint}</p>}
        {children}
      </div>
    </section>
  );
}

export function Slider({
  label, value, min, max, step = 1, onChange, format = (v) => String(v),
}: {
  label: string; value: number; min: number; max: number; step?: number;
  onChange: (v: number) => void; format?: (v: number) => string;
}) {
  const id = useId();
  return (
    <div className="control">
      <label htmlFor={id}>
        {label} <b>{format(value)}</b>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} className={o.value === value ? "on" : ""} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Readout({ label, value, tone }: { label: string; value: React.ReactNode; tone?: "good" | "bad" | "warn" }) {
  return (
    <div className="readout">
      <span>{label}</span>
      <b className={tone}>{value}</b>
    </div>
  );
}

export function useInterval(fn: () => void, ms: number | null) {
  const saved = useRef(fn);
  saved.current = fn;
  useEffect(() => {
    if (ms === null) return;
    const id = setInterval(() => saved.current(), ms);
    return () => clearInterval(id);
  }, [ms]);
}

type Series = { values: number[]; color: string; label: string; dashed?: boolean; step?: boolean };

/** Tiny dependency-free line chart. */
export function Chart({
  series, height = 160, max, xLabels, yLabel, markers = [],
}: {
  series: Series[]; height?: number; max?: number; xLabels?: string[]; yLabel?: string;
  markers?: { at: number; label: string }[];
}) {
  const W = 640, H = height, P = { l: 36, r: 10, t: 10, b: xLabels ? 22 : 8 };
  const n = Math.max(...series.map((s) => s.values.length), 2);
  const top = max ?? Math.max(1, ...series.flatMap((s) => s.values)) * 1.1;
  const x = (i: number) => P.l + (i / (n - 1)) * (W - P.l - P.r);
  const y = (v: number) => P.t + (1 - Math.min(v, top) / top) * (H - P.t - P.b);
  const path = (s: Series) =>
    s.values
      .map((v, i) => {
        if (!s.step || i === 0) return `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
        return `L${x(i).toFixed(1)},${y(s.values[i - 1]).toFixed(1)} L${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      })
      .join(" ");
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", background: "var(--bg)", borderRadius: 10, border: "1px solid var(--border)" }}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={P.l} x2={W - P.r} y1={y(top * f)} y2={y(top * f)} stroke="var(--line)" />
            <text x={P.l - 6} y={y(top * f) + 4} fontSize="10" fill="var(--muted)" textAnchor="end">
              {top < 10 ? (top * f).toFixed(1) : Math.round(top * f)}
            </text>
          </g>
        ))}
        {markers.map((m) => (
          <g key={m.label}>
            <line x1={x(m.at)} x2={x(m.at)} y1={P.t} y2={H - P.b} stroke="var(--warn)" strokeDasharray="3 3" />
            <text x={x(m.at) + 4} y={P.t + 10} fontSize="10" fill="var(--warn)">{m.label}</text>
          </g>
        ))}
        {series.map((s) => (
          <path key={s.label} d={path(s)} fill="none" stroke={s.color} strokeWidth="2" strokeDasharray={s.dashed ? "5 4" : undefined} strokeLinejoin="round" />
        ))}
        {xLabels?.map((l, i) => (
          <text key={i} x={x((i / (xLabels.length - 1)) * (n - 1))} y={H - 6} fontSize="10" fill="var(--muted)" textAnchor="middle">
            {l}
          </text>
        ))}
        {yLabel && (
          <text x={P.l + 4} y={P.t + 10} fontSize="10" fill="var(--muted)">{yLabel}</text>
        )}
      </svg>
      <div className="row" style={{ gap: 16, marginTop: 6, fontSize: 12, color: "var(--muted)" }}>
        {series.map((s) => (
          <span key={s.label} className="row" style={{ gap: 6 }}>
            <span style={{ width: 14, height: 0, borderTop: `2px ${s.dashed ? "dashed" : "solid"} ${s.color}`, display: "inline-block" }} />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export const C = { accent: "var(--good)", blue: "var(--blue)", warn: "var(--warn)", bad: "var(--bad)", muted: "var(--muted)", faint: "var(--faint)" };
export const fmt = (n: number, d = 0) => n.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
