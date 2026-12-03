"use client";
import { useMemo, useState } from "react";
import { SimFrame, Seg, Readout, Chart, C, fmt } from "./ui";

const LADDER = [
  { mbps: 0.4, name: "240p" },
  { mbps: 1, name: "480p" },
  { mbps: 2.5, name: "720p" },
  { mbps: 5, name: "1080p" },
  { mbps: 12, name: "4K" },
];
const SECONDS = 120, SEG = 2;
const NETWORKS = {
  steady: (t: number) => 9 + Math.sin(t / 7) * 1.5,
  evening: (t: number) => (t > 40 && t < 85 ? 2.2 + Math.sin(t) * 0.4 : 8 + Math.sin(t / 5)),
  train: (t: number) => (t % 40 > 26 ? 0.6 : 6 + Math.sin(t / 3) * 2),
};

function simulate(net: keyof typeof NETWORKS, adaptive: boolean) {
  const bw = (t: number) => Math.max(0.3, NETWORKS[net](t));
  let t = 0, buffer = 0, stall = 0, switches = 0, prev = -1, sum = 0, segs = 0;
  const hist: number[] = [];
  const quality: number[] = Array(SECONDS).fill(0);
  const bufferAt: number[] = Array(SECONDS).fill(0);
  while (t < SECONDS) {
    let q = 3;
    if (adaptive) {
      const est = hist.length ? hist.slice(-3).reduce((a, b) => a + b, 0) / Math.min(3, hist.length) : 2;
      q = 0;
      LADDER.forEach((l, i) => { if (l.mbps <= est * 0.8) q = i; });
      if (buffer < 4) q = Math.max(0, q - 1);
    }
    const dl = (LADDER[q].mbps * SEG) / bw(t);
    hist.push(bw(t));
    const start = Math.floor(t);
    buffer -= dl;
    if (buffer < 0) { if (t > 2) stall += -buffer; buffer = 0; }
    t += dl;
    buffer += SEG;
    for (let s = start; s < Math.min(SECONDS, Math.ceil(t)); s++) { quality[s] = LADDER[q].mbps; bufferAt[s] = Math.max(0, buffer); }
    if (buffer > 20) { t += buffer - 20; buffer = 20; }
    if (prev !== -1 && prev !== q) switches++;
    prev = q; sum += LADDER[q].mbps; segs++;
  }
  return { bw: Array.from({ length: SECONDS }, (_, i) => bw(i)), quality, bufferAt, stall, switches, avg: sum / segs };
}

export function AbrSim() {
  const [net, setNet] = useState<keyof typeof NETWORKS>("train");
  const [mode, setMode] = useState<"abr" | "fixed">("fixed");
  const r = useMemo(() => simulate(net, mode === "abr"), [net, mode]);
  return (
    <SimFrame title="Adaptive streaming" hint="Two minutes of video in 2-second segments. A fixed 1080p stream stalls when the network dips. An adaptive player drops quality for a few segments and keeps playing.">
      <div className="row" style={{ marginBottom: 12 }}>
        <Seg value={net} onChange={setNet} options={[{ value: "steady", label: "Steady Wi-Fi" }, { value: "evening", label: "Busy evening" }, { value: "train", label: "Train with tunnels" }]} />
        <Seg value={mode} onChange={setMode} options={[{ value: "fixed", label: "Always 1080p" }, { value: "abr", label: "Adaptive" }]} />
      </div>
      <Chart
        height={180}
        yLabel="Mbps"
        xLabels={["0 s", "30 s", "60 s", "90 s", "120 s"]}
        series={[
          { values: r.bw, color: C.blue, label: "network speed" },
          { values: r.quality, color: C.warn, label: "video bitrate", step: true },
        ]}
      />
      <div className="readouts">
        <Readout label="Time spent buffering" value={`${fmt(r.stall, 1)} s`} tone={r.stall > 1 ? "bad" : "good"} />
        <Readout label="Average bitrate" value={`${fmt(r.avg, 1)} Mbps`} />
        <Readout label="Quality switches" value={r.switches} />
      </div>
    </SimFrame>
  );
}
