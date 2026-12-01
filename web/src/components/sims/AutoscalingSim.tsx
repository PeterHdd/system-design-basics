"use client";
import { useMemo, useState } from "react";
import { SimFrame, Slider, Seg, Readout, Chart, C, fmt } from "./ui";

const PER_INSTANCE = 100; // req/s one instance can handle

function traffic(minute: number, spike: boolean) {
  const h = minute / 60;
  const base = 250 + 650 * Math.max(0, Math.sin(((h - 6) / 24) * 2 * Math.PI)) + 120 * Math.sin(h * 3.1);
  const tv = spike && h >= 20 && h < 21 ? 900 * Math.exp(-(h - 20) * 2.5) : 0;
  return Math.max(80, base + tv);
}

export function AutoscalingSim() {
  const [outAt, setOutAt] = useState(70);
  const [inAt, setInAt] = useState(30);
  const [cooldown, setCooldown] = useState(5);
  const [boot, setBoot] = useState(3);
  const [spike, setSpike] = useState(true);
  const [scheduled, setScheduled] = useState(false);
  const [minI, setMinI] = useState(2);

  const sim = useMemo(() => {
    const load: number[] = [], cap: number[] = [];
    let ready = minI;
    let booting: number[] = [];
    let lastAction = -999, highFor = 0, lowFor = 0, events = 0, overloaded = 0, instMinutes = 0, flaps = 0, lastDir = 0;
    for (let m = 0; m < 1440; m++) {
      booting = booting.filter((t) => {
        if (t <= m) { ready++; return false; }
        return true;
      });
      if (scheduled && m === 19 * 60 + 45) { const want = 12 - ready - booting.length; for (let i = 0; i < want; i++) booting.push(m + boot); }
      const l = traffic(m, spike);
      const util = (l / (ready * PER_INSTANCE)) * 100;
      highFor = util > outAt ? highFor + 1 : 0;
      lowFor = util < inAt ? lowFor + 1 : 0;
      const canAct = m - lastAction >= cooldown;
      if (canAct && highFor >= 2 && ready + booting.length < 40) {
        const add = Math.max(1, Math.ceil(l / (PER_INSTANCE * outAt / 100)) - ready - booting.length);
        for (let i = 0; i < add; i++) booting.push(m + boot);
        events++; if (lastDir === -1 && m - lastAction < 20) flaps++; lastDir = 1; lastAction = m; highFor = 0;
      } else if (canAct && lowFor >= 10 && ready > minI && booting.length === 0) {
        ready--; events++; if (lastDir === 1 && m - lastAction < 20) flaps++; lastDir = -1; lastAction = m; lowFor = 0;
      }
      if (l > ready * PER_INSTANCE) overloaded++;
      instMinutes += ready + booting.length;
      if (m % 10 === 0) { load.push(Math.round(l)); cap.push(ready * PER_INSTANCE); }
    }
    return { load, cap, events, overloaded, instHours: instMinutes / 60, flaps };
  }, [outAt, inAt, cooldown, boot, spike, scheduled, minI]);

  return (
    <SimFrame title="Autoscaling over a day" hint="Each instance handles 100 req/s. Tune the policy and see the trade-off between overloaded minutes and instance-hours (cost). Try moving the thresholds close together.">
      <div className="controls">
        <Slider label="Scale out when CPU >" value={outAt} min={40} max={95} onChange={setOutAt} format={(v) => `${v}%`} />
        <Slider label="Scale in when CPU <" value={inAt} min={10} max={Math.min(80, outAt - 5)} onChange={setInAt} format={(v) => `${v}%`} />
        <Slider label="Cooldown" value={cooldown} min={1} max={30} onChange={setCooldown} format={(v) => `${v} min`} />
        <Slider label="Instance boot time" value={boot} min={1} max={15} onChange={setBoot} format={(v) => `${v} min`} />
        <Slider label="Minimum instances" value={minI} min={1} max={6} onChange={setMinI} />
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        <Seg value={spike ? "on" : "off"} onChange={(v) => setSpike(v === "on")} options={[{ value: "off", label: "Normal day" }, { value: "on", label: "TV ad at 20:00" }]} />
        <Seg value={scheduled ? "on" : "off"} onChange={(v) => setScheduled(v === "on")} options={[{ value: "off", label: "Reactive only" }, { value: "on", label: "+ scheduled scale-out 19:45" }]} />
      </div>
      <Chart
        height={200}
        series={[
          { values: sim.load, color: C.warn, label: "traffic (req/s)" },
          { values: sim.cap, color: C.accent, label: "capacity (instances × 100)", step: true },
        ]}
        xLabels={["00h", "06h", "12h", "18h", "24h"]}
      />
      <div className="readouts">
        <Readout label="Overloaded minutes" value={sim.overloaded} tone={sim.overloaded > 30 ? "bad" : sim.overloaded > 5 ? "warn" : "good"} />
        <Readout label="Instance-hours (cost)" value={fmt(sim.instHours)} />
        <Readout label="Scaling actions" value={sim.events} />
        <Readout label="Flaps" value={sim.flaps} tone={sim.flaps > 5 ? "bad" : undefined} />
      </div>
    </SimFrame>
  );
}
