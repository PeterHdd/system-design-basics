"""Idempotency keys with a UNIQUE constraint (SQLite). Chapter 10.

Run: python3 demos/idempotency.py
"""
import json
import sqlite3
import uuid

db = sqlite3.connect(":memory:")
db.executescript(
    """
    CREATE TABLE payments (id TEXT PRIMARY KEY, amount INTEGER);
    CREATE TABLE idempotency_keys (
        key TEXT PRIMARY KEY,          -- UNIQUE: the actual safety net
        request_hash TEXT,
        response TEXT
    );
    """
)


def charge_card(amount):
    # pretend this talks to a payment provider
    return str(uuid.uuid4())[:8]


def create_payment_naive(amount):
    pid = charge_card(amount)
    db.execute("INSERT INTO payments VALUES (?, ?)", (pid, amount))
    return {"payment_id": pid, "amount": amount}


def create_payment(idempotency_key, amount):
    request_hash = json.dumps({"amount": amount})
    try:
        with db:  # one transaction: reserve key + do the work + store response
            db.execute(
                "INSERT INTO idempotency_keys (key, request_hash) VALUES (?, ?)",
                (idempotency_key, request_hash),
            )
            pid = charge_card(amount)
            db.execute("INSERT INTO payments VALUES (?, ?)", (pid, amount))
            response = {"payment_id": pid, "amount": amount}
            db.execute(
                "UPDATE idempotency_keys SET response = ? WHERE key = ?",
                (json.dumps(response), idempotency_key),
            )
            return response, "created"
    except sqlite3.IntegrityError:
        stored_hash, stored = db.execute(
            "SELECT request_hash, response FROM idempotency_keys WHERE key = ?",
            (idempotency_key,),
        ).fetchone()
        if stored_hash != request_hash:
            return {"error": "key reused with different body"}, "rejected (422)"
        return json.loads(stored), "replayed"


def count_payments():
    return db.execute("SELECT COUNT(*) FROM payments").fetchone()[0]


if __name__ == "__main__":
    print("== Without idempotency: client retries 3 times after timeouts ==")
    for _ in range(3):
        create_payment_naive(100)
    print(f"payments in DB: {count_payments()}  <- customer charged 3x\n")

    db.execute("DELETE FROM payments")

    print("== With an idempotency key ==")
    key = str(uuid.uuid4())  # client generates ONCE per checkout
    for attempt in range(3):
        resp, what = create_payment(key, 100)
        print(f"attempt {attempt + 1}: {what:<9} {resp}")
    print(f"payments in DB: {count_payments()}  <- charged once\n")

    print("== Same key, different amount (client bug) ==")
    resp, what = create_payment(key, 999)
    print(what, resp)
