"use client";
import { useState } from "react";
import { SimFrame, Slider, Seg, Readout, C } from "./ui";

const places = [
  { value: "same", label: "Same city", rtt: 5 },
  { value: "eu", label: "Berlin → London", rtt: 20 },
  { value: "us", label: "Berlin → New York", rtt: 90 },
  { value: "au", label: "Berlin → Sydney", rtt: 280 },
] as const;
type Place = (typeof places)[number]["value"];

export function LatencySim() {
  const [place, setPlace] = useState<Place>("us");
  const [server, setServer] = useState(30);
  const [conn, setConn] = useState<"new" | "reuse">("new");
  const [edge, setEdge] = useState(false);

  const rtt = places.find((p) => p.value === place)!.rtt;
  const handshakeRtt = edge ? 10 : rtt; // TLS terminates at a nearby CDN edge
  const fresh = conn === "new";
  const steps = [
    { label: "DNS", ms: fresh ? 20 : 0, color: C.faint },
    { label: "TCP", ms: fresh ? handshakeRtt : 0, color: C.blue },
    { label: "TLS", ms: fresh ? handshakeRtt : 0, color: C.warn },
    { label: "Request ⇄", ms: rtt, color: C.accent },
    { label: "Server", ms: server, color: "var(--purple)" },
  ].filter((s) => s.ms > 0);
  const total = steps.reduce((a, s) => a + s.ms, 0);

  return (
    <SimFrame title="Where does request latency go?" hint="Change the distance and the connection type. The server time is often the smallest part.">
      <div className="row" style={{ marginBottom: 14 }}>
        <Seg value={place} onChange={setPlace} options={places.map((p) => ({ value: p.value, label: p.label }))} />
      </div>
      <div className="controls">
        <Slider label="Server processing" value={server} min={5} max={500} step={5} onChange={setServer} format={(v) => `${v} ms`} />
        <div className="control">
          <label>Connection</label>
          <Seg value={conn} onChange={setConn} options={[{ value: "new", label: "New (handshakes)" }, { value: "reuse", label: "Reused (keep-alive)" }]} />
        </div>
        <div className="control">
          <label>TLS at a CDN edge</label>
          <Seg value={edge ? "on" : "off"} onChange={(v) => setEdge(v === "on")} options={[{ value: "off", label: "Off" }, { value: "on", label: "On" }]} />
        </div>
      </div>
      <div style={{ display: "flex", height: 34, borderRadius: 8, overflow: "hidden", border: "1px solid var(--border)" }}>
        {steps.map((s) => (
          <div key={s.label} title={`${s.label}: ${s.ms} ms`} style={{ width: `${(s.ms / total) * 100}%`, background: s.color, color: "var(--bg)", fontSize: 12, fontFamily: "var(--mono)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", whiteSpace: "nowrap", transition: "width .25s" }}>
            {s.ms / total > 0.09 ? `${s.label} ${s.ms}` : ""}
          </div>
        ))}
      </div>
      <div className="readouts">
        <Readout label="Total time" value={`${total} ms`} tone={total > 600 ? "bad" : total > 250 ? "warn" : "good"} />
        <Readout label="Round trip (RTT)" value={`${rtt} ms`} />
        <Readout label="Server share" value={`${Math.round((server / total) * 100)}%`} />
      </div>
    </SimFrame>
  );
}
