"use client";
import { useMemo, useState } from "react";
import { SimFrame, Slider, Seg, Readout } from "./ui";

export function SessionsSim() {
  const [servers, setServers] = useState(2);
  const [store, setStore] = useState<"memory" | "redis">("memory");
  const reqs = useMemo(
    () =>
      // The user logs in on App 1, then the load balancer sends the next 12 requests round robin.
      Array.from({ length: 12 }, (_, i) => {
        const s = (i + 1) % servers;
        return { s, ok: store === "redis" || s === 0 };
      }),
    [servers, store],
  );
  const failed = reqs.filter((r) => !r.ok).length;
  return (
    <SimFrame title="Sessions and a second server" hint="You log in once (handled by App 1), then load 12 pages. The load balancer takes turns between servers. Where is the login session kept?">
      <div className="controls">
        <Slider label="App servers" value={servers} min={1} max={4} onChange={setServers} />
        <div className="control">
          <label>Session stored in</label>
          <Seg value={store} onChange={setStore} options={[{ value: "memory", label: "App 1's memory" }, { value: "redis", label: "Shared Redis" }]} />
        </div>
      </div>
      <div className="tiles">
        {reqs.map((r, i) => (
          <div key={i} className={`tile ${r.ok ? "ok" : "fail"}`}>
            <span>Page {i + 1}</span>
            <b>App {r.s + 1}</b>
            <small>{r.ok ? "200 OK" : "401 not logged in"}</small>
          </div>
        ))}
      </div>
      <div className="readouts">
        <Readout label="Pages that worked" value={`${12 - failed}/12`} tone={failed ? "bad" : "good"} />
        <Readout label="Kicked out" value={failed} tone={failed ? "bad" : undefined} />
      </div>
      <p className="sim-hint" style={{ marginTop: 12, marginBottom: 0 }}>
        {store === "memory"
          ? servers === 1
            ? "With one server everything works. Add a second one."
            : "Only App 1 remembers you. Every page served by another server says you're logged out."
          : "Every server reads the same session from Redis, so it doesn't matter which one answers. The servers are now stateless."}
      </p>
    </SimFrame>
  );
}
