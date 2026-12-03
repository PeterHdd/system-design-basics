# 06 · Indexes

## The problem

Before adding machines, check this: **is the database slow because it's doing far more work than it needs to?** The most common reason is a missing index.

```sql
SELECT * FROM orders WHERE customer_id = 42;
```

Without an index the database does a **full table scan**: it reads all 50 million rows to find the 12 that match. With an index it jumps straight to them.

## The idea: a sorted lookup structure

An index works like the index at the back of a book. Instead of reading every page, you look up the term and go straight to page 312.

Most databases use a **B-tree** (strictly, a B+tree):

```mermaid
flowchart TB
    R["Root<br/>[ 100 | 500 ]"] --> L1["[ 20 | 60 ]"]
    R --> L2["[ 200 | 350 ]"]
    R --> L3["[ 700 | 900 ]"]
    L2 --> P1["leaf: 200 → row ptr<br/>210 → row ptr<br/>…"]
    L2 --> P2["leaf: 350 → row ptr<br/>351 → row ptr<br/>…"]
    P1 <-.->|leaves linked| P2
```

- The tree is **sorted** and **shallow**. Even 1 billion rows is about 4 levels deep, so a lookup is ~4 page reads instead of millions (databases read the disk in small blocks called pages).
- Leaves are linked, so **range queries** (`WHERE created_at BETWEEN …`) walk along them in order.
- It also helps `ORDER BY` (sorting) and `MIN/MAX` on the indexed column.

## Index vs no index

```mermaid
flowchart LR
    subgraph No index
        Q1[Query] --> S["Scan ALL 50M rows<br/>⏱ seconds"]
    end
    subgraph With index on customer_id
        Q2[Query] --> I["Walk B-tree, 4 steps"] --> F["Fetch 12 rows<br/>⏱ ~1 ms"]
    end
```

<!-- sim:index-lookup -->

## Indexes are not free

Every index is a separate data structure that must be **updated on every INSERT, UPDATE and DELETE**.

| | More indexes | Fewer indexes |
|---|---|---|
| Reads | Faster | Slower |
| Writes | **Slower** (each write updates every index) | Faster |
| Storage / RAM | More | Less |

Rule: **index for the queries you actually run**, not every column "just in case."

## Kinds worth knowing

| Kind | Example | Use for |
|------|---------|---------|
| Single column | `(email)` | Lookups by one column |
| **Composite** | `(customer_id, created_at)` | Queries filtering on both, or on the *leftmost* column(s) |
| **Unique** | `UNIQUE (email)` | Enforces no duplicates (also how you stop a payment from being processed twice, chapter 10) |
| **Covering** | `(customer_id) INCLUDE (total)` | The query is answered from the index alone without touching the table |
| Partial | `WHERE status = 'pending'` | Indexing only the rows you query |
| Full-text / GIN | text search, JSON, arrays | Search inside text or documents |
| Hash | `=` lookups only | Exact match (B-tree usually works just as well) |

### The leftmost-prefix rule

A composite index `(a, b, c)` is sorted by `a`, then `b`, then `c`. It helps with:

- `WHERE a = ?` ✅
- `WHERE a = ? AND b = ?` ✅
- `WHERE a = ? AND b = ? AND c = ?` ✅
- `WHERE b = ?` ❌ (it's like looking up a phone book by first name)

Put the **equality** columns first and the **range or sort** column last: `(customer_id, created_at)` serves `WHERE customer_id = 42 ORDER BY created_at DESC LIMIT 20` well.

## How to find what to index

1. Find the slow queries (`pg_stat_statements` in Postgres, the slow query log in MySQL, or your APM, an application performance monitoring tool like Datadog or New Relic).
2. Run `EXPLAIN ANALYZE` on them. The database then shows its plan: how it found the rows and how long each step took.
3. Look for `Seq Scan` (sequential scan: reading every row) on big tables, high `rows removed by filter`, and sorts on disk.
4. Add an index, check `EXPLAIN` again, and measure.

```
-- before
Seq Scan on orders  (rows=50000000)  Filter: (customer_id = 42)   time=4200 ms
-- after CREATE INDEX ON orders (customer_id);
Index Scan using orders_customer_id_idx  (rows=12)               time=0.8 ms
```

## Why indexes can be ignored

- A function on the column: `WHERE LOWER(email) = …` (index the expression instead)
- A leading wildcard: `LIKE '%gmail.com'`
- Low selectivity (the filter matches most rows): `WHERE is_active = true` when 95% of rows are active, where a scan is actually faster
- A type mismatch: comparing a string column to a number

## When X vs when Y

<details>
<summary><b>Q1. A dashboard query takes 8 s. The team proposes adding a read replica. Your first move?</b></summary>

`EXPLAIN ANALYZE` it. If it's a sequential scan, the right index can make it about 1000× faster for free. A replica would just run the same slow query on another machine.
</details>

<details>
<summary><b>Q2. A logging table receives 50k inserts/sec and is rarely queried. Add 6 indexes for flexible querying?</b></summary>

No. Each index slows every insert. Keep the write path lean (maybe one index on time) and send logs to a store built for search (Elasticsearch, ClickHouse) if you need flexible queries.
</details>

<details>
<summary><b>Q3. A query filters by `status` and `created_at` and sorts by `created_at`. Index `(created_at, status)` or `(status, created_at)`?</b></summary>

`(status, created_at)`. Equality first, then the range/sort column. The database jumps to the status and reads the rows already sorted by time.
</details>

<details>
<summary><b>Q4. Index or cache?</b></summary>

Index first. It fixes the query for everyone and is always consistent. Cache (chapter 07) when the query is already efficient but runs so often that even 1 ms adds up, or when the result is expensive to compute (aggregations like sums and counts over many rows, or joins of many tables).
</details>
