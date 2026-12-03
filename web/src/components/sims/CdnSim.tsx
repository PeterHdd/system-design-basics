"use client";
import { useState } from "react";
import { SimFrame, Seg, Readout, fmt } from "./ui";

const ORIGIN = { name: "Frankfurt (origin)", lat: 50.1, lon: 8.7 };
const CITIES = [
  { name: "London", lat: 51.5, lon: -0.1, rtt: 15, left: true },
  { name: "New York", lat: 40.7, lon: -74, rtt: 90 },
  { name: "São Paulo", lat: -23.5, lon: -46.6, rtt: 200 },
  { name: "Tokyo", lat: 35.7, lon: 139.7, rtt: 250 },
  { name: "Sydney", lat: -33.9, lon: 151.2, rtt: 290 },
];
const EDGE_RTT = 12;
const W = 640, H = 300;
const px = (lon: number) => ((lon + 180) / 360) * W;
const py = (lat: number) => ((80 - lat) / 140) * H;

export function CdnSim() {
  const [cdn, setCdn] = useState<"off" | "on">("off");
  const [cached, setCached] = useState<Set<string>>(new Set());
  const [last, setLast] = useState<Record<string, { ms: number; hit: boolean | null }>>({});
  const [originHits, setOriginHits] = useState(0);

  function round() {
    const next = new Set(cached);
    const res: typeof last = {};
    let origin = 0;
    for (const c of CITIES) {
      if (cdn === "off") {
        res[c.name] = { ms: c.rtt * 3, hit: null }; // TCP + TLS + request, all the way to Frankfurt
        origin++;
      } else if (next.has(c.name)) {
        res[c.name] = { ms: EDGE_RTT * 3, hit: true };
      } else {
        res[c.name] = { ms: EDGE_RTT * 3 + c.rtt, hit: false }; // edge fetches once from the origin
        next.add(c.name);
        origin++;
      }
    }
    setCached(next);
    setLast(res);
    setOriginHits((n) => n + origin);
  }

  const vals = Object.values(last);
  const avg = vals.length ? vals.reduce((s, v) => s + v.ms, 0) / vals.length : 0;
  return (
    <SimFrame title="CDN: answer from nearby" hint="Each city asks for logo.png. Without a CDN every request travels to Frankfurt. With one, a nearby edge answers, fetching from Frankfurt only the first time.">
      <div className="row" style={{ marginBottom: 12 }}>
        <Seg value={cdn} onChange={(v) => { setCdn(v); setLast({}); }} options={[{ value: "off", label: "No CDN" }, { value: "on", label: "CDN on" }]} />
        <button className="btn btn-sm btn-primary" onClick={round}>Request from every city</button>
        <button className="btn btn-sm" onClick={() => { setCached(new Set()); setLast({}); }} disabled={cdn === "off"}>Purge CDN</button>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", background: "var(--surface-2)", border: "1px solid var(--line)" }} role="img" aria-label="World map of request latency">
        {[-60, -30, 0, 30, 60].map((l) => <line key={l} x1={0} x2={W} y1={py(l)} y2={py(l)} stroke="var(--line)" />)}
        {[-120, -60, 0, 60, 120].map((l) => <line key={l} y1={0} y2={H} x1={px(l)} x2={px(l)} stroke="var(--line)" />)}
        {CITIES.map((c) => {
          const r = last[c.name];
          const toOrigin = cdn === "off" || r?.hit === false;
          return (
            <g key={c.name}>
              {r && toOrigin && <line x1={px(c.lon)} y1={py(c.lat)} x2={px(ORIGIN.lon)} y2={py(ORIGIN.lat)} stroke={cdn === "off" ? "var(--bad)" : "var(--warn)"} strokeWidth={1.6} strokeDasharray={cdn === "on" ? "4 3" : undefined} />}
              {cdn === "on" && <rect x={px(c.lon) + 7} y={py(c.lat) - 15} width={9} height={9} fill={cached.has(c.name) ? "var(--good)" : "var(--surface)"} stroke="var(--good)" />}
              <circle cx={px(c.lon)} cy={py(c.lat)} r={5} fill="var(--blue)" />
              <text x={px(c.lon) - ("left" in c ? 12 : 0)} y={py(c.lat) + ("left" in c ? 4 : 18)} fontSize={11.5} textAnchor={"left" in c ? "end" : "middle"} fill="var(--heading)">{c.name}</text>
              {r && <text x={px(c.lon) - ("left" in c ? 12 : 0)} y={py(c.lat) + ("left" in c ? 18 : 32)} fontSize={11.5} fontWeight={700} textAnchor={"left" in c ? "end" : "middle"} fill={r.ms > 300 ? "var(--bad)" : "var(--good)"}>{r.ms} ms{r.hit === true ? " (hit)" : r.hit === false ? " (miss)" : ""}</text>}
            </g>
          );
        })}
        <rect x={px(ORIGIN.lon) - 6} y={py(ORIGIN.lat) - 6} width={12} height={12} fill="var(--bad)" />
        <text x={px(ORIGIN.lon) + 10} y={py(ORIGIN.lat) - 8} fontSize={11.5} fill="var(--heading)">{ORIGIN.name}</text>
      </svg>
      <div className="readouts">
        <Readout label="Average wait this round" value={vals.length ? `${fmt(avg)} ms` : "–"} tone={avg > 300 ? "bad" : vals.length ? "good" : undefined} />
        <Readout label="Requests that reached Frankfurt" value={originHits} />
        <Readout label="Edge cache" value={cdn === "on" ? `${cached.size}/5 cities warm` : "off"} />
      </div>
    </SimFrame>
  );
}
