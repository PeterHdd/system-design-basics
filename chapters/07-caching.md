# 07 · Caching

## The problem

Your queries are indexed and fast. But the homepage runs the same "top products" query **50,000 times a minute** and gets the same answer every time. The database does identical work over and over.

## The idea: keep hot answers in memory

A **cache** is a fast store holding copies of data that's expensive to fetch or compute. It keeps data in memory (RAM) instead of on disk, which is why it's fast.

The usual choice is **Redis** (or Memcached): a separate server that stores keys and values in memory, like a giant shared dictionary. You `SET product:42 "{...}"` once, and every app server can `GET product:42` in well under a millisecond.

RAM access is around 100 ns (nanoseconds, billionths of a second) and a Redis call around 0.5 ms, compared with a DB query that takes milliseconds and consumes DB resources.

## Where caches live

```mermaid
flowchart LR
    B[Browser cache] --> CDN[CDN edge cache]
    CDN --> LB{{Load balancer}}
    LB --> App[App server<br/>in-process cache]
    App --> R[(Redis / Memcached<br/>shared cache)]
    App --> DB[(Database<br/>+ its own buffer cache)]
```

Every layer can cache. This chapter is about the **shared application cache** (Redis). CDNs are chapter 08.

## Patterns

### Cache-aside (lazy loading): the default

```mermaid
sequenceDiagram
    participant App
    participant C as Cache (Redis)
    participant DB
    App->>C: GET product:42
    alt cache HIT
        C-->>App: data ✅ (fast)
    else cache MISS
        C-->>App: nil
        App->>DB: SELECT … WHERE id = 42
        DB-->>App: row
        App->>C: SET product:42 (TTL 5 min)
    end
```

- The app checks the cache first. If the data is there (a **hit**), it's done. If not (a **miss**), it reads the DB and stores the result in the cache for next time.
- ✅ Only caches what's actually requested. If the cache dies, the app still works (just slower).
- ❌ The first request is always slow, and data can be **stale** (out of date) until the TTL (an expiry time you set on each cached value) runs out or you **invalidate** it (delete it on purpose).

### Write-through

The app writes to the cache *and* the DB together on every update.

- ✅ The cache is always fresh
- ❌ Every write pays double, and you cache data nobody may read

### Write-behind (write-back)

The app writes to the cache, and the cache flushes to the DB later in batches.

- ✅ Very fast writes
- ❌ **Data is lost if the cache dies before flushing.** Only use it for data you can afford to lose (counters, analytics).

## The hard part: invalidation

> "There are only two hard things in computer science: cache invalidation and naming things."

When the data changes, the cached copy is wrong. Options:

| Strategy | How | Trade-off |
|----------|-----|-----------|
| **TTL** | Expire after N seconds | Simple, but stale for up to N seconds |
| **Delete on write** | On update: write the DB, then `DEL key` | Fresh. You must catch every code path that writes |
| **Versioned keys** | `product:42:v7`, bump the version on change | Old keys just age out |
| **Event-driven** | DB change → event → invalidate | Decoupled, but more moving parts |

Common practice: **delete on write + a TTL as a safety net.** Delete rather than update the cached value, because two updates running at the same moment can otherwise leave the older value in the cache.

## Failure modes

### Cache stampede (thundering herd)

A popular key expires, and 10,000 requests miss at the same moment and all hit the DB.

```mermaid
flowchart LR
    K["hot key expires ⏰"] --> M1[req 1 miss] & M2[req 2 miss] & M3[… req 10,000 miss]
    M1 & M2 & M3 --> DB[(DB 💥)]
```

Fixes:
- **Lock / single flight:** only one request recomputes, and the others wait or get the stale value
- **Jittered TTLs:** `300 s ± random(30)`, so keys don't all expire together
- **Refresh early** in the background before expiry

### Other issues

- **Cache penetration:** requests for keys that don't exist (`id = -1`) always miss and always hit the DB. Cache the "not found" too, for a short time.
- **Hot key:** one key gets so much traffic it overloads a single Redis node. Keep a small in-process copy (inside the app's own memory) on each app server, or replicate the key.
- **Cold start:** after a deploy (releasing a new version) or restart, the empty cache sends all traffic to the DB. Warm the cache up first.
- **Eviction:** when memory is full the cache throws something out (evicts it), usually by **LRU** (least recently used). Size the cache so your **hot set**, the data that's requested most, fits.

Try it: [`demos/cache_aside.py`](../demos/cache_aside.py).

<!-- sim:cache -->

## What to cache, and what not

✅ Read-heavy data that changes rarely: product details, user profiles, config, rendered pages, expensive aggregations, session data, results of slow external API calls.

❌ Data that must be exactly current: account balances at checkout, inventory at the moment of purchase. Also data that's written more than it's read, and anything personal stored under a shared key (data leaks!).

## When X vs when Y

<details>
<summary><b>Q1. Cache-aside or write-through for user profiles (read 1000× per edit)?</b></summary>

Cache-aside with delete-on-write. Reads dominate, you only cache profiles people look at, and a deleted key gets refilled on the next read. Write-through would put rarely viewed profiles in the cache for nothing.
</details>

<details>
<summary><b>Q2. Short TTL (10 s) or long TTL (1 hour)?</b></summary>

It depends on how stale the data can be and how often it's read. Prices in a sale should be seconds or event-invalidated. A blog post can be hours. Short TTLs mean more DB load and fresher data, long TTLs the reverse. With delete-on-write you can use long TTLs safely.
</details>

<details>
<summary><b>Q3. Redis goes down. What should happen?</b></summary>

With cache-aside the app should fall back to the DB, slower but working. Make sure the DB can survive that load (that's the real test), use short timeouts on cache calls (chapter 11), and consider a circuit breaker (stop calling something that's clearly broken, chapter 11) so you don't wait on a dead Redis.
</details>

<details>
<summary><b>Q4. In-process cache (in app memory) or shared Redis?</b></summary>

In-process is faster (no network), but each server has its own copy, so invalidation is harder and they can disagree. Use it for tiny, very hot, rarely changing data (config, feature flags: on/off switches for features, chapter 19) with short TTLs. Use Redis for anything that needs to be consistent across servers or is large.
</details>
