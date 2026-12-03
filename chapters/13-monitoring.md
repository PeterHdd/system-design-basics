# 13 · Monitoring & observability

## The problem

You now run load balancers, a dozen app instances, a primary with replicas, Redis, a queue, workers, a CDN and three external APIs. A user says "checkout is slow." **Where do you even start?**

Without visibility, every incident is guesswork. Monitoring tells you **that** something is wrong, ideally before users do. Observability helps you find out **why**.

## The three pillars

```mermaid
flowchart LR
    S[Your services] --> M["📈 Metrics<br/>numbers over time<br/>(Prometheus, Datadog, CloudWatch)"]
    S --> L["📜 Logs<br/>events with detail<br/>(Loki, ELK, CloudWatch Logs)"]
    S --> T["🧵 Traces<br/>one request's path across services<br/>(OpenTelemetry, Jaeger, Tempo)"]
    M --> D[Dashboards + alerts]
    L --> D
    T --> D
```

| | Answers | Example | Cost |
|---|---|---|---|
| **Metrics** | Is something wrong? How much? Trend? | `p99 latency = 1.8 s`, `error rate 4%` | Cheap (aggregated numbers) |
| **Logs** | What exactly happened? | `order 812 failed: card_declined user=42` | Expensive at volume |
| **Traces** | Where did the time go in *this* request? | API 20 ms → DB 15 ms → payment API **1.6 s** | Medium (usually only a sample of requests is traced) |

A typical incident flow: **an alert from metrics → a trace to locate the slow hop → logs for the exact error.**

## What to measure

### The four golden signals (for every service)

1. **Latency**: how long requests take, as **percentiles**, not averages
2. **Traffic**: requests/sec
3. **Errors**: rate of failed requests (5xx status codes, meaning server errors, and also "200 but wrong")
4. **Saturation**: how full the system is (CPU, memory, connection pool, which is the fixed set of database connections the app shares, queue depth, disk)

### Why percentiles, not averages

Line up every request from fastest to slowest. The **p50** (median) is the one in the middle. **p95** is slower than 95% of requests. **p99** is slower than 99%, so only 1 request in 100 is worse.

```mermaid
xychart-beta
    title "Same service, different views"
    x-axis ["average", "p50", "p95", "p99"]
    y-axis "latency (ms)" 0 --> 2500
    bar [180, 90, 600, 2300]
```

The average (180 ms) looks fine. But **1 in 100 requests takes 2.3 s**, and a page that makes 20 calls hits that slow one most of the time. Track p50, p95 and p99.

<!-- sim:percentiles -->

### Per component

| Component | Key metrics |
|-----------|-------------|
| Load balancer | requests/sec, 5xx count, healthy host count |
| App | latency p50/p95/p99, error rate, CPU, memory, instance count |
| Database | query latency, connections used/max, **replication lag**, slow queries, disk |
| Cache | **hit rate** (% of reads the cache answers), evictions, memory, latency |
| Queue | **depth, age of oldest message**, DLQ size, consumer throughput |
| External APIs | latency, error rate, **circuit breaker state**, 429s received |
| Business | signups/min, orders/min, payment success rate ← often the first sign something is off |

## SLIs, SLOs, error budgets

- **SLI** (indicator): a measurement. "% of requests served successfully in < 300 ms."
- **SLO** (objective): a target. "99.9% over 30 days."
- **Error budget**: what's left. 99.9% leaves 0.1%, about **43 minutes a month** of "bad". If the budget is burning fast, slow down risky deploys. If there's plenty left, ship faster.

| SLO | Allowed bad time / month |
|-----|--------------------------|
| 99% | ~7.3 hours |
| 99.9% | ~43 minutes |
| 99.99% | ~4.3 minutes |

Each extra nine costs a lot more engineering. Pick what users actually need.

## Alerts that help

- **Alert on symptoms users feel** (error rate, latency SLO burn, checkout success dropping), not on every cause ("CPU 80%" is usually not urgent on its own).
- Every page (an alert that wakes someone up) needs to be **actionable** and link to a **runbook**, a step-by-step guide for fixing it.
- Too many noisy alerts → people ignore them → a real incident gets missed (**alert fatigue**).
- Pages for "users are hurting now"; tickets for "will hurt soon" (disk 80% full, growing).

## Tracing in one picture

```mermaid
gantt
    title Trace for POST /checkout (trace_id a1b2c3)  total 1.9 s
    dateFormat X
    axisFormat %L ms
    section API
    handler                 :0, 1900
    section Auth
    verify token            :10, 30
    section DB
    load cart               :40, 70
    section Payment API
    charge (slow!)          :80, 1780
    section Queue
    publish order.created   :1800, 1820
```

The **trace ID** (a unique ID created for each request) is passed along in headers to every service and written into every log line, so you can jump from a slow trace to the exact logs for that request.

## Logs that help

- **Structured** (JSON), not free text: `{"level":"error","trace_id":"a1b2c3","user_id":42,"event":"payment_failed","reason":"timeout"}`
- Include the **trace/request ID** on every line
- **No secrets or personal data** (passwords, tokens, card numbers)
- Sample or drop noisy debug logs in production, because log volume costs real money

## When X vs when Y

<details>
<summary><b>Q1. Metrics, logs or traces to find out "why is checkout slow"?</b></summary>

Start with metrics to confirm it and see since when and how much (p99 jumped at 14:05). Then traces to see which hop is slow (payment API). Then logs filtered by trace ID for the exact errors (timeouts from provider X).
</details>

<details>
<summary><b>Q2. Alert on "CPU > 80%" or on "error rate > 2% for 5 min"?</b></summary>

Page on error rate and latency, because those are what users feel. High CPU with healthy latency might just be efficient use. Keep CPU as a dashboard metric, or as a low-priority warning to support capacity planning.
</details>

<details>
<summary><b>Q3. Should you target 99.99% availability for a side project?</b></summary>

No. It needs copies of everything in several regions, very careful deploys and on-call people (engineers who take turns being reachable around the clock), for about 4 minutes of downtime a month. 99% or 99.5% is honest and cheap. Choose the SLO from what users actually notice and what downtime costs.
</details>

<details>
<summary><b>Q4. Cache hit rate drops from 95% to 60%. What could be happening, and why does it matter?</b></summary>

A deploy changed key formats, a mass invalidation happened, the cache got too small (evictions), or the traffic pattern changed. It matters because DB load can jump about 8× (from 5% of reads missing to 40%), and the DB alert is usually the next thing that fires.
</details>
