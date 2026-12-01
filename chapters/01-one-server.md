# 01 · One server, one request

Every system starts here: one machine runs your app and your database, and a user sends it a request.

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

1. **DNS lookup.** The browser turns the name into an IP address. The answer is cached for its TTL, so most requests skip this step.
2. **TCP connection.** A three-way handshake opens a reliable connection. It costs one round trip.
3. **TLS handshake.** Both sides agree on encryption keys, and the browser checks the certificate. That's one or two more round trips. Connections are reused (keep-alive) so you don't pay this on every request.
4. **HTTP request.** Method, path, headers and body.
5. **The app handles it.** Routing, authentication, business logic, and usually one or more database queries.
6. **Response.** A status code, headers and a body. The connection stays open for the next request.

> Latency is mostly round trips. A user 100 ms away pays ~100 ms for TCP, ~100-200 ms for TLS and ~100 ms for the request itself before your code does anything. That's why moving servers closer to users (chapter 08) matters so much.

<!-- sim:latency -->

## What a server actually has

A server is a computer with four resources. Every bottleneck in this repo is one of them running out:

| Resource | Runs out when | Symptom |
|----------|---------------|---------|
| **CPU** | Lots of computation per request (JSON, crypto, image resizing, model inference) | High CPU %, slow responses across the board |
| **Memory** | Too many connections, big caches, memory leaks | Swapping, OOM kills, crashes |
| **Disk I/O** | Database reads and writes that don't fit in RAM | High I/O wait, slow queries |
| **Network** | Large responses, file downloads | Bandwidth saturated |

## Why this is great

- Simple: one thing to deploy, one place to look for logs.
- Fast: app → database is a local call, not a network hop.
- Cheap.

**Many real products should stay here for a long time.** A single decent machine can serve thousands of requests per second for a typical CRUD app.

## Why it breaks

1. **Single point of failure.** The machine dies, reboots for an update or the disk fills up, and you're fully down.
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
<summary><b>Q1. You're building an MVP for 500 users. One server, or a "scalable" setup with a load balancer, replicas and a queue?</b></summary>

One server (maybe with a managed database). Each extra component adds operational work, more failure modes and cost. Add pieces when you can name the problem they solve. "We might have scale someday" isn't a problem yet.
</details>

<details>
<summary><b>Q2. When should the database move off the app server?</b></summary>

When they start competing for resources (DB queries slow down while CPU is busy with app work, or the reverse), or once you want to run more than one app server, because they all need to share one database. In practice, it's often the first thing you split. A managed database (RDS, Cloud SQL, Neon, Supabase) also gives you backups and failover without extra work.
</details>

<details>
<summary><b>Q3. A user in Sydney says your Frankfurt-hosted API is slow, but your server metrics look fine. What's going on?</b></summary>

Network round trips. Each round trip is ~280 ms, and TCP + TLS + the request takes three or four of them, so that's over a second before your code even runs. The fixes are connection reuse, a CDN or edge termination for TLS (chapter 08), or a server closer to them. Server-side metrics only measure time inside the server. That's why you also measure from the client (chapter 13).
</details>
