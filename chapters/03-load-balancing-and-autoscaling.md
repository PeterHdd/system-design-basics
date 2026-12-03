# 03 · Load balancers, scale out and scale in

## The problem

You now have several stateless app servers (chapter 02). Two new questions:

1. **Who decides which server gets each request?** → a load balancer
2. **How many servers should run right now?** Traffic at 3 am is a tenth of traffic at 7 pm. → autoscaling (scale out / scale in)

## The load balancer

```mermaid
flowchart LR
    U[Users] -->|"one address<br/>api.example.com"| LB{{Load balancer}}
    LB -->|healthy| A[App 1]
    LB -->|healthy| B[App 2]
    LB -.->|"❌ failed health check<br/>no traffic"| C[App 3]
    A & B & C --> DB[(Database)]
```

What it does:

- **Single entry point.** Users see one address, and the servers behind it can change freely.
- **Spreads traffic** using an algorithm (below).
- **Health checks.** It regularly asks each server "are you OK?", for example with a request to `GET /health` every 10 seconds. A server that fails is taken out of rotation and put back when it recovers. **This is what turns "one server died" into a non-event.**
- **Often handles TLS** (people say it "terminates" TLS): it does the encryption work from chapter 01, so app servers can speak plain HTTP inside your private network.

### Algorithms

| Algorithm | How | Good for |
|-----------|-----|----------|
| **Round robin** | 1, 2, 3, 1, 2, 3… | Identical servers, similar requests |
| **Least connections** | Send to whoever has the fewest active requests | Requests with very different durations (some take 10 ms, some 10 s) |
| **Weighted** | Bigger servers get more | Mixed machine sizes |
| **Hash (IP / user / key)** | Same key → same server | Keeping a user on a server that already holds their data in memory (a "warm cache"). Fragile when servers change |

<!-- sim:load-balancer -->

### Layer 4 vs layer 7

The names come from the standard layered model of networking: layer 4 is the connection (TCP), layer 7 is the application message (HTTP).

- **L4 (TCP)** only sees IP addresses and **ports** (numbered entry points on a machine, like 443 for HTTPS). It's very fast and can't look inside requests.
- **L7 (HTTP)** sees paths, headers and **cookies** (small values the browser stores and sends back, often to identify your session). It can route `/api/*` to one group and `/images/*` to another. Most web apps use L7 (AWS ALB, nginx, Envoy, Cloudflare).

> **Isn't the load balancer itself a single point of failure?** Yes, which is why managed LBs run as several redundant nodes behind the scenes, and self-hosted setups use a pair of load balancers sharing a **floating IP**, an address that moves to the backup if the main one dies.

## Scale out and scale in

Running enough servers for the 7 pm peak all day wastes money. Running enough for 3 am breaks at 7 pm. **Autoscaling** adjusts the count automatically.

- **Scale out** = add **instances** (running copies of your app server) when load goes up
- **Scale in** = remove instances when load goes down

(Scale *up/down* is vertical, meaning a bigger or smaller machine. Scale *out/in* is horizontal, meaning more or fewer machines.)

```mermaid
flowchart LR
    M[Metrics<br/>CPU, requests/sec, queue depth] --> P{Autoscaling policy}
    P -->|"CPU > 70% for 3 min"| O[Scale OUT<br/>+2 instances]
    P -->|"CPU < 30% for 15 min"| I[Scale IN<br/>−1 instance]
    O & I --> G[Instance group<br/>min 2 · max 20]
    G --> LB{{Load balancer}}
```

### A day of traffic

```mermaid
xychart-beta
    title "Requests/sec vs running instances"
    x-axis [00h, 03h, 06h, 09h, 12h, 15h, 18h, 21h]
    y-axis "Load" 0 --> 100
    line [20, 10, 25, 60, 70, 65, 95, 50]
    bar [2, 2, 3, 6, 7, 7, 10, 5]
```

<!-- sim:autoscaling -->

### How to set it up well

1. **Pick the right metric.**
   - CPU works for CPU-bound web apps.
   - Requests per second per instance works for most APIs.
   - Queue depth (how many jobs are waiting) works for workers, the machines that do background jobs (chapter 09). This is the best signal for background work.
   - For AI models running on GPUs (serving a model is called "inference"): concurrent requests, or tokens (chunks of words the model reads and writes) per second per GPU. GPU utilisation alone is misleading.
2. **Set a minimum ≥ 2** so one failure never means downtime, and a **maximum** so a bug or attack can't scale you into a huge bill.
3. **Scale out fast and scale in slowly.** Add capacity after a few minutes of high load. Remove it only after a long calm period, otherwise you **flap** (add, remove, add, remove).
4. **Cooldowns.** New instances need time to boot and warm up. Don't judge them too early.
5. **Drain before removing.** On scale-in, the load balancer (LB) stops sending new requests to the instance, waits for in-flight ones (requests already being handled) to finish, and only then kills it. Otherwise users get errors.
6. **Know your boot time.** If a new instance takes 5 minutes (a big **container**, the packaged app image a server starts from, or AI model files to download), autoscaling can't save you from a spike that hits in 30 seconds. For known peaks, **schedule** the scale-out ahead of time, or keep spare headroom.

### Reactive vs scheduled vs predictive

| Type | Example | Use when |
|------|---------|----------|
| Reactive | CPU > 70% → add | Default |
| Scheduled | Every weekday 8:45, set min = 10 | Known daily or weekly peaks, product launches |
| Predictive | A machine-learning model forecasts load from past traffic | Large, regular traffic patterns |

## When X vs when Y

<details>
<summary><b>Q1. Some of your API calls take 20 ms and some (report generation) take 30 s. Round robin or least connections?</b></summary>

Least connections. With round robin, a server that drew several 30-second jobs keeps getting new requests while it's swamped. Better still, move the 30-second work to a queue (chapter 09) so the API only handles fast requests.
</details>

<details>
<summary><b>Q2. Your autoscaler adds an instance, CPU drops, it removes one, CPU spikes, it adds one… What's wrong?</b></summary>

Flapping. The thresholds are too close together or there's no cooldown. Leave a gap between them (out at 70%, in at 30%), require the condition to hold for a while, scale in more slowly than you scale out, and add cooldown periods.
</details>

<details>
<summary><b>Q3. A TV ad will air at 20:00 and you expect 10× traffic within a minute. Is reactive autoscaling enough?</b></summary>

No. Instances take minutes to start, and the spike arrives in seconds. Do a scheduled scale-out before 20:00, warm the caches, and keep rate limiting (chapter 12) as a safety valve.
</details>

<details>
<summary><b>Q4. Which metric would you autoscale background workers on?</b></summary>

Queue depth, or better, estimated time to drain the queue (depth ÷ processing rate). CPU can look fine while 100,000 jobs pile up because the workers are waiting on I/O (disk, network or other services), not computing.
</details>

<details>
<summary><b>Q5. Users report random errors exactly when the system scales in. Why?</b></summary>

Instances are being killed with requests still in flight. Turn on connection draining (deregistration delay) on the load balancer, and make the app handle **SIGTERM** (the "please shut down" signal sent before a process is killed) gracefully: stop accepting new requests, finish current ones, then exit.
</details>
