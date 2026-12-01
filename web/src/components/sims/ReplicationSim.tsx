"use client";
import { useRef, useState } from "react";
import { SimFrame, Slider, Seg, Readout, useInterval } from "./ui";

const NAMES = ["Ada", "Grace", "Linus", "Margaret", "Alan", "Barbara", "Ken"];
type Pending = { value: string; applyAt: number; sentAt: number };
type Route = "replica" | "primary" | "ryw";

export function ReplicationSim() {
  const [lag, setLag] = useState(1500);
  const [route, setRoute] = useState<Route>("replica");
  const [primary, setPrimary] = useState("Old Name");
  const [replica, setReplica] = useState("Old Name");
  const [pending, setPending] = useState<Pending[]>([]);
  const [log, setLog] = useState<{ text: string; tone: string }[]>([]);
  const [stats, setStats] = useState({ reads: 0, stale: 0 });
  const [, force] = useState(0);
  const lastWrite = useRef(0);
  const primaryRef = useRef("Old Name");
  const replicaRef = useRef("Old Name");
  const i = useRef(0);

  useInterval(() => {
    const now = Date.now();
    setPending((p) => {
      const due = p.filter((x) => x.applyAt <= now);
      if (due.length) {
        replicaRef.current = due[due.length - 1].value;
        setReplica(replicaRef.current);
      }
      return p.filter((x) => x.applyAt > now);
    });
    force((n) => n + 1);
  }, 50);

  function write() {
    const value = NAMES[i.current++ % NAMES.length];
    const now = Date.now();
    primaryRef.current = value;
    setPrimary(value);
    lastWrite.current = now;
    setPending((p) => [...p, { value, applyAt: now + lag * (0.7 + Math.random() * 0.6), sentAt: now }]);
    setLog((l) => [{ text: `WRITE name='${value}' → primary ✓`, tone: "muted" }, ...l].slice(0, 30));
  }

  function read() {
    const usePrimary = route === "primary" || (route === "ryw" && Date.now() - lastWrite.current < lag * 1.5 + 500);
    const value = usePrimary ? primaryRef.current : replicaRef.current;
    const stale = value !== primaryRef.current;
    setStats((s) => ({ reads: s.reads + 1, stale: s.stale + (stale ? 1 : 0) }));
    setLog((l) => [{ text: `READ from ${usePrimary ? "primary" : "replica"} → '${value}' ${stale ? "STALE ✗" : "fresh ✓"}`, tone: stale ? "bad" : "good" }, ...l].slice(0, 30));
  }

  const now = Date.now();
  return (
    <SimFrame title="Replication lag" hint="Write a new name, then read it back immediately. Raise the lag, then try read-your-own-writes.">
      <div className="controls">
        <Slider label="Replication lag" value={lag} min={0} max={4000} step={100} onChange={setLag} format={(v) => `${v} ms`} />
        <div className="control">
          <label>Reads go to</label>
          <Seg value={route} onChange={setRoute} options={[{ value: "replica", label: "Replica" }, { value: "primary", label: "Primary" }, { value: "ryw", label: "Read-your-writes" }]} />
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr 1fr", gap: 10, alignItems: "center" }}>
        <div className="readout">
          <span>Primary (writes)</span>
          <b>{primary}</b>
        </div>
        <div style={{ position: "relative", height: 36, borderTop: "2px dashed var(--border)", marginTop: 18 }}>
          {pending.map((p, k) => {
            const pct = Math.min(1, (now - p.sentAt) / Math.max(1, p.applyAt - p.sentAt));
            return (
              <span key={k} className="tag" style={{ position: "absolute", top: -13, left: `calc(${pct * 100}% - 24px)`, color: "var(--warn)", borderColor: "rgba(243,181,87,.4)" }}>
                {p.value}
              </span>
            );
          })}
          <span className="muted" style={{ position: "absolute", top: 12, width: "100%", textAlign: "center", fontSize: 12 }}>
            replication stream
          </span>
        </div>
        <div className="readout" style={{ borderColor: replica !== primary ? "var(--warn)" : undefined }}>
          <span>Replica (reads)</span>
          <b className={replica !== primary ? "warn" : undefined}>{replica}</b>
        </div>
      </div>
      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn btn-primary" onClick={write}>Update my name</button>
        <button className="btn" onClick={read}>Reload profile</button>
        <button className="btn" onClick={() => { write(); setTimeout(read, 150); }}>Update + reload instantly</button>
      </div>
      <div className="readouts">
        <Readout label="Reads" value={stats.reads} />
        <Readout label="Stale reads" value={stats.stale} tone={stats.stale ? "bad" : "good"} />
      </div>
      {log.length > 0 && (
        <div className="log">
          {log.map((l, k) => (
            <div key={k} className={l.tone}>{l.text}</div>
          ))}
        </div>
      )}
    </SimFrame>
  );
}
