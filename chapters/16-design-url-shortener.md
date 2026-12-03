# 16 · Design a URL shortener (bit.ly)

The classic warm-up question. Small enough to finish, deep enough to show caching, ID generation and hot keys.

## 1 · Requirements

**Functional**
- Shorten a long URL → `sho.rt/aZ3kP9`
- Visiting the short URL redirects to the long one
- Optional: custom alias, expiry
- Out of scope: user accounts, detailed analytics UI

**Non-functional**
- **Reads ≫ writes** (≫ means "much more than") (people click far more than they create)
- Redirect latency < 50 ms p99, highly available (a broken link is a broken product)
- Short codes must be unique and should not be guessable in sequence

## 2 · Estimates

- 100M new links/month → **~40 writes/sec**
- 100:1 read:write → **~4,000 redirects/sec**, ~20k at peak
- ~500 bytes per row × 6B links (5 years) ≈ **3 TB**
- Hot set: a small % of links get most clicks, so **caching works extremely well**

## 3 · API

```
POST /api/links  {long_url, alias?, expires_at?}  → 201 {code, short_url}
GET  /{code}                                     → 302 Location: long_url
```

**301 or 302?** Both are redirect status codes: they tell the browser "go to this other URL instead". A 301 (permanent) is cached by browsers, so it's fewer requests to you but you lose click counts and can't change the target later. Most shorteners use **302** so every click passes through them.

## 4 · Data model

```
links
  code        TEXT PRIMARY KEY   -- 'aZ3kP9'
  long_url    TEXT
  created_at  TIMESTAMP
  expires_at  TIMESTAMP NULL
```

The only hot query is `SELECT long_url WHERE code = ?`, a primary key lookup (the primary key is the column that uniquely identifies each row, so the database finds it instantly). That's perfect for a key-value store or a simple Postgres table, sharded by `code` (hash) later if needed.

## 5 · High-level design

```mermaid
flowchart LR
    U[Browser] --> CDN["CDN / edge<br/>(optional: cache popular redirects)"]
    CDN --> LB{{Load balancer}}
    LB --> R["Redirect service<br/>(stateless)"]
    LB --> W["Create service<br/>(stateless)"]
    R --> C[("Redis cache<br/>code → long_url")]
    R -->|miss| DB[(Links DB)]
    W --> IDG[ID generator]
    W --> DB
    R -.->|click event| Q[[Queue]] -.-> A[(Analytics store)]
```

**Redirect path:** cache → (miss) DB → fill cache → 302. Click events go to a queue so analytics never slow down the redirect (chapter 09).

## 6 · Deep dives

### How to generate the short code

| Approach | How | Pros | Cons |
|---|---|---|---|
| **Hash the URL** (run it through MD5, a common hash function, and keep 7 characters) | `base62(md5(url))[:7]` | Same URL → same code | Collisions (two URLs getting the same code) must be detected and retried |
| **Counter + base62** | Global ID 125 → `"21"` | No collisions, short | A single counter is a bottleneck; sequential codes are guessable |
| **Pre-allocated ID ranges** | Each server grabs 1,000 IDs at a time from a coordinator | Fast, no collisions | IDs lost if a server crashes (fine) |
| **Random 7 chars + unique check** | Random base62, insert with a UNIQUE constraint, retry on conflict | Simple, unguessable | Rare retries |

**Base62** (`a-z A-Z 0-9`): 7 characters give 62⁷ ≈ **3.5 trillion** codes, plenty.

A good answer: **ID ranges or random + a UNIQUE constraint**, optionally shuffling the counter (multiply by a large prime modulo 62⁷) so codes aren't sequential.

### Caching

- Cache-aside with a long TTL (links rarely change), LRU eviction
- 20% of links probably get 80% of traffic, so a few GB of Redis covers the hot set
- Cache "not found" briefly to stop scanners from hammering the DB (cache penetration, chapter 07)

### Hot links

A link goes viral at 50k clicks/sec on one key:
- An edge/CDN cache for the redirect (with 302 and a short `max-age`)
- An in-process cache on each redirect server for the top N codes

### Abuse

- **Rate limit** creation per IP / API key (chapter 12)
- Scan URLs against malware/phishing lists in the background (asynchronously), and disable bad codes
- Make codes non-sequential so people can't enumerate everyone's links

### Expiry

Check `expires_at` on read (treat as 404), and clean up with a background job.

## 7 · Wrap-up

- Reads: CDN → in-process → Redis → DB. The DB sees a tiny fraction of the traffic.
- Writes: ~40/sec, easy. One DB plus replicas for years. Shard by hash(code) only if the data grows to many TB.
- Monitor: redirect p99, cache hit rate, 404 rate, creation rate per key (abuse).

## When X vs when Y

<details>
<summary><b>Q1. Hash the long URL or use a counter?</b></summary>

Hashing gives the same code for the same URL (deduplication) but needs collision handling, and two users shortening the same URL share a code (bad if links have owners or analytics). A counter or ID ranges are collision-free and simpler at scale. Most real systems use generated IDs and only dedupe if required.
</details>

<details>
<summary><b>Q2. 301 or 302?</b></summary>

302 if you want analytics or the ability to change or expire targets. Every click reaches you. 301 if you want to minimise traffic and the mapping never changes.
</details>

<details>
<summary><b>Q3. Where does click analytics go?</b></summary>

Not in the redirect's critical path. Publish an event to a queue/stream and aggregate it asynchronously into an analytics store (ClickHouse, BigQuery). The redirect stays fast even if analytics is down.
</details>
