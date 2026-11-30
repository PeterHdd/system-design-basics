# System Design Basics

System design from scratch. We start with **one server handling one request** and add one piece at a time, only when a real problem forces us to.

Every chapter follows the same shape:

1. **The problem**: what breaks with the design we have so far
2. **The idea**: the new piece, with a diagram
3. **How it works**: the mechanics, trade-offs and failure modes
4. **When X vs when Y**: questions to answer yourself before opening the answer

Diagrams are [Mermaid](https://mermaid.js.org/), so GitHub renders them directly.

## The path

```mermaid
flowchart LR
    A[1 One server] --> B[2 Vertical vs horizontal]
    B --> C[3 Load balancer & autoscaling]
    C --> D[4 Replication]
    D --> E[5 Sharding]
    E --> F[6 Indexes]
    F --> G[7 Caching]
    G --> H[8 CDN & object storage]
    H --> I[9 Message queues]
    I --> J[10 Idempotency]
    J --> K[11 Timeouts & retries]
    K --> L[12 Rate limiting]
    L --> M[13 Monitoring]
    M --> N[14 Putting it together]
```

| # | Chapter | Problem it solves |
|---|---------|-------------------|
| 01 | [One server, one request](chapters/01-one-server.md) | What actually happens when you hit enter |
| 02 | [Vertical vs horizontal scaling](chapters/02-vertical-vs-horizontal-scaling.md) | The server is too small |
| 03 | [Load balancers, scale out / scale in](chapters/03-load-balancing-and-autoscaling.md) | Traffic goes up and down |
| 04 | [Database replication](chapters/04-database-replication.md) | The database is the new bottleneck (reads) |
| 05 | [Sharding](chapters/05-sharding.md) | The data or the writes no longer fit on one machine |
| 06 | [Indexes](chapters/06-indexes.md) | Queries are slow even on one machine |
| 07 | [Caching](chapters/07-caching.md) | Same data, read over and over |
| 08 | [CDN & object storage](chapters/08-cdn-and-object-storage.md) | Big files and far-away users |
| 09 | [Message queues](chapters/09-message-queues.md) | Slow work blocks the user |
| 10 | [Idempotency](chapters/10-idempotency.md) | The same request arrives twice |
| 11 | [Timeouts, retries, circuit breakers](chapters/11-timeouts-retries.md) | Dependencies are slow or down |
| 12 | [Rate limiting](chapters/12-rate-limiting.md) | One client can take everything |
| 13 | [Monitoring](chapters/13-monitoring.md) | You can't fix what you can't see |
| 14 | [Putting it all together](chapters/14-putting-it-together.md) | The full system, built step by step |

## Runnable demos

Small Python files, standard library only. Run with `python3 demos/<file>.py`.

| Demo | Chapter |
|------|---------|
| [`consistent_hashing.py`](demos/consistent_hashing.py) | 05 Sharding |
| [`cache_aside.py`](demos/cache_aside.py) | 07 Caching |
| [`idempotency.py`](demos/idempotency.py) | 10 Idempotency |
| [`retries.py`](demos/retries.py) | 11 Timeouts & retries |
| [`rate_limiter.py`](demos/rate_limiter.py) | 12 Rate limiting |

## Numbers worth knowing

Rough orders of magnitude. Close enough to reason with, not exact.

| Operation | Time |
|-----------|------|
| Read from RAM | ~100 ns |
| Read 1 MB sequentially from RAM | ~0.01-0.1 ms |
| Round trip inside a data center | ~0.5 ms |
| Read from SSD (random) | ~0.1 ms |
| Redis GET over the network | ~0.5-1 ms |
| Simple indexed DB query | ~1-5 ms |
| DB query with a full table scan on millions of rows | 100 ms - seconds |
| Round trip Frankfurt ↔ US East | ~90 ms |
| Round trip Europe ↔ Australia | ~250-300 ms |

The takeaway: memory beats disk, a local network beats a long-distance one, and a missing index beats everything else as the cause of slow systems.
