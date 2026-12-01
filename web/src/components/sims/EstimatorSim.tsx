"use client";
import { useState } from "react";
import { SimFrame, Slider, Readout } from "./ui";

const human = (n: number, unit = "") => {
  const units = ["", "K", "M", "B", "T"];
  let i = 0;
  while (Math.abs(n) >= 1000 && i < units.length - 1) { n /= 1000; i++; }
  return `${n < 10 ? n.toFixed(1) : Math.round(n)}${units[i]}${unit}`;
};
const bytes = (b: number) => {
  const u = ["B", "KB", "MB", "GB", "TB", "PB"];
  let i = 0;
  while (b >= 1000 && i < u.length - 1) { b /= 1000; i++; }
  return `${b < 10 ? b.toFixed(1) : Math.round(b)} ${u[i]}`;
};

export function EstimatorSim() {
  const [dau, setDau] = useState(7); // log10
  const [writes, setWrites] = useState(1);
  const [ratio, setRatio] = useState(100);
  const [size, setSize] = useState(500);
  const [years, setYears] = useState(5);
  const [peak, setPeak] = useState(3);

  const users = Math.pow(10, dau);
  const writesDay = users * writes;
  const wqps = writesDay / 86400;
  const rqps = wqps * ratio;
  const storageYear = writesDay * 365 * size;
  const egress = rqps * peak * size * 8; // bits/s at peak

  return (
    <SimFrame title="Back-of-the-envelope calculator" hint="Rough numbers decide the architecture. Defaults are a URL shortener-ish workload.">
      <div className="controls">
        <Slider label="Daily active users" value={dau} min={3} max={9} step={0.1} onChange={setDau} format={(v) => human(Math.pow(10, v))} />
        <Slider label="Writes per user per day" value={writes} min={0.1} max={50} step={0.1} onChange={setWrites} />
        <Slider label="Read : write ratio" value={ratio} min={1} max={1000} onChange={setRatio} format={(v) => `${v}:1`} />
        <Slider label="Bytes per write" value={size} min={100} max={5_000_000} step={100} onChange={setSize} format={bytes} />
        <Slider label="Retention" value={years} min={1} max={10} onChange={setYears} format={(v) => `${v} years`} />
        <Slider label="Peak / average" value={peak} min={1} max={10} step={0.5} onChange={setPeak} format={(v) => `${v}×`} />
      </div>
      <div className="readouts">
        <Readout label="Write QPS (avg · peak)" value={`${human(wqps)} · ${human(wqps * peak)}`} tone={wqps * peak > 10000 ? "warn" : undefined} />
        <Readout label="Read QPS (avg · peak)" value={`${human(rqps)} · ${human(rqps * peak)}`} tone={rqps * peak > 100000 ? "warn" : undefined} />
        <Readout label="Storage / year" value={bytes(storageYear)} />
        <Readout label={`Storage (${years} y)`} value={bytes(storageYear * years)} tone={storageYear * years > 10e12 ? "warn" : undefined} />
        <Readout label="Peak read bandwidth" value={`${human(egress, "bps")}`} />
      </div>
      <p className="sim-hint" style={{ marginTop: 14, marginBottom: 0 }}>
        {wqps * peak > 5000 ? "Writes are heavy: think about sharding or write-optimized stores. " : "Writes fit on one primary. "}
        {ratio >= 10 ? "Read-heavy: caching and replicas pay off. " : ""}
        {storageYear * years > 10e12 ? "Many TB: plan partitioning, archiving or object storage. " : "Data fits on a few machines. "}
        {egress > 1e11 ? "Huge egress: this needs a CDN / edge." : ""}
      </p>
    </SimFrame>
  );
}
