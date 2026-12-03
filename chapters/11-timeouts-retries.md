# 11 · Timeouts, retries & circuit breakers

## The problem

Your system now talks over the network to lots of things: DB, Redis, queue, payment API, email API, other services. **Networks and dependencies fail all the time**, and the worst failure isn't "down", it's **slow**.

```mermaid
sequenceDiagram
    participant U as Users
    participant API as API (200 worker threads)
    participant P as Slow dependency
    U->>API: request 1
    API->>P: call…
    Note over P: hangs for 60 s
    U->>API: request 2…200
    API->>P: call… (all waiting)
    Note over API: all 200 threads stuck waiting
    U->>API: request 201
    API--xU: ❌ no threads left, whole API down
```

One slow dependency took down the **whole** API, including endpoints that don't even use it. That's a **cascading failure**.

## Timeouts: never wait forever

**Every network call needs a timeout.** Many libraries default to *none*, or to minutes.

| Timeout | What it limits |
|---------|----------------|
| Connect timeout | How long to wait to establish a connection (short: ~1 s) |
| Read/request timeout | How long to wait for the response |
| Overall deadline | Total budget for the user request, including retries |

How to choose: look at the dependency's **p99 latency**. Line up all its requests from fastest to slowest. **p50** is the one in the middle (half are faster). **p99** is slower than 99% of them, so only 1 request in 100 is slower still. Averages hide the slow ones; percentiles show them (chapter 13 goes deeper). Set the timeout a bit above the p99. If p99 is 300 ms, a 1 s timeout is reasonable. 30 s is not.

**Deadline propagation:** if the user request has a 2 s budget and 1.5 s are used up, the next call further down the chain (downstream) gets 0.5 s, not its own full 2 s.

## Retries: try again, carefully

Many failures are **transient** (a blip, a restarting instance, a lost packet, a small chunk of network data), and a retry fixes them.

### What to retry

Status codes starting with 4 mean the request itself was wrong, so retrying won't help. Codes starting with 5 mean the server had a problem and it might work next time: `503` means "temporarily unavailable", and `502` / `504` mean a server in the middle got a bad answer or no answer.

| Retry ✅ | Don't retry ❌ |
|---------|---------------|
| Timeouts, connection errors | 400 Bad Request (it'll fail again) |
| 502, 503, 504 | 401 / 403 / 404 |
| 429 Too Many Requests (after the `Retry-After` delay) | 422 validation errors |
| | Non-idempotent operations **without** an idempotency key (chapter 10) |

### How to retry: exponential backoff + jitter

Retrying immediately, many times, from every client at once is how you knock a recovering service down again (a **retry storm**).

```mermaid
xychart-beta
    title "Wait before each retry (exponential backoff)"
    x-axis ["retry 1", "retry 2", "retry 3", "retry 4", "retry 5"]
    y-axis "seconds" 0 --> 17
    bar [1, 2, 4, 8, 16]
```

```
delay = min(cap, base * 2^attempt)
delay = random(0, delay)      ← "full jitter": spreads clients out
```

- **Exponential:** give the dependency more time to recover with each attempt
- **Jitter:** a random spread so a thousand clients don't all retry in the same millisecond
- **Max attempts:** usually 3-5, then fail
- **Retry budget:** retry only if retries are under ~10% of total traffic, so retries can't multiply load during an outage

> ⚠️ **Retry amplification.** If each of 4 layers retries 3 times, one user click can turn into 3⁴ = 81 calls at the bottom. **Retry at one layer** (usually closest to the user or the edge), not at every layer.

Try it: [`demos/retries.py`](../demos/retries.py).

## Circuit breakers: stop calling what's broken

If a dependency is clearly down, retrying every call just adds load and makes every user wait for the timeout. A **circuit breaker** fails fast instead. It works like the breaker in your house: **closed** means calls flow normally, **open** means calls are blocked and fail immediately, and **half-open** lets a few test calls through to see whether the dependency has recovered.

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed --> Open: failures > threshold<br/>(e.g. 50% of last 20 calls)
    Open --> HalfOpen: after cooldown (e.g. 30 s)
    HalfOpen --> Closed: trial call succeeds
    HalfOpen --> Open: trial call fails
    note right of Closed: normal, calls go through
    note right of Open: fail immediately,<br/>don't call the dependency
    note right of HalfOpen: let a few trial calls through
```

While the breaker is open you serve a **fallback**: cached data, a default, a degraded feature ("recommendations unavailable"), or a clear error. Fast.

<!-- sim:retries -->

## Bulkheads: contain the damage

Give each dependency its **own** limited pool of **threads** (workers inside your app, each handling one request at a time) or connections. If the payment API hangs, it can only exhaust *its* pool of 20, and the other 180 threads keep serving everything else. (Named after ship compartments: one flooded compartment doesn't sink the ship.)

```mermaid
flowchart LR
    API[API] --> P1["pool: payments (20)"] --> PAY[Payment API 🐢]
    API --> P2["pool: search (50)"] --> S[Search ✅]
    API --> P3["pool: DB (100)"] --> DB[(DB ✅)]
```

## Putting the four together

```mermaid
flowchart LR
    Call[Outgoing call] --> CB{Circuit<br/>breaker open?}
    CB -->|yes| FB[Fallback / fail fast]
    CB -->|no| BH[Bulkhead pool slot]
    BH --> T[Call with timeout]
    T -->|ok| Done[✅]
    T -->|transient error| R{Retries left<br/>+ idempotent?}
    R -->|yes| W[Backoff + jitter] --> T
    R -->|no| FB
```

## When X vs when Y

<details>
<summary><b>Q1. A dependency's p50 is 80 ms and its p99 is 400 ms. Timeout at 100 ms, 1 s or 30 s?</b></summary>

About 1 s. 100 ms would time out healthy slow-ish calls (more than 1% of traffic). 30 s lets one bad dependency hold your threads for ages. Tune it from real latency data and revisit it.
</details>

<details>
<summary><b>Q2. Should `POST /orders` be retried automatically on timeout?</b></summary>

Only if it carries an idempotency key that the server honours. Otherwise a retry can create a duplicate order. With a key, retry with backoff. Without one, surface the error or check the status before retrying.
</details>

<details>
<summary><b>Q3. Retries or a circuit breaker?</b></summary>

Both, for different failures. Retries handle short blips (one call fails, the next works). A circuit breaker handles sustained outages (everything is failing, so stop trying for a while). Retries without a breaker during an outage just multiply load.
</details>

<details>
<summary><b>Q4. Your API, a service behind it and the DB client all retry 3 times. Problem?</b></summary>

Yes: amplification (3 × 3 × 3 = 27× load on the DB during trouble). Pick one layer to retry, usually the outermost, and make inner layers fail fast. Also use retry budgets.
</details>
