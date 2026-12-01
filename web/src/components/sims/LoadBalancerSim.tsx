"use client";
import { useRef, useState } from "react";
import { SimFrame, Slider, Seg, Readout, useInterval, fmt } from "./ui";

type Server = { id: number; up: boolean; healthy: boolean; downSince: number | null; active: number[]; served: number; errors: number };
const TICK = 100; // ms of real time = 100 ms simulated
const HEALTH_DELAY = 2000; // health check notices a dead server after ~2 s

export function LoadBalancerSim() {
  const [algo, setAlgo] = useState<"rr" | "lc">("rr");
  const [mix, setMix] = useState<"uniform" | "mixed">("mixed");
  const [rate, setRate] = useState(30);
  const [running, setRunning] = useState(true);
  const [servers, setServers] = useState<Server[]>(() =>
    [0, 1, 2, 3].map((id) => ({ id, up: true, healthy: true, downSince: null, active: [], served: 0, errors: 0 })),
  );
  const rr = useRef(0);
  const now = useRef(0);

  useInterval(
    () => {
      now.current += TICK;
      const t = now.current;
      setServers((prev) => {
        const next = prev.map((s) => ({
          ...s,
          active: s.active.filter((end) => end > t),
          healthy: s.up || (s.downSince !== null && t - s.downSince < HEALTH_DELAY),
        }));
        let arrivals = (rate * TICK) / 1000;
        const count = Math.floor(arrivals) + (Math.random() < arrivals % 1 ? 1 : 0);
        for (let i = 0; i < count; i++) {
          const pool = next.filter((s) => s.healthy);
          if (!pool.length) break;
          let target: Server;
          if (algo === "rr") {
            target = pool[rr.current % pool.length];
            rr.current++;
          } else {
            target = pool.reduce((a, b) => (b.active.length < a.active.length ? b : a));
          }
          if (!target.up) {
            target.errors++;
            continue;
          }
          const slow = mix === "mixed" && Math.random() < 0.15;
          const dur = slow ? 4000 + Math.random() * 3000 : 150 + Math.random() * 100;
          target.active.push(t + dur);
          target.served++;
        }
        return next;
      });
    },
    running ? TICK : null,
  );

  const toggle = (id: number) =>
    setServers((prev) => prev.map((s) => (s.id === id ? { ...s, up: !s.up, downSince: s.up ? now.current : null } : s)));

  const reset = () => {
    now.current = 0;
    setServers((p) => p.map((s) => ({ ...s, up: true, healthy: true, downSince: null, active: [], served: 0, errors: 0 })));
  };

  const maxActive = Math.max(10, ...servers.map((s) => s.active.length));
  const totalErr = servers.reduce((a, s) => a + s.errors, 0);
  const totalServed = servers.reduce((a, s) => a + s.served, 0);
  const busiest = Math.max(...servers.map((s) => s.active.length));

  return (
    <SimFrame title="Load balancer" hint="Click a server to kill or revive it. With a mix of slow requests, compare round robin with least connections.">
      <div className="row" style={{ marginBottom: 14 }}>
        <Seg value={algo} onChange={setAlgo} options={[{ value: "rr", label: "Round robin" }, { value: "lc", label: "Least connections" }]} />
        <Seg value={mix} onChange={setMix} options={[{ value: "uniform", label: "All fast requests" }, { value: "mixed", label: "15% slow (5 s)" }]} />
        <button className="btn btn-sm" onClick={() => setRunning((r) => !r)}>{running ? "Pause" : "Run"}</button>
        <button className="btn btn-sm" onClick={reset}>Reset</button>
      </div>
      <div className="controls">
        <Slider label="Traffic" value={rate} min={5} max={80} onChange={setRate} format={(v) => `${v} req/s`} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
        {servers.map((s) => {
          const state = s.up ? "up" : s.healthy ? "dead (LB doesn't know yet)" : "removed by health check";
          const color = s.up ? "var(--accent)" : s.healthy ? "var(--bad)" : "var(--faint)";
          return (
            <button key={s.id} onClick={() => toggle(s.id)} className="readout" style={{ cursor: "pointer", textAlign: "left", borderColor: s.up ? "var(--border)" : color }}>
              <span style={{ display: "flex", justifyContent: "space-between" }}>
                App {s.id + 1} <span style={{ color }}>●</span>
              </span>
              <div style={{ height: 70, display: "flex", alignItems: "flex-end", margin: "8px 0" }}>
                <div style={{ width: "100%", height: `${(s.active.length / maxActive) * 100}%`, minHeight: 2, background: s.up ? (s.active.length > 15 ? "var(--warn)" : "var(--accent)") : "var(--faint)", borderRadius: 4, transition: "height .1s" }} />
              </div>
              <b style={{ fontSize: 15 }}>{s.active.length} active</b>
              <span style={{ fontSize: 11 }}>{fmt(s.served)} served · <span style={{ color }}>{state}</span></span>
            </button>
          );
        })}
      </div>
      <div className="readouts">
        <Readout label="Requests served" value={fmt(totalServed)} />
        <Readout label="Errors (sent to dead server)" value={fmt(totalErr)} tone={totalErr ? "bad" : "good"} />
        <Readout label="Busiest server (active)" value={busiest} tone={busiest > 20 ? "warn" : undefined} />
      </div>
    </SimFrame>
  );
}
