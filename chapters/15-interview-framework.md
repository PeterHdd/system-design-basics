# 15 · How to approach a design interview

Chapters 01-14 gave you the building blocks. Design interviews ("design Uber", "design a URL shortener") test whether you can **pick the right blocks for a specific problem and explain the trade-offs out loud**. There's no single correct answer. Interviewers grade your process.

## The framework (45-60 minutes)

```mermaid
flowchart LR
    A["1 Requirements<br/>~5 min"] --> B["2 Estimates<br/>~5 min"]
    B --> C["3 API<br/>~5 min"]
    C --> D["4 Data model<br/>~5 min"]
    D --> E["5 High-level design<br/>~10 min"]
    E --> F["6 Deep dives<br/>~15 min"]
    F --> G["7 Wrap-up<br/>trade-offs, failures"]
```

### 1 · Requirements: never skip this

Ask questions until the problem is small enough to design in 45 minutes.

- **Functional:** what must the system do? Pick 3-4 core features and state what you're leaving out. "Users shorten URLs and get redirected. Custom aliases are a nice-to-have, and analytics are out of scope."
- **Non-functional:** how well it must work: scale, latency, availability (how often it's up) and consistency (whether everyone sees the newest data right away). "Redirects must be < 50 ms at p99 (chapter 13), 99.99% available. A new link can take a second to work everywhere."

> The most common failure is starting to draw boxes before knowing what you're building.

### 2 · Back-of-the-envelope estimates

Quick, rough math you could do on the back of an envelope.

Rough numbers decide the architecture. Round aggressively.

| Handy number | Value |
|---|---|
| Seconds per day | ~100,000 (86,400) |
| 1 million requests/day | ~12 per second |
| 1 billion requests/day | ~12,000 per second |
| Peak traffic | ~2-5× average |
| 1 KB × 1 billion | 1 TB |

**Example:** 100M new links/month → ~40 writes/sec. A 100:1 read ratio → ~4,000 reads/sec, ~10-20k at peak. 500 bytes per link × 100M × 12 months × 5 years ≈ **3 TB**. This tells you: reads dominate (caching!), and the data fits on a few machines.

<!-- sim:estimator -->

### 3 · API

Define the main endpoints. It forces clarity.

```
POST /links          {long_url, custom_alias?}  → {short_url}
GET  /{code}         → 301/302 redirect
```

### 4 · Data model

Tables or documents (JSON-like records, as in MongoDB), the key fields, the **access patterns** (which queries you'll run, and how often), and therefore which indexes or shard keys you need (chapters 05-06).

### 5 · High-level design

Draw the request flow end to end: client → CDN/LB → services → cache → DB → queues. Keep it simple at first, then make sure it works for the core features.

### 6 · Deep dives

The interviewer picks, or you propose, the 2-3 hardest parts: hot keys, consistency, a geo index (finding things near a location), fan-out (one action that must reach many users, like a post going to every follower), the failure of component X. **This is where chapters 04-13 earn you points.**

### 7 · Wrap-up

Bottlenecks, failure modes, monitoring, what you'd do next with 10× the traffic.

## What good sounds like

- **State trade-offs out loud.** "A cache here cuts DB reads by about 95%, at the cost of up to 60 s of staleness, which is fine for redirects."
- **Justify each component with a requirement or a number.** "We need a queue because…"
- **Start simple, then evolve.** Exactly the chapter 14 approach.
- **Know what you'd measure** (chapter 13).

## When X vs when Y

<details>
<summary><b>Q1. The interviewer says "Design Twitter." What's your first sentence?</b></summary>

A clarifying question, not a component. For example: "Let me scope this. Should I focus on posting tweets and the home timeline, and leave out search, DMs and ads? And roughly how many daily active users?"
</details>

<details>
<summary><b>Q2. 50M daily users each make 20 requests a day. Average and peak QPS (queries, or requests, per second)?</b></summary>

50M × 20 = 1B requests/day ÷ ~100k seconds ≈ 10,000 QPS on average, and maybe 30-50k at peak. That's too much for one DB without caching, but very manageable with stateless app servers, a cache and replicas.
</details>

<details>
<summary><b>Q3. SQL or NoSQL in an interview?</b></summary>

SQL databases (Postgres, MySQL) store tables with fixed columns and let you combine them freely. NoSQL is a loose name for everything else, such as key-value stores that look a value up by its key very fast. Pick one based on access patterns and say why. Relational (Postgres) for relationships, transactions and flexible queries. Key-value / wide-column (DynamoDB, Cassandra) for massive scale on simple key lookups with predictable access patterns. "Postgres until it doesn't fit" is a perfectly good answer when you explain where it stops fitting.
</details>
