"use client";
import { useRef, useState } from "react";
import { SimFrame, Slider, Seg, Readout, Chart, useInterval, C, fmt } from "./ui";

const STEPS = [0, 1, 5, 25, 50, 100];
const BASE_ERR = 0.5; // % errors on v1

export function CanarySim() {
  const [bug, setBug] = useState<"none" | "small" | "bad">("small");
  const [threshold, setThreshold] = useState(1);
  const [auto, setAuto] = useState(true);
  const [stepIdx, setStepIdx] = useState(1);
  const [log, setLog] = useState<string[]>(["v2 deployed behind the load balancer at 1%"]);
  const [view, setView] = useState({ v1: [] as number[], v2: [] as number[], affected: 0, users: 0 });
  const win = useRef({ v1: 0, v1e: 0, v2: 0, v2e: 0, ticks: 0 });
  const totals = useRef({ affected: 0, users: 0 });
  const rolledBack = useRef(false);

  const v2Err = bug === "none" ? BASE_ERR : bug === "small" ? 2.5 : 15;
  const pct = STEPS[stepIdx];

  useInterval(() => {
    const users = 1000; // requests per tick
    const toV2 = Math.round((users * pct) / 100);
    const e2 = [...Array(toV2)].filter(() => Math.random() * 100 < v2Err).length;
    const e1 = [...Array(users - toV2)].filter(() => Math.random() * 100 < BASE_ERR).length;
    const w = win.current;
    w.v1 += users - toV2; w.v1e += e1; w.v2 += toV2; w.v2e += e2; w.ticks++;
    totals.current.affected += e2;
    totals.current.users += users;
    if (w.ticks === 5) {
      const r1 = (w.v1e / Math.max(1, w.v1)) * 100;
      const r2 = w.v2 ? (w.v2e / w.v2) * 100 : 0;
      setView((v) => ({ v1: [...v.v1, r1].slice(-60), v2: [...v.v2, r2].slice(-60), affected: totals.current.affected, users: totals.current.users }));
      if (auto && w.v2 >= 50 && r2 - r1 > threshold && pct > 0 && !rolledBack.current) {
        rolledBack.current = true;
        setStepIdx(0);
        setLog((l) => [`⟲ AUTO-ROLLBACK at ${pct}%: v2 errors ${r2.toFixed(1)}% vs v1 ${r1.toFixed(1)}%`, ...l]);
      }
      win.current = { v1: 0, v1e: 0, v2: 0, v2e: 0, ticks: 0 };
    }
  }, 120);

  function promote() {
    if (stepIdx >= STEPS.length - 1) return;
    rolledBack.current = false;
    const next = stepIdx + 1;
    setStepIdx(next);
    setLog((l) => [`→ promoted v2 to ${STEPS[next]}%`, ...l]);
  }
  function restart() {
    rolledBack.current = false;
    totals.current = { affected: 0, users: 0 };
    setStepIdx(1);
    setView({ v1: [], v2: [], affected: 0, users: 0 });
    setLog(["v2 redeployed at 1%"]);
  }

  return (
    <SimFrame title="Canary release with auto-rollback" hint="v2 might contain a bug. Promote it step by step and see how many users the bug reaches before rollback. Try turning auto-rollback off and jumping straight to 100%.">
      <div className="row" style={{ marginBottom: 14 }}>
        <Seg value={bug} onChange={setBug} options={[{ value: "none", label: "v2 is fine" }, { value: "small", label: "Subtle bug (2.5%)" }, { value: "bad", label: "Bad bug (15%)" }]} />
        <Seg value={auto ? "on" : "off"} onChange={(v) => setAuto(v === "on")} options={[{ value: "on", label: "Auto-rollback on" }, { value: "off", label: "Off" }]} />
      </div>
      <div className="controls">
        <Slider label="Rollback if v2 errors exceed v1 by" value={threshold} min={0.5} max={10} step={0.5} onChange={setThreshold} format={(v) => `${v} pts`} />
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        <span className="mono" style={{ fontSize: 13 }}>
          Traffic to v2: <b className={pct ? "warn" : "good"}>{pct}%</b>
        </span>
        <button className="btn btn-sm btn-primary" disabled={stepIdx >= STEPS.length - 1} onClick={promote}>Promote →</button>
        <button className="btn btn-sm" onClick={() => { setStepIdx(STEPS.length - 1); rolledBack.current = false; setLog((l) => ["!! pushed straight to 100%", ...l]); }}>Ship to 100% now</button>
        <button className="btn btn-sm" onClick={restart}>Restart</button>
      </div>
      <Chart series={[{ values: view.v1, color: C.accent, label: "v1 error %" }, { values: view.v2, color: C.bad, label: "v2 error %" }]} height={150} />
      <div className="readouts">
        <Readout label="Users hit by v2 errors" value={fmt(view.affected)} tone={view.affected > 500 ? "bad" : view.affected > 50 ? "warn" : "good"} />
        <Readout label="Total requests" value={fmt(view.users)} />
      </div>
      <div className="log">
        {log.map((l, i) => (
          <div key={i} className={l.startsWith("⟲") ? "warn" : l.startsWith("!!") ? "bad" : "muted"}>{l}</div>
        ))}
      </div>
    </SimFrame>
  );
}
