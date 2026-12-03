# 04 · Database replication

## The problem

The app tier now scales out freely. Every app server still talks to **one database**, and that database is now the bottleneck, and also the single point of failure for the whole system.

Most apps read far more than they write (often 10:1 to 100:1: viewing profiles vs editing them). So the first move is to scale **reads**.

## The idea: copies of the database

**Replication** keeps copies of the same data on several machines.

```mermaid
flowchart LR
    subgraph App tier
        A[App 1]
        B[App 2]
    end
    A & B -->|"writes<br/>INSERT / UPDATE / DELETE"| P[(Primary)]
    P -->|replication stream| R1[(Replica 1)]
    P -->|replication stream| R2[(Replica 2)]
    A & B -->|reads<br/>SELECT| R1
    A & B -->|reads<br/>SELECT| R2
```

- **Primary (leader)** accepts all writes.
- **Replicas (followers)** receive a stream of changes from the primary and apply them. They serve reads.
- Need more read capacity? Add another replica.

This gives you two things:

1. **Read scaling**: reads spread across replicas.
2. **High availability**: if the primary dies, a replica can be **promoted** to be the new primary (failover).

## Sync vs async replication

```mermaid
sequenceDiagram
    participant App
    participant P as Primary
    participant R as Replica
    Note over App,R: Asynchronous (common default)
    App->>P: UPDATE balance
    P-->>App: OK ✅ (instantly)
    P->>R: change (a few ms… or seconds later)
    Note over App,R: Synchronous
    App->>P: UPDATE balance
    P->>R: change
    R-->>P: got it
    P-->>App: OK ✅ (slower, but replica is guaranteed up to date)
```

| | Async | Sync |
|---|---|---|
| Write latency | Low | Higher (waits for a replica) |
| Data loss if primary dies | The last few writes can be lost | None |
| Replica freshness | Can lag behind | Up to date |
| Typical use | Read replicas | At least one standby for failover in critical systems ("semi-sync": wait for just one replica) |

## The big gotcha: replication lag

With async replication, a replica can be milliseconds or seconds behind. That causes this classic bug:

```mermaid
sequenceDiagram
    participant U as User
    participant App
    participant P as Primary
    participant R as Replica (200 ms behind)
    U->>App: Change my name to "Ada"
    App->>P: UPDATE users SET name='Ada'
    P-->>App: OK
    App-->>U: Saved!
    U->>App: Reload profile
    App->>R: SELECT name
    R-->>App: "Old Name" 😱
    App-->>U: Shows old name
```

**Fixes:**

- **Read-your-own-writes:** after a user writes, send *their* reads to the primary for a few seconds, or until the replica has caught up.
- **Route critical reads to the primary** (checkout, balances) and send relaxed ones to replicas (feeds, search, analytics).
- **Monitor lag** and pull a replica out of rotation if it falls too far behind.

<!-- sim:replication-lag -->

## Failover

When the primary dies:

1. Detect it (health checks fail for N seconds)
2. Pick the most up-to-date replica
3. Promote it to primary
4. Point the app at the new primary (update DNS from chapter 01, or a **proxy**, a middleman server the app connects through)
5. Turn the old primary into a replica when it comes back

Managed databases (Amazon RDS Multi-AZ, which keeps a standby in a second data center, Cloud SQL HA, etc.) do this for you in roughly 30-120 s. Doing it yourself is where **split brain** happens: two nodes both think they're the primary and both accept writes. Avoid hand-rolled failover unless you really need it.

## Other topologies (for awareness)

- **Multi-primary (multi-leader):** several nodes accept writes (for example one per region). Writes in two places at once can **conflict**, and you need rules for resolving that. Complex, so use it only when you must.
- **Leaderless (Dynamo-style, Cassandra):** write to several nodes (servers in the cluster) and read from several, and a **quorum** (a majority vote) decides which value is newest.

## What replication does NOT solve

- **Write throughput** (how many writes per second you can handle). Every write still goes through one primary, and every replica must apply every write.
- **Data size.** Every replica holds the full dataset.

If writes or data size are the problem, you need **sharding**, splitting the data across machines (next chapter).

## When X vs when Y

<details>
<summary><b>Q1. Your DB CPU is at 90%, and 95% of queries are SELECTs (reads). Replicas, sharding or a bigger machine?</b></summary>

First check **indexes** (lookup structures that make queries fast, chapter 06) and **caching** (keeping popular answers in fast memory, chapter 07). They're often the real fix. After that, read replicas. Sharding wouldn't help much because reads are the problem, and it's far more complex.
</details>

<details>
<summary><b>Q2. A banking app shows the account balance right after a transfer. Read from a replica?</b></summary>

No. Read from the primary (or use read-your-own-writes). A stale balance right after a transfer looks like lost money to the user. Dashboards and transaction history from last month can come from replicas.
</details>

<details>
<summary><b>Q3. Sync or async replication for your failover standby?</b></summary>

If losing the last few seconds of writes is unacceptable (payments, orders), make at least one standby synchronous or semi-synchronous. If you can tolerate a few seconds of loss in exchange for faster writes (likes, view counts), async is fine.
</details>

<details>
<summary><b>Q4. You added 5 replicas but write latency went up. Why?</b></summary>

Possibly synchronous replication to several replicas, or the primary spending more effort streaming changes. Replicas aren't free for the primary. Use async for read replicas and keep at most one synchronous standby.
</details>
