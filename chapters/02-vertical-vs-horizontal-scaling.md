# 02 · Vertical vs horizontal scaling

## The problem

Traffic grew. The app server is at 90% CPU at peak, responses are slow, and sometimes it falls over. You need more capacity. There are exactly two ways to get it.

## The two options

```mermaid
flowchart TB
    subgraph V["Vertical: scale UP (bigger machine)"]
        direction LR
        V1["4 CPU / 8 GB"] -->|upgrade| V2["32 CPU / 128 GB"]
    end
    subgraph H["Horizontal: scale OUT (more machines)"]
        direction LR
        H1["4 CPU / 8 GB"] -->|add copies| H2["4 CPU / 8 GB"]
        H2 --- H3["4 CPU / 8 GB"]
        H3 --- H4["4 CPU / 8 GB"]
    end
```

### Vertical scaling (scale up)

Swap the machine for a bigger one: more CPU, more RAM, faster disks.

- ✅ **Zero code changes.** Your app doesn't know anything happened.
- ✅ Simple to reason about: still one machine, no network between parts.
- ❌ **Hard ceiling.** There is a biggest machine you can buy, and the price grows faster than the power near the top.
- ❌ **Still a single point of failure.** A bigger machine still dies.
- ❌ Usually needs a restart or a move to the new machine, so some downtime.

### Horizontal scaling (scale out)

Run several copies of the app on several machines and spread traffic across them.

- ✅ **No real ceiling.** Need more? Add more machines.
- ✅ **Fault tolerance.** One machine dies and the others keep serving.
- ✅ Many small machines are often cheaper than one huge one, and you can add or remove them as traffic changes (chapter 03).
- ❌ **Your app must be stateless** (see below).
- ❌ You need a **load balancer** in front (a component that spreads incoming requests across the machines, chapter 03), and things get more complex: deploys (releasing new versions), debugging and keeping data consistent.

## The catch: state

Horizontal scaling only works if **any server can handle any request**. That breaks if a server remembers important things in its own memory or disk. That remembered information is called **state**. The classic example is a login **session**, the server's record that you're logged in:

```mermaid
sequenceDiagram
    participant U as User
    participant A as Server A
    participant B as Server B
    U->>A: POST /login
    A->>A: session stored in A's memory
    A-->>U: OK, logged in
    U->>B: GET /profile (load balancer picked B)
    B->>B: no session here 🤷
    B-->>U: 401 Not logged in
```

<!-- sim:sessions -->

The fix: **move state out of the app servers** into something they all share.

| State | Where it goes instead |
|-------|-----------------------|
| Sessions | **Redis** (a very fast in-memory data store every server can reach, chapter 07), the database, or a signed token (a **JWT**) the browser sends with every request, so no server has to remember anything |
| Uploaded files | Object storage like Amazon S3, a cloud service that stores files for you (chapter 08) |
| Cache | Shared cache like Redis (chapter 07) |
| Background jobs | A queue: a waiting list of tasks that separate worker machines pick up (chapter 09) |

```mermaid
flowchart LR
    U[Users] --> LB[Load balancer]
    LB --> A[App 1<br/>stateless]
    LB --> B[App 2<br/>stateless]
    LB --> C[App 3<br/>stateless]
    A & B & C --> R[(Redis<br/>sessions)]
    A & B & C --> DB[(Database)]
```

Now the app servers are **stateless**: they keep nothing between requests, so any copy can answer any request. People call this **cattle, not pets**: identical, replaceable, and you can kill any one of them at any time.

> "Sticky sessions" (the load balancer always sends a user to the same server) are a workaround, not a fix. When that server dies, those users lose their state anyway, and traffic spreads unevenly.

## What about the database?

The app tier is easy to scale horizontally once it's stateless. **The database is the hard part**, because it is all state. That's why it usually gets scaled vertically for as long as possible, and then gets chapters 04-07 of special treatment.

## When X vs when Y

<details>
<summary><b>Q1. Your single app server is at 85% CPU. Traffic is growing slowly, and you have one developer. Scale up or out?</b></summary>

Scale up first. It's a config change, needs no code work and buys you time. Scale out when you need fault tolerance (you can't afford downtime when one box dies), when you're near the largest sensible instance size, or when traffic is spiky enough that adding and removing machines would save money.
</details>

<details>
<summary><b>Q2. Your app stores uploaded profile pictures on the local disk. You add a second server. What breaks?</b></summary>

A picture uploaded to server A won't exist on server B, so about half the image requests fail with **404**, the "not found" status code. Move uploads to object storage (S3, R2, GCS), which every server reads from and writes to.
</details>

<details>
<summary><b>Q3. Why is it usually fine to scale the database vertically even when you scale the app horizontally?</b></summary>

Splitting a database across machines (sharding) is much harder than adding stateless app copies, and big database machines go a long way: hundreds of GB of RAM, fast NVMe drives (the quickest kind of disk). Most companies scale the DB up, then add read replicas (read-only copies of the database, chapter 04) and caching (keeping popular answers in fast memory, chapter 07). They only shard when writes or data size truly don't fit on one machine.
</details>

<details>
<summary><b>Q4. Is horizontal scaling always cheaper?</b></summary>

No. You pay for the load balancer, more operational work, and sometimes more total RAM because every copy loads the same code and data. It wins on resilience and elasticity (adding and removing machines as traffic changes), and on price only once you're past the size where big machines get disproportionately expensive.
</details>
