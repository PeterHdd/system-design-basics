"use client";
import { useRef, useState } from "react";
import { SimFrame, Slider, Seg, Readout, Chart, useInterval, C, fmt } from "./ui";

type Job = { at: number; poison: boolean; tries: number };

export function QueueSim() {
  const [produce, setProduce] = useState(40);
  const [workers, setWorkers] = useState(8);
  const [jobMs, setJobMs] = useState(150);
  const [auto, setAuto] = useState(false);
  const [running, setRunning] = useState(true);
  const [view, setView] = useState({ depth: 0, oldest: 0, done: 0, dlq: 0, workers: 8, series: [] as number[], wseries: [] as number[] });

  const q = useRef<Job[]>([]);
  const t = useRef(0);
  const busy = useRef<number[]>([]); // finish times
  const st = useRef({ done: 0, dlq: 0, w: 8 });

  useInterval(
    () => {
      const STEP = 0.1;
      t.current += STEP;
      const now = t.current;
      const n = Math.random() < (produce * STEP) % 1 ? Math.ceil(produce * STEP) : Math.floor(produce * STEP);
      for (let i = 0; i < n; i++) q.current.push({ at: now, poison: false, tries: 0 });

      if (auto) {
        const want = Math.min(30, Math.max(1, Math.ceil(q.current.length / 50) + 1));
        st.current.w = want > st.current.w ? Math.min(want, st.current.w + 2) : want < st.current.w - 1 ? st.current.w - 1 : st.current.w;
      } else st.current.w = workers;

      busy.current = busy.current.filter((f) => f > now);
      while (busy.current.length < st.current.w && q.current.length) {
        const job = q.current.shift()!;
        busy.current.push(now + jobMs / 1000);
        if (job.poison) {
          job.tries++;
          if (job.tries >= 3) st.current.dlq++;
          else q.current.push(job); // retried later
        } else st.current.done++;
      }
      setView((v) => ({
        depth: q.current.length,
        oldest: q.current.length ? now - q.current[0].at : 0,
        done: st.current.done,
        dlq: st.current.dlq,
        workers: st.current.w,
        series: Math.round(now * 10) % 5 === 0 ? [...v.series, q.current.length].slice(-100) : v.series,
        wseries: Math.round(now * 10) % 5 === 0 ? [...v.wseries, st.current.w * 10].slice(-100) : v.wseries,
      }));
    },
    running ? 100 : null,
  );

  const spike = () => { for (let i = 0; i < 800; i++) q.current.push({ at: t.current, poison: false, tries: 0 }); };
  const poison = () => q.current.push({ at: t.current, poison: true, tries: 0 });
  const capacity = (view.workers * 1000) / jobMs;

  return (
    <SimFrame title="Queue as a buffer" hint="Producers add jobs, workers drain them. Send a spike and watch the queue absorb it. Turn on autoscaling on queue depth, and drop in a poison message.">
      <div className="controls">
        <Slider label="Jobs produced" value={produce} min={0} max={150} onChange={setProduce} format={(v) => `${v}/s`} />
        <Slider label="Workers" value={workers} min={1} max={20} onChange={(v) => setWorkers(v)} />
        <Slider label="Time per job" value={jobMs} min={20} max={1000} step={10} onChange={setJobMs} format={(v) => `${v} ms`} />
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        <Seg value={auto ? "on" : "off"} onChange={(v) => setAuto(v === "on")} options={[{ value: "off", label: "Fixed workers" }, { value: "on", label: "Autoscale on depth" }]} />
        <button className="btn btn-sm" onClick={spike}>Spike: +800 jobs</button>
        <button className="btn btn-sm" onClick={poison}>Poison message</button>
        <button className="btn btn-sm" onClick={() => setRunning((r) => !r)}>{running ? "Pause" : "Run"}</button>
      </div>
      <Chart series={[{ values: view.series, color: C.warn, label: "queue depth" }, { values: view.wseries, color: C.blue, label: "workers × 10", step: true, dashed: true }]} height={160} />
      <div className="readouts">
        <Readout label="Queue depth" value={fmt(view.depth)} tone={view.depth > 500 ? "bad" : view.depth > 100 ? "warn" : "good"} />
        <Readout label="Oldest message age" value={`${view.oldest.toFixed(1)} s`} tone={view.oldest > 10 ? "bad" : undefined} />
        <Readout label="Capacity vs input" value={`${fmt(capacity)} vs ${produce}/s`} tone={capacity < produce ? "bad" : "good"} />
        <Readout label="Done · DLQ" value={`${fmt(view.done)} · ${view.dlq}`} tone={view.dlq ? "warn" : undefined} />
      </div>
    </SimFrame>
  );
}
