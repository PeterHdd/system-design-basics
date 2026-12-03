# 12 · Rate limiting

## The problem

One client can ruin it for everyone:

- A buggy script calls your API 5,000 times a second
- A scraper (a bot that copies your data) downloads your whole catalog
- A bot tries a million passwords on `/login`
- A single customer's spike eats all the capacity for everyone else
- Retry storms (chapter 11) from your own clients

Autoscaling (chapter 03) would just scale out and send you the bill.

## The idea

**Limit how many requests a client can make in a time window.** Over the limit, reject quickly with:

```
HTTP/1.1 429 Too Many Requests
Retry-After: 12
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 0
```

Rejecting is cheap. Doing the work is expensive. Rate limiting protects **availability** and **fairness**, and controls **cost**.

## Who is "a client"?

The **key** you limit by:

- API key (a secret string that identifies a customer's program) / user ID (best for authenticated APIs, and fair per customer)
- IP address (for anonymous traffic; careful: many users can share one IP, for example behind a mobile carrier or an office network)
- Key + endpoint (stricter on `/login`, looser on `GET /products`)
- Tenant / plan tier (free: 60/min, pro: 1,000/min)

## Algorithms

### Fixed window

Count requests per clock minute: `counter[user][12:01]`.

- ✅ Dead simple: one counter with an expiry
- ❌ **Burst at the edges:** 100 requests at 12:00:59 and 100 at 12:01:00 means 200 in 2 seconds

### Sliding window

Count over the *last* 60 s rather than the clock minute (keep a log of timestamps, or blend the previous window's count into the current one).

- ✅ Smooth, no edge bursts
- ❌ More memory and computation (a log), or an approximation (the counter version)

### Token bucket: the most common

```mermaid
flowchart TB
    R["Refill: +10 tokens / sec"] --> B[("Bucket<br/>capacity 100 tokens")]
    Req[Incoming request] --> C{Token available?}
    B --- C
    C -->|"yes → take 1"| OK[✅ allow]
    C -->|no| No[❌ 429]
```

- Tokens drip in at a steady **rate**, up to a max **capacity**. Each request takes one.
- ✅ Allows **bursts** up to the capacity, then enforces the average rate. Matches real usage (a page load fires 20 calls at once).
- ✅ Cheap: store just `(tokens, last_refill_time)` per key.
- Used by AWS, Stripe and most **API gateways** (front-door services that check keys and limits before requests reach your app).

### Leaky bucket

Requests go into a queue that drains at a fixed rate. Output is perfectly smooth, which is good for protecting a fragile downstream system. Bursts wait in the queue or get dropped.

| Algorithm | Bursts | Precision | Memory | Typical use |
|-----------|--------|-----------|--------|-------------|
| Fixed window | 2× at edges | Low | Tiny | Quick and simple limits |
| Sliding window | No | High | Medium | Strict quotas |
| **Token bucket** | Allowed up to capacity | Good | Tiny | **APIs (default)** |
| Leaky bucket | Smoothed out | Good | Queue | Protecting a downstream system |

Try it: [`demos/rate_limiter.py`](../demos/rate_limiter.py).

<!-- sim:token-bucket -->

## Where to enforce it

```mermaid
flowchart LR
    U[Clients] --> E["CDN / WAF<br/>IP limits, DDoS"]
    E --> G["API gateway / LB<br/>per API key, per plan"]
    G --> A["App<br/>per user + endpoint,<br/>business rules"]
    A --> D["Before expensive deps<br/>e.g. protect LLM / payment API quota"]
```

Several layers: **coarse and cheap at the edge, precise and business-aware deeper in.**

### Distributed rate limiting

With 10 app servers, each one counting separately lets a client do 10× the limit. Options:

- **Central counter in Redis** (Redis's `INCR` adds 1 to a counter in one uninterruptible step and `EXPIRE` resets it after the window; a small Lua script can run a whole token bucket inside Redis). Accurate, but adds a network hop. If Redis is down, decide whether to **fail open** (allow) or **fail closed** (block).
- **Local limits** = global ÷ number of servers. No coordination, approximate.
- Enforce at the gateway, which sees all traffic.

## Related: load shedding

Rate limiting is per client. **Load shedding** is for the system as a whole: when the system itself is overloaded, drop low-priority work (analytics, prefetch) first to keep critical paths (checkout, login) alive.

## When X vs when Y

<details>
<summary><b>Q1. Token bucket or fixed window for a public API?</b></summary>

Token bucket. It allows the natural bursts of real clients while enforcing the average rate, and it avoids the edge spike of fixed windows. Fixed window is fine for simple internal limits like "5 password resets per hour".
</details>

<details>
<summary><b>Q2. Rate-limit by IP or by API key?</b></summary>

By API key or user for authenticated traffic: fair, and it can't be dodged by switching IPs, and it doesn't punish users who share an IP. Use IP for unauthenticated endpoints (login, signup) and as an edge-level abuse shield.
</details>

<details>
<summary><b>Q3. Redis (your rate limiter store) is down. Fail open or closed?</b></summary>

It depends on what the limit protects. For a general API, fail open: briefly losing limits is better than a full outage. For login brute-force protection or an expensive paid dependency (an LLM API bill), fail closed or fall back to a strict local limit.
</details>

<details>
<summary><b>Q4. You serve an LLM API (a large language model, like the ones behind AI chatbots). Requests per minute or tokens per minute?</b></summary>

Both, but tokens matter more. One request can be 50 tokens or 100k tokens, so requests alone don't reflect cost or GPU load. LLM providers limit RPM and TPM (input and output) together, with token-bucket-style refill.
</details>
