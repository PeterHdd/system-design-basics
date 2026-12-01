"use client";
import dynamic from "next/dynamic";

const loading = () => <div className="sim"><div className="sim-body muted">Loading simulator…</div></div>;

const registry = {
  latency: dynamic(() => import("./LatencySim").then((m) => m.LatencySim), { ssr: false, loading }),
  "load-balancer": dynamic(() => import("./LoadBalancerSim").then((m) => m.LoadBalancerSim), { ssr: false, loading }),
  autoscaling: dynamic(() => import("./AutoscalingSim").then((m) => m.AutoscalingSim), { ssr: false, loading }),
  "replication-lag": dynamic(() => import("./ReplicationSim").then((m) => m.ReplicationSim), { ssr: false, loading }),
  "hash-ring": dynamic(() => import("./HashRingSim").then((m) => m.HashRingSim), { ssr: false, loading }),
  cache: dynamic(() => import("./CacheSim").then((m) => m.CacheSim), { ssr: false, loading }),
  queue: dynamic(() => import("./QueueSim").then((m) => m.QueueSim), { ssr: false, loading }),
  retries: dynamic(() => import("./RetrySim").then((m) => m.RetrySim), { ssr: false, loading }),
  "token-bucket": dynamic(() => import("./TokenBucketSim").then((m) => m.TokenBucketSim), { ssr: false, loading }),
  canary: dynamic(() => import("./CanarySim").then((m) => m.CanarySim), { ssr: false, loading }),
  estimator: dynamic(() => import("./EstimatorSim").then((m) => m.EstimatorSim), { ssr: false, loading }),
} as const;

export function Sim({ name }: { name: string }) {
  const Comp = registry[name as keyof typeof registry];
  return Comp ? <Comp /> : null;
}
