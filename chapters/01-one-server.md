# 01 · One server, one request

Every system starts here: one machine runs your app and your database, and a user sends it a request.

Two words first. A **server** is just a computer that waits for requests over the internet and answers them. A **database** is the program that stores your data (users, orders, posts) on disk so it survives restarts, and lets your app ask questions about it.

## The setup

```mermaid
flowchart LR
    U[User's browser] -->|"1. api.example.com?"| DNS[(DNS)]
    DNS -->|"2. 203.0.113.10"| U
    U -->|"3. HTTPS request"| S
    subgraph S[One server 203.0.113.10]
        W[Web server / app code] --> DB[(Database)]
    end
    S -->|"4. HTTP response"| U
```

## What happens when you hit enter

```mermaid
sequenceDiagram
    participant B as Browser
    participant D as DNS
    participant S as Server (app)
    participant DB as Database
    B->>D: Where is api.example.com?
    D-->>B: 203.0.113.10 (cached for TTL)
    B->>S: TCP handshake (SYN, SYN-ACK, ACK)
    B->>S: TLS handshake (agree keys, check certificate)
    B->>S: GET /users/42
    S->>S: Route → handler → auth check
    S->>DB: SELECT * FROM users WHERE id = 42
    DB-->>S: row
    S->>S: Build JSON
    S-->>B: 200 OK {"id": 42, "name": "Ada"}
```

Step by step:

1. **DNS lookup.** Computers find each other by number, an **IP address** like `203.0.113.10`, not by name. **DNS** is the internet's phone book: the browser asks it for the number behind `api.example.com`. The answer comes with a **TTL** (time to live: how many seconds it may be reused), so most requests skip this step.
2. **TCP connection.** TCP is the protocol that makes sure your bytes arrive complete and in order. Opening a connection takes a three-message "hello" (SYN, SYN-ACK, ACK). That costs one **round trip**: a message there and an answer back.
3. **TLS handshake.** TLS is the encryption behind the padlock in your browser (HTTPS is HTTP sent over TLS). Both sides agree on encryption keys, and the browser checks the server's **certificate**, a signed document proving the server really is `api.example.com`. That's one or two more round trips. Browsers keep the connection open and reuse it (**keep-alive**), so you don't pay this on every request.
4. **HTTP request.** HTTP is the language browsers and servers speak. A request has a **method** (`GET` to read, `POST` to create, `PUT` to update, `DELETE` to remove), a **path** (`/users/42`), **headers** (extra information, like who you are) and sometimes a **body** (the data you're sending).
5. **The app handles it.** Your code picks the function that handles this path (routing), checks who the user is (authentication), applies your rules (business logic), and usually runs one or more database **queries**: requests for data, written in SQL, like `SELECT * FROM users WHERE id = 42`.
6. **Response.** A **status code** (a number that says how it went: `200` means OK, `404` not found, `500` the server broke), headers and a body, often **JSON**, a simple text format for data like `{"id": 42, "name": "Ada"}`. The connection stays open for the next request.

> **Latency** is waiting time: how long from asking to getting the answer. It's mostly round trips. A user 100 ms (milliseconds, thousandths of a second) away pays ~100 ms for TCP, ~100-200 ms for TLS and ~100 ms for the request itself before your code does anything. That's why moving servers closer to users (chapter 08) matters so much.

<!-- sim:latency -->

## What a server actually has

A server is a computer with four resources. Every bottleneck in this repo is one of them running out:

| Resource | Runs out when | Symptom |
|----------|---------------|---------|
| **CPU** (the processor that runs your code) | Lots of computation per request (JSON, crypto, image resizing, model inference) | High CPU %, slow responses across the board |
| **Memory** (RAM: fast, temporary storage) | Too many connections, big caches, memory leaks | Swapping (using slow disk as extra memory), the system killing the app for using too much memory (an OOM kill), crashes |
| **Disk I/O** (reading from and writing to disk) | Database reads and writes that don't fit in RAM | High I/O wait (the CPU sits idle waiting for the disk), slow queries |
| **Network** (data going in and out) | Large responses, file downloads | Bandwidth (data per second the connection can carry) is maxed out |

## Why this is great

- Simple: one thing to deploy, one place to look for logs.
- Fast: app → database is a local call, not a network hop.
- Cheap.

**Many real products should stay here for a long time.** A single decent machine can serve thousands of requests per second for a typical **CRUD** app (one that mostly Creates, Reads, Updates and Deletes records, which describes most web apps).

## Why it breaks

1. **Single point of failure.** Everything depends on this one machine. It dies, reboots for an update or the disk fills up, and you're fully down.
2. **Limited capacity.** At some point CPU, memory or disk can't keep up.
3. **App and database fight for resources.** A heavy query slows down every request, and a CPU-heavy request slows down the database.

The usual first fix is cheap: **move the database to its own server.** Now the app and the DB can be sized and tuned separately.

```mermaid
flowchart LR
    U[Users] --> A[App server]
    A --> DB[(Database server)]
```

The next chapter asks what to do once that app server is too small.

## When X vs when Y

<details>
<summary><b>Q1. You're building an MVP (the first, minimal version of a product) for 500 users. One server, or a "scalable" setup with a load balancer, replicas and a queue?</b></summary>

One server, maybe with a **managed database** (one a cloud provider runs, patches and backs up for you). Load balancers, replicas and queues come in chapters 03, 04 and 09. Each extra component adds operational work, more failure modes and cost. Add pieces when you can name the problem they solve. "We might have scale someday" isn't a problem yet.
</details>

<details>
<summary><b>Q2. When should the database move off the app server?</b></summary>

When they start competing for resources (DB queries slow down while CPU is busy with app work, or the reverse), or once you want to run more than one app server, because they all need to share one database. In practice, it's often the first thing you split. A managed database (RDS, Cloud SQL, Neon, Supabase) also gives you backups and **failover** (switching to a standby copy automatically if the database machine dies, chapter 04) without extra work.
</details>

<details>
<summary><b>Q3. A user in Sydney says your Frankfurt-hosted API (the URLs your app answers on) is slow, but your server metrics look fine. What's going on?</b></summary>

Network round trips. Each round trip is ~280 ms, and TCP + TLS + the request takes three or four of them, so that's over a second before your code even runs. The fixes are connection reuse, a **CDN** (servers around the world that answer from close to the user, chapter 08), which also does the TLS handshake nearby, or a server closer to them. Server-side **metrics** (the numbers your servers record about themselves) only measure time inside the server. That's why you also measure from the client (chapter 13).
</details>
