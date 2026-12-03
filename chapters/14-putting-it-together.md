# 14 · Putting it all together

Let's build one system from zero, adding each piece **only when a problem forces it**. The example is **"Snapshop"**, a marketplace where users browse products, upload product photos and place orders.

## Stage 0 · Launch (100 users)

```mermaid
flowchart LR
    U[Users] --> S["One server<br/>app + Postgres"]
```

✅ Simple, cheap, fast to change. **Don't add anything until something hurts.**

## Stage 1 · The database fights the app (1k users)

**Problem:** heavy queries slow the app, and backups slow everything.
**Fix:** a separate (managed) database. **Chapter 01**

```mermaid
flowchart LR
    U[Users] --> A[App server] --> DB[(Managed Postgres)]
```

## Stage 2 · The app server is maxed out, and one crash = outage (10k users)

**Problem:** CPU at 90% at peak, and every deploy or crash means downtime.
**Fix:** make the app stateless (sessions → Redis, uploads → object storage), put it behind a load balancer, autoscale with min 2. **Chapters 02, 03, 08**

```mermaid
flowchart LR
    U[Users] --> LB{{Load balancer}}
    LB --> A1[App] & A2[App] & A3[App]
    A1 & A2 & A3 --> R[(Redis: sessions)]
    A1 & A2 & A3 --> DB[(Postgres)]
    A1 & A2 & A3 -.->|presigned URLs| S3[(Object storage)]
```

## Stage 3 · The database is slow (50k users)

**Problem:** DB CPU at 85%. Product pages take 900 ms.
**Fixes, in this order:**
1. `EXPLAIN ANALYZE` the slow queries and add the missing **indexes**. **Chapter 06** (often fixes most of it)
2. **Cache** product pages and hot queries (cache-aside, delete-on-write, jittered TTL). **Chapter 07**
3. Still read-heavy? Add **read replicas**, and keep read-your-own-writes for carts and orders. **Chapter 04**

## Stage 4 · Global users, heavy images (200k users)

**Problem:** users in Asia and the Americas wait seconds for images, and the origin bandwidth bill grows.
**Fix:** a **CDN** in front of object storage and static assets, with hashed filenames and long cache times. **Chapter 08**

## Stage 5 · Checkout is slow and fragile (500k users)

**Problem:** placing an order sends emails, generates invoices and notifies the warehouse inline. That takes 4 s, and when the email provider is down, orders fail.
**Fix:** save the order + an **outbox** row in one transaction, return immediately, and let **workers** pull from a **queue** for emails, invoices and warehouse. Add a **DLQ**. **Chapter 09**

## Stage 6 · Duplicate charges appear

**Problem:** mobile retries and queue redeliveries cause double charges and double emails.
**Fix:** **idempotency keys** on `POST /orders` and payments, dedupe tables in workers, and the key passed through to the payment provider. **Chapter 10**

## Stage 7 · An outage at the payment provider takes down the whole site

**Problem:** the payment API hangs, threads pile up, and even product browsing dies.
**Fix:** **timeouts** everywhere, **retries with backoff + jitter** at one layer, a **circuit breaker** + fallback, and **bulkheads** (a separate pool for payment calls). **Chapter 11**

## Stage 8 · Scrapers and abuse

**Problem:** a scraper sends 3k req/s and a bot hammers `/login`.
**Fix:** **rate limiting**: IP limits at the CDN/WAF, token bucket per API key at the gateway, strict limits on login. **Chapter 12**

## Stage 9 · "Something is slow" and nobody knows where

**Fix:** metrics (golden signals per component), structured logs with trace IDs, distributed tracing, SLOs and symptom-based alerts. **Chapter 13**

## Stage 10 · Orders table at 8 TB, write-heavy

**Problem:** the primary can't keep up with writes, and indexes no longer fit in RAM.
**Fix (last resort):** first vertical partitioning (orders into their own DB) and archiving old data. Then **shard** orders by `customer_id` (or move to distributed SQL), with analytics fed from events into a separate data warehouse (a database built for analytics, like BigQuery). **Chapter 05**

## The final picture

```mermaid
flowchart TB
    U[Users worldwide] --> CDN["CDN + WAF<br/>static cache · IP rate limits · TLS"]
    CDN -->|static / images miss| OBJ[(Object storage)]
    CDN -->|API| LB{{"Load balancer / API gateway<br/>per-key rate limits · health checks"}}

    LB --> APP["App servers (stateless)<br/>autoscaling min 2 · max N<br/>timeouts · retries · circuit breakers"]

    APP --> REDIS[("Redis<br/>cache · sessions · rate-limit counters")]
    APP -->|writes| PRIM[(Postgres primary)]
    APP -->|reads| REP[(Read replicas)]
    PRIM -->|replication| REP
    APP -->|"order + outbox<br/>(1 transaction)"| PRIM

    PRIM --> RELAY[Outbox relay] --> Q[["Message queue"]]
    Q --> W["Workers (autoscale on queue depth)<br/>idempotent consumers"]
    Q --> DLQ[[DLQ]]
    W --> EXT["External APIs<br/>payments · email · warehouse"]
    W --> OBJ

    subgraph Observability
        MET[Metrics] --- LOG[Logs] --- TR[Traces]
    end
    APP & W & PRIM & Q -.-> Observability
```

