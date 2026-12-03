"use client";
import { useRef, useState } from "react";
import { SimFrame, Slider, Seg, Readout } from "./ui";

type Line = { text: string; tone?: "good" | "bad" | "warn" };

export function IdempotencySim() {
  const [keys, setKeys] = useState<"off" | "on">("off");
  const [loss, setLoss] = useState(40);
  const [log, setLog] = useState<Line[]>([]);
  const [tot, setTot] = useState({ intended: 0, charged: 0 });
  const processed = useRef(new Set<string>());
  const n = useRef(0);

  function attempt(key: string, out: Line[], label: string) {
    if (keys === "on" && processed.current.has(key)) {
      out.push({ text: `${label} → server: key ${key} seen before, returns the saved receipt (no charge)`, tone: "good" });
      return 0;
    }
    processed.current.add(key);
    out.push({ text: `${label} → server charges $50`, tone: "warn" });
    return 1;
  }

  function pay(doubleClick = false) {
    const id = ++n.current;
    const key = `k${id}`;
    const out: Line[] = [{ text: `You press Pay${doubleClick ? " twice, quickly" : ""} (order #${id})` }];
    let charges = 0;
    if (doubleClick) {
      charges += attempt(key, out, "click 1");
      charges += attempt(key, out, "click 2");
    } else {
      for (let a = 1; a <= 3; a++) {
        charges += attempt(key, out, `attempt ${a}`);
        if (Math.random() * 100 >= loss) {
          out.push({ text: "response arrives, done", tone: "good" });
          break;
        }
        out.push({ text: a < 3 ? "response lost on the network, the app retries" : "response lost, app gives up", tone: "bad" });
      }
    }
    setTot((t) => ({ intended: t.intended + 1, charged: t.charged + charges }));
    setLog((l) => [...out, ...l].slice(0, 40));
  }

  const extra = tot.charged - tot.intended;
  return (
    <SimFrame title="The double charge" hint="Your app retries when it doesn't hear back. The first attempt may already have charged the card. Turn on idempotency keys and try again.">
      <div className="controls">
        <div className="control">
          <label>Idempotency key</label>
          <Seg value={keys} onChange={setKeys} options={[{ value: "off", label: "Off" }, { value: "on", label: "On" }]} />
        </div>
        <Slider label="Responses lost on the network" value={loss} min={0} max={80} step={5} onChange={setLoss} format={(v) => `${v}%`} />
      </div>
      <div className="row">
        <button className="btn btn-primary" onClick={() => pay(false)}>Pay $50</button>
        <button className="btn" onClick={() => pay(true)}>Double-click Pay</button>
        <button className="btn btn-sm" onClick={() => { setLog([]); setTot({ intended: 0, charged: 0 }); processed.current.clear(); }}>Reset</button>
      </div>
      <div className="readouts">
        <Readout label="Payments you meant to make" value={tot.intended} />
        <Readout label="Times the card was charged" value={tot.charged} tone={extra > 0 ? "bad" : "good"} />
        <Readout label="Overcharged" value={`$${extra * 50}`} tone={extra > 0 ? "bad" : "good"} />
      </div>
      <div className="log" aria-live="polite">
        {log.length ? log.map((l, i) => <div key={i} className={l.tone}>{l.text}</div>) : <div className="muted">Press Pay to start.</div>}
      </div>
    </SimFrame>
  );
}
