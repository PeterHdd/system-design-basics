# 09 · Message queues

## The problem

A user signs up, and your handler:

1. Inserts the user (5 ms)
2. Sends a welcome email via an email API (800 ms, sometimes times out)
3. Resizes their avatar into 4 sizes (2 s)
4. Notifies the analytics system (300 ms)

The user waits **3+ seconds**, and if the email API is down, **signup fails**, even though signup itself worked.

The issue: **slow or unreliable work that doesn't need to finish before you answer is in the request path.**

## The idea: do it later

Put a **message queue** between the part that *asks* for work and the part that *does* it.

```mermaid
flowchart LR
    U[User] --> API[API server]
    API -->|"1. save user"| DB[(DB)]
    API -->|"2. publish: user.signed_up"| Q[[Queue]]
    API -->|"3. 201 Created (in 20 ms)"| U
    Q --> W1[Email worker]
    Q --> W2[Image worker]
    Q --> W3[Analytics worker]
```

- **Producer** (API) adds a message and moves on.
- **Queue** (SQS, RabbitMQ, Redis Streams, Kafka, NATS…) stores it durably (safely on disk, so it survives a crash).
- **Consumers/workers** pull messages and process them at their own pace.

## What queues give you

| Benefit | Meaning |
|---------|---------|
| **Fast responses** | The user doesn't wait for slow side effects |
| **Decoupling** | The API doesn't need to know about the email provider, and a dead email service doesn't break signup |
| **Absorbing spikes** | 10,000 jobs arrive in a second, the queue holds them, and workers drain them at a steady rate. The queue is a **buffer**. |
| **Independent scaling** | Scale workers on queue depth (chapter 03), separately from the API |
| **Retries** | A failed job goes back on the queue and is tried again |

## How delivery actually works

A worker takes a message, does the work, then sends an **ACK** (acknowledgement: "done, you can delete it"). While it works, the queue hides the message from other workers for a set time, the **visibility timeout**. If no ACK arrives in time, the queue assumes the worker died and hands the message out again.

```mermaid
sequenceDiagram
    participant Q as Queue
    participant W as Worker
    Q->>W: deliver message #81 (now invisible to others)
    W->>W: process…
    alt success
        W->>Q: ACK → message deleted
    else crash / no ACK before visibility timeout
        Q->>Q: make #81 visible again
        Q->>W: redeliver #81 (maybe to another worker)
    end
```

This means most queues give you **at-least-once delivery**: a message can be processed **more than once** (the worker finished but crashed before ACKing). So **consumers must be idempotent**: processing the same message twice must have the same effect as processing it once. That's the whole of chapter 10.

| Guarantee | Meaning | Reality |
|-----------|---------|---------|
| At-most-once | Maybe 0 times, never twice | Fire-and-forget; fine for metrics |
| **At-least-once** | 1+ times | **The common default.** Pair it with idempotent consumers |
| Exactly-once | Exactly 1 time | Only inside specific systems. End to end you build it as at-least-once + idempotency |

## Dead-letter queue (DLQ)

Some messages fail every time (bad data, a bug). Without a limit they get retried forever and block the queue.

```mermaid
flowchart LR
    Q[[Main queue]] --> W[Worker]
    W -->|fail, retry < 5| Q
    W -->|failed 5 times| DLQ[[Dead-letter queue]]
    DLQ --> H[Alert + human / replay later]
```

Always set a max receive count (how many tries before giving up) and a DLQ, and **alert when the DLQ is not empty**.

## Queue vs pub/sub vs log

```mermaid
flowchart TB
    subgraph "Work queue (SQS, RabbitMQ)"
        P1[Producer] --> Q1[[queue]] --> C1[Worker A]
        Q1 --> C2[Worker B]
        N1["each message → ONE worker<br/>(competing consumers)"]
    end
    subgraph "Pub/sub / fan-out (SNS, topics)"
        P2[Producer] --> T[topic] --> S1[Email service]
        T --> S2[Analytics service]
        N2["each message → EVERY subscriber"]
    end
    subgraph "Log / stream (Kafka, Kinesis)"
        P3[Producer] --> L[(append-only log<br/>kept for days)]
        L --> R1[Consumer group 1<br/>own offset]
        L --> R2[Consumer group 2<br/>own offset]
        N3["replayable, ordered per partition"]
    end
```

- **Work queue:** distribute tasks among workers.
- **Pub/sub** (publish/subscribe): one event, many interested services.
- **Log (Kafka):** high throughput, ordering per **partition** (Kafka splits a stream into partitions so many machines share the work, and order is kept within each one), **replay** from any point, many independent readers. Good for event streams and data pipelines.

## The dual-write trap and the outbox pattern

```python
db.insert(order)           # ✅ committed
queue.publish(order_created)  # 💥 app crashes here, so the event is lost forever
```

A **commit** is the moment a database change becomes permanent. You can't make a DB commit and a queue publish **atomic** (both happen or neither). **Outbox pattern:** write the event into an `outbox` table in the same database transaction as the order (a transaction is a group of changes that succeed or fail together), then let a separate process copy it to the queue.

```mermaid
flowchart LR
    App -->|"ONE transaction:<br/>insert order +<br/>insert outbox row"| DB[(DB<br/>orders + outbox)]
    R[Relay process] -->|poll / CDC| DB
    R -->|publish| Q[[Queue]]
    R -->|mark sent| DB
```

The event is saved in the same transaction as the data, and a relay publishes it afterwards (at-least-once, so consumers are idempotent again).

## Backpressure

If producers are faster than consumers for good, the queue grows without limit. **Backpressure** is how you push back on that. Watch **queue depth and age of the oldest message**. Scale the consumers, slow the producers (rate limit, chapter 12), or shed low-priority work.

<!-- sim:queue -->

## When X vs when Y

<details>
<summary><b>Q1. Do the work inside the request, or put it on a queue?</b></summary>

Do it synchronously if the user needs the result to continue (login, "is this username taken?", charge the card and show the receipt). Queue it if it's a side effect, slow or unreliable (emails, thumbnails, outgoing webhooks that notify other companies' systems, reports, analytics), or if spikes would overwhelm a downstream service.
</details>

<details>
<summary><b>Q2. SQS/RabbitMQ or Kafka?</b></summary>

Task distribution where each job is done once by some worker: a work queue (SQS, RabbitMQ). Simple and cheap. A high-volume event stream that several teams read independently, needs ordering per key, or needs replay (rebuild a search index from history): Kafka or a similar log. Don't run Kafka to send welcome emails.
</details>

<details>
<summary><b>Q3. A worker charges a credit card and then crashes before ACKing. What happens, and what protects the customer?</b></summary>

The message is redelivered and the charge would run twice. Protect against it with idempotency: pass an idempotency key to the payment provider and record "processed message IDs" in your DB (chapter 10).
</details>

<details>
<summary><b>Q4. The queue depth keeps growing all day. What do you look at?</b></summary>

The consumer processing rate vs the producer rate, consumer errors (are messages failing and going back on the queue?), a slow dependency of the consumers, and the autoscaling settings for workers. Also the DLQ. If it's a permanent rate mismatch, scale the consumers or batch the processing.
</details>
