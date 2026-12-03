# 05 · Sharding

## The problem

Replication scaled reads. But:

- **Writes** all still hit one primary, and it's maxed out.
- **Data** no longer fits on one machine (say 20 TB and growing), or the indexes (lookup structures that make queries fast, chapter 06) no longer fit in RAM, so everything slows down.

## The idea: split the data

**Sharding** (horizontal partitioning) splits *rows* (individual records, like one user or one order) across several independent databases. Each shard holds a **subset** of the data and handles writes for that subset only.

```mermaid
flowchart TB
    App[App servers] --> Router{"Router<br/>which shard has user_id = 4821?"}
    Router -->|"users 1 – 1M"| S1[(Shard 1)]
    Router -->|"users 1M – 2M"| S2[(Shard 2)]
    Router -->|"users 2M – 3M"| S3[(Shard 3)]
    S1 --> S1R[(replica)]
    S2 --> S2R[(replica)]
    S3 --> S3R[(replica)]
```

Each shard is usually *also* replicated, so sharding and replication work together: sharding for write capacity and size, replication for reads and availability.

> Not to be confused with **vertical partitioning**, which splits *tables* (a table holds one kind of record, like `users` or `orders`) or *columns* (users on one DB, orders on another). That's often an easier first step.

## The most important decision: the shard key

The **shard key** is the column (a field every row has, like `user_id`) that decides where a row lives. A good key:

1. **Spreads data and load evenly**
2. **Keeps data that's queried together on the same shard**, so most queries hit one shard

## Strategies

### Range-based

`user_id 1-1M → shard 1`, `1M-2M → shard 2`, …

- ✅ Range queries are easy ("all orders from March")
- ❌ **Hot spots** (one shard getting most of the work). If the key is time or an increasing ID, *all new writes* go to the last shard.

### Hash-based

`shard = hash(user_id) % N`

A **hash** function turns any value into a big, random-looking number, and the same input always gives the same number. `% N` (modulo) keeps the remainder after dividing by N, the number of shards, so the result is a shard number from 0 to N-1.

- ✅ Even spread
- ❌ Range queries must ask every shard
- ❌ **Changing N moves almost every key.** Going from 4 to 5 shards changes `hash % N` for ~80% of keys, which means a huge data migration.

### Consistent hashing (fixes the resharding problem)

Put shards *and* keys on a ring. A key belongs to the next shard clockwise.

```mermaid
flowchart LR
    subgraph Ring["Hash ring (0 → 2³²)"]
        direction LR
        A((Shard A<br/>pos 10)) --> K1[key x<br/>pos 25] --> B((Shard B<br/>pos 40)) --> K2[key y<br/>pos 55] --> C((Shard C<br/>pos 70)) --> K3[key z<br/>pos 90] --> A
    end
```

- Key `x` (25) → next node clockwise is **B**. Key `y` → **C**. Key `z` → wraps around to **A**.
- **Add a shard D at position 60**: only keys between 40 and 60 move (from C to D). Everything else stays put.
- In practice every shard gets many **virtual nodes** on the ring so the load evens out.

Used by DynamoDB, Cassandra, Redis Cluster-like systems and CDNs. Try it: [`demos/consistent_hashing.py`](../demos/consistent_hashing.py).

<!-- sim:hash-ring -->

### Directory (lookup table)

A separate service stores `key → shard`.

- ✅ Total flexibility, so you can move individual heavy **tenants** (big customers in a product many companies share)
- ❌ Another component to keep available and fast (cache it heavily)

## What gets hard after sharding

| Problem | Why | Common answer |
|---------|-----|---------------|
| **Cross-shard queries** | "Top 10 products across all users" needs every shard | Scatter-gather (ask every shard, then merge the answers), or a separate analytics DB / search index fed by events |
| **Joins** (combining rows from two tables, like orders with their customers) | The related rows may live on different shards | Denormalize (store copies of related data together). Choose the key so related data sits together (shard by `tenant_id` and everything for that tenant lives on one shard) |
| **Transactions across shards** (several changes that must all happen or none) | No single DB can guarantee that all-or-nothing behaviour (atomicity) | Avoid them through key design, or use sagas (a chain of steps, each with an undo step) or the outbox pattern (chapter 09) |
| **Hot keys** | One celebrity / big customer gets 1000× the traffic | Split that key (`celebrity_id#1..#10`), cache it, or give it its own shard |
| **Rebalancing** | Shards fill unevenly | Consistent hashing, or many small logical shards mapped onto fewer machines |
| **Unique IDs** | Each shard counting 1, 2, 3… hands out duplicate IDs | IDs that are unique without coordination: Snowflake-style IDs or UUIDv7 (long random-looking IDs that still sort by time) |

> Sharding is a **one-way door**: hard to undo and it touches every query. Do it last, after indexes, caching, replicas, vertical scaling and vertical partitioning. Managed "distributed SQL" (databases that shard themselves behind a normal SQL interface: CockroachDB, Spanner, Vitess, Citus, Aurora Limitless) can hide much of this.

## When X vs when Y

<details>
<summary><b>Q1. A multi-tenant SaaS (many companies, each with its own users and data). What shard key?</b></summary>

`tenant_id`. Nearly every query is scoped to one tenant, so it hits one shard, and joins within a tenant still work. Watch out for one huge tenant. You may need to give it a dedicated shard.
</details>

<details>
<summary><b>Q2. You shard an events table by `created_at` (range). What happens?</b></summary>

Every new write lands on the shard holding "now", so one hot shard does all the work while the others sit idle. Use a hash of something like `device_id` or `user_id` instead, or a compound key.
</details>

<details>
<summary><b>Q3. `hash(key) % N` or consistent hashing?</b></summary>

If N will almost never change, or you start with many logical shards (say 1024) mapped onto a few machines, modulo is fine. If nodes come and go often (caches, elastic clusters), use consistent hashing so a change moves only about 1/N of the keys.
</details>

<details>
<summary><b>Q4. Your DB is 300 GB and write-heavy at 2,000 writes/sec. Shard now?</b></summary>

Probably not. One well-tuned Postgres (a popular open-source database) on a large machine can handle that. First check indexes (too many slow writes down), batching (grouping many writes into one), a bigger machine, and moving non-critical writes such as analytics to a queue or a separate store. Shard when you've measured that you're near what one machine can do.
</details>
