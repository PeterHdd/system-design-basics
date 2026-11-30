"""Token bucket vs fixed window rate limiter. Chapter 12.

Run: python3 demos/rate_limiter.py
"""
import time


class TokenBucket:
    """Refills `rate` tokens per second up to `capacity`. Each request costs 1 token."""

    def __init__(self, rate: float, capacity: int):
        self.rate = rate
        self.capacity = capacity
        self.tokens = float(capacity)
        self.last = time.monotonic()

    def allow(self, now: float | None = None) -> bool:
        now = time.monotonic() if now is None else now
        # refill based on time passed since last check
        self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate)
        self.last = now
        if self.tokens >= 1:
            self.tokens -= 1
            return True
        return False


class FixedWindow:
    """At most `limit` requests per `window` seconds, counted per clock window."""

    def __init__(self, limit: int, window: float):
        self.limit = limit
        self.window = window
        self.current_window = None
        self.count = 0

    def allow(self, now: float) -> bool:
        w = int(now // self.window)
        if w != self.current_window:
            self.current_window, self.count = w, 0
        if self.count < self.limit:
            self.count += 1
            return True
        return False


def burst_demo():
    print("== Token bucket: rate 5/s, capacity 10 ==")
    tb = TokenBucket(rate=5, capacity=10)
    t0 = tb.last
    # 20 requests at the same instant: first 10 pass (burst), rest rejected
    burst = [tb.allow(t0) for _ in range(20)]
    print(f"20 instant requests -> allowed {sum(burst)}, rejected {20 - sum(burst)}")
    # one second later, 5 tokens have refilled
    later = [tb.allow(t0 + 1.0) for _ in range(10)]
    print(f"10 requests 1 s later -> allowed {sum(later)} (refilled 5 tokens)")


def edge_demo():
    print("\n== Fixed window edge problem: limit 10 per 60 s ==")
    fw = FixedWindow(limit=10, window=60)
    a = sum(fw.allow(59.9) for _ in range(10))   # end of window 0
    b = sum(fw.allow(60.1) for _ in range(10))   # start of window 1
    print(f"10 at t=59.9 s + 10 at t=60.1 s -> allowed {a + b} within 0.2 s (2x the limit!)")

    tb = TokenBucket(rate=10 / 60, capacity=10)
    tb.last = 59.9
    a = sum(tb.allow(59.9) for _ in range(10))
    b = sum(tb.allow(60.1) for _ in range(10))
    print(f"Same traffic, token bucket -> allowed {a + b}")


if __name__ == "__main__":
    burst_demo()
    edge_demo()