## One request through the final system

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant CDN
    participant LB as LB / Gateway
    participant App
    participant C as Redis
    participant DB as Postgres
    participant Q as Queue
    participant W as Worker
    participant PSP as Payment API
    U->>CDN: POST /orders (Idempotency-Key: k1)
    CDN->>LB: forward (IP not rate limited)
    LB->>App: route to healthy instance (key within token bucket)
    App->>DB: INSERT idempotency key k1 (UNIQUE)
    App->>DB: one transaction: INSERT order + INSERT outbox
    App->>C: DEL cart:42
    App-->>U: 202 Accepted, order 812 (≈40 ms)
    DB-->>Q: relay publishes order.created
    Q->>W: deliver (at-least-once)
    W->>W: already processed msg? no → continue
    W->>PSP: charge (timeout 2 s, key k1, breaker closed)
    PSP-->>W: ok
    W->>DB: order 812 = paid + mark msg processed
    W->>Q: ACK
```

## Final quiz: mixed scenarios

<details>
<summary><b>1. Your homepage is slow for everyone. DB CPU is 20%, app CPU is 20%, but p99 latency is 3 s. Where do you look?</b></summary>

Something the app waits on: an external API, Redis, connection pool exhaustion (waiting for a DB connection, not on the DB itself), or a lock (one request waiting for another to release a row). Traces show which hop takes the time. Low CPU plus high latency almost always means waiting, not computing.
</details>

<details>
<summary><b>2. A flash sale is planned for tomorrow at 10:00 with an expected 20× traffic. What do you do today?</b></summary>

Scheduled scale-out before 10:00 (app + workers), warm caches for the sale products, verify the DB can survive cache misses (or add replicas), put product pages on the CDN with short TTLs, set rate limits and load shedding for non-critical features, make checkout idempotent, and get a dashboard and on-call ready. Load-test (simulate the expected traffic) beforehand if you can.
</details>

<details>
<summary><b>3. A product's price changed, but some users still see the old price for 10 minutes. What are the possible causes?</b></summary>

A cache TTL with no delete-on-write, a CDN caching the product page or API response, replication lag (unlikely for 10 minutes), or a browser cache. Fix it by invalidating on write (app cache + CDN purge or short TTL) and never trusting a cached price at checkout. Re-read it from the primary.
</details>

<details>
<summary><b>4. Read replicas, cache or sharding for a read-heavy, 200 GB database?</b></summary>

Indexes first, then cache, then read replicas. Sharding solves write and size problems, and 200 GB of mostly reads has neither.
</details>

<details>
<summary><b>5. Your email worker sometimes sends the same receipt twice. Name two causes and two fixes.</b></summary>

Causes: at-least-once redelivery after a crash before ACK, a visibility timeout shorter than the processing time, or the outbox relay publishing twice. Fixes: a dedupe table keyed by message/order ID, checked and written transactionally, a visibility timeout longer than the max processing time, and passing an idempotency key to the email provider if it supports one.
</details>

<details>
<summary><b>6. During an outage of the recommendations service, the whole product page fails. What patterns were missing?</b></summary>

A timeout, a circuit breaker with a fallback (hide the recommendations widget or show cached "popular items"), and a bulkhead. Non-critical dependencies should degrade gracefully and never take down the critical path.
</details>

<details>
<summary><b>7. Autoscale workers on CPU or queue depth? And the API?</b></summary>

Workers: queue depth or oldest-message age. API: requests per instance or CPU, plus latency guardrails. Each scales on the signal that reflects its own backlog.
</details>

<details>
<summary><b>8. You have a tiny team. Which pieces of this final picture would you not build yourself?</b></summary>

Almost all of them should be managed: database (with replicas and failover), Redis, queue, object storage, CDN, load balancer, monitoring. Your team builds the app logic and the decisions (keys, TTLs, idempotency, timeouts). Running Kafka or doing database failover yourself is a job of its own.
</details>

---

## Bonus: the same ideas in LLM inference

Everything here shows up again when serving large language models (LLMs) on GPUs. This bonus assumes you know a little about how they run; terms like KV cache and TTFT (time to first token) belong to that world, so skip the table if they're new:

| Classic concept | In LLM inference |
|-----------------|------------------|
| Vertical scaling | Bigger GPU (H100 → B200), more VRAM |
| Horizontal scaling | More replicas of the model server |
| Sharding | Tensor / pipeline parallelism: splitting one model across GPUs |
| Load balancing | Routing by KV-cache / prefix affinity, not just round robin |
| Caching | KV cache, prefix caching, semantic response caching |
| Autoscaling | Scale on queue length / concurrent sequences, with cold starts of minutes (weights loading) |
| Queues | Request queues + continuous batching in the scheduler |
| Rate limiting | Requests/min **and** tokens/min per key |
| Timeouts & retries | Streaming timeouts, retrying on 429/overloaded with backoff |
| Monitoring | TTFT, inter-token latency, tokens/sec, GPU memory, queue time |

A good next step is a bridge chapter in the inference-engineering repo that builds on this table.
