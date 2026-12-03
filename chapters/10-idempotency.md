# 10 · Idempotency

## The problem

Three things you've added so far all cause **the same operation to run more than once**:

- **Retries** (chapter 11): the client gives up waiting (it **times out**) and tries again, but the first attempt actually succeeded.
- **Queues** (chapter 09): at-least-once delivery redelivers messages.
- **Users**: double-clicking "Pay", refreshing a form, flaky mobile networks.

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Payment API
    C->>S: POST /payments  {amount: 100}
    S->>S: charge card ✅
    S--xC: response lost (network blip)
    Note over C: timeout… retry!
    C->>S: POST /payments  {amount: 100}
    S->>S: charge card AGAIN 💸💸
    S-->>C: 201
```

The customer was charged twice.

## The idea

An operation is **idempotent** if doing it many times has the same effect as doing it once.

| Operation | Idempotent? |
|-----------|-------------|
| `GET /users/42` | ✅ reading changes nothing |
| `PUT /users/42 {name: "Ada"}` | ✅ set to a value: once or 5× gives the same end state |
| `DELETE /users/42` | ✅ gone is gone (the second call may return 404, but the state is the same) |
| `POST /payments` | ❌ creates a new payment each time |
| `UPDATE balance = balance - 100` | ❌ subtracts again each time |
| `UPDATE balance = 400 WHERE version = 7` | ✅ conditional: only applies once |

**Goal:** make the non-idempotent ones safe to retry.

## Technique 1: idempotency keys

The client generates a unique key **per logical operation** and sends it with every attempt. The server remembers keys it has already processed.

```mermaid
sequenceDiagram
    participant C as Client
    participant S as API
    participant DB
    C->>S: POST /payments<br/>Idempotency-Key: 7f3a-…
    S->>DB: INSERT key 7f3a (UNIQUE) status=processing
    S->>S: charge card ✅
    S->>DB: store response for 7f3a
    S--xC: response lost
    C->>S: retry, SAME key 7f3a-…
    S->>DB: key exists → return stored response
    S-->>C: 201 (same payment, no new charge) ✅
```

Details that matter:

- The **unique constraint** on the key in the DB (a rule that rejects a second row with the same value) is what makes it safe under concurrency (two retries arriving at the same time). Don't rely on "check, then insert" in app code.
- Store the **response**, so retries get exactly the same answer.
- Handle **"still processing"**: if a retry arrives while the first attempt is mid-flight, return `409` (the "conflict" status code) / "in progress" rather than running it again.
- If the same key arrives with a **different request body**, reject it (it's a client bug).
- **Expire keys** after a reasonable window (Stripe keeps them 24 h).

This is exactly how Stripe, Adyen and most payment APIs work.

<!-- sim:idempotency -->

## Technique 2: deduplicate in consumers

For queue consumers, use the **message ID** (or a business ID like `order_id`) as the key:

```sql
-- in the SAME transaction as the side effect
INSERT INTO processed_messages (message_id) VALUES ('msg-81');  -- UNIQUE
-- if this fails with a duplicate-key error → already done, just ACK
UPDATE orders SET status = 'shipped' WHERE id = 42;
COMMIT;
```

## Technique 3: design operations to be naturally idempotent

- **Set state, don't change it relatively:** `status = 'paid'` instead of `paid_count += 1`.
- **Conditional writes / optimistic locking** (each row carries a version number, and an update only applies if the version hasn't changed): `UPDATE … WHERE version = 7`. Only one attempt can succeed.
- **Upserts** (insert, or do nothing if the row already exists) **with a natural key** (an ID the business already has, like an order number): `INSERT … ON CONFLICT (order_id) DO NOTHING`.
- **Deterministic IDs:** create the resource with an ID the client chose, so a second create is just a duplicate.

## Where idempotency must exist

```mermaid
flowchart LR
    C[Client<br/>generates key] -->|key| API[API<br/>dedupes by key]
    API -->|outbox event + id| Q[[Queue]]
    Q --> W[Worker<br/>dedupes by message id]
    W -->|"key passed through"| PSP[Payment provider<br/>dedupes by key]
```

At every hop that can retry, the next hop has to deduplicate.

Try it: [`demos/idempotency.py`](../demos/idempotency.py).

## When X vs when Y

<details>
<summary><b>Q1. Which endpoints (method + path pairs your API offers, like <code>POST /payments</code>) need idempotency keys?</b></summary>

Non-idempotent writes with real-world side effects: payments, orders, sending messages or emails, creating resources that cost money. GET/PUT/DELETE are idempotent by design already. Low-stakes creates (adding a comment) can get by with a disabled button, though keys are still nice to have.
</details>

<details>
<summary><b>Q2. Who generates the idempotency key, the client or the server?</b></summary>

The client, once per user intention (when the checkout screen opens), and it reuses the key on every retry of that intention. If the server generated a new one per request, retries would look new and you'd gain nothing.
</details>

<details>
<summary><b>Q3. Dedupe table in the same DB transaction as the side effect, or a separate Redis check?</b></summary>

The same transaction whenever possible: the record "done" and the effect commit together or not at all. With a separate Redis check, a crash between the effect and the mark (or the reverse) leaves you wrong. Redis is fine as a fast first filter, with the DB constraint as the guarantee.
</details>

<details>
<summary><b>Q4. Your consumer sends an email (an external API with no idempotency support). How do you avoid duplicates?</b></summary>

You can't guarantee exactly-once with an external side effect that doesn't support it. Record "sending email X" before the call and "sent" after. On redelivery, skip if it's already "sent". There's still a small window, so for email, a rare duplicate is usually acceptable. For money it's not, which is why payment APIs support keys.
</details>
