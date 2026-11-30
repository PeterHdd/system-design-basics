"""Retries with exponential backoff + jitter, and a tiny circuit breaker. Chapter 11.

Run: python3 demos/retries.py
"""
import random
import time


class TransientError(Exception):
    pass


class CircuitOpen(Exception):
    pass


def flaky_service(fail_rate: float):
    if random.random() < fail_rate:
        raise TransientError("503 Service Unavailable")
    return "ok"


def backoff_delays(attempts: int, base: float = 0.1, cap: float = 2.0):
    """Full jitter: random between 0 and min(cap, base * 2^attempt)."""
    return [random.uniform(0, min(cap, base * 2**i)) for i in range(attempts)]


def call_with_retries(fn, max_attempts=4, base=0.05, cap=1.0):
    for attempt in range(max_attempts):
        try:
            return fn()
        except TransientError as e:
            if attempt == max_attempts - 1:
                raise
            delay = random.uniform(0, min(cap, base * 2**attempt))
            print(f"  attempt {attempt + 1} failed ({e}), retrying in {delay * 1000:.0f} ms")
            time.sleep(delay)


class CircuitBreaker:
    def __init__(self, failure_threshold=3, cooldown=0.5):
        self.failure_threshold = failure_threshold
        self.cooldown = cooldown
        self.failures = 0
        self.state = "closed"
        self.opened_at = 0.0

    def call(self, fn):
        if self.state == "open":
            if time.monotonic() - self.opened_at >= self.cooldown:
                self.state = "half-open"
            else:
                raise CircuitOpen("failing fast, dependency marked down")
        try:
            result = fn()
        except TransientError:
            self.failures += 1
            if self.state == "half-open" or self.failures >= self.failure_threshold:
                self.state, self.opened_at = "open", time.monotonic()
            raise
        self.failures, self.state = 0, "closed"
        return result


if __name__ == "__main__":
    random.seed(7)

    print("== Backoff delays (full jitter, base 100 ms, cap 2 s) ==")
    for client in range(3):
        print(f"client {client}: " + ", ".join(f"{d * 1000:.0f}ms" for d in backoff_delays(5)))
    print("(clients don't retry in lockstep, so no retry storm)\n")

    print("== Retrying a 50%-flaky service ==")
    print("result:", call_with_retries(lambda: flaky_service(0.5)))

    print("\n== Circuit breaker against a dead service ==")
    cb = CircuitBreaker(failure_threshold=3, cooldown=0.5)
    for i in range(6):
        try:
            cb.call(lambda: flaky_service(1.0))
        except (TransientError, CircuitOpen) as e:
            print(f"  call {i + 1}: {type(e).__name__}: {e}  [state={cb.state}]")
    print("  ...waiting for cooldown...")
    time.sleep(0.6)
    try:
        print("  trial call:", cb.call(lambda: flaky_service(0.0)), f"[state={cb.state}]")
    except Exception as e:
        print("  trial failed:", e)
