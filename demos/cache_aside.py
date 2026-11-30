"""Cache-aside with TTL, delete-on-write and a stampede demo. Chapter 07.

Run: python3 demos/cache_aside.py
"""
import threading
import time


class SlowDB:
    def __init__(self):
        self.data = {"product:42": {"name": "Lamp", "price": 30}}
        self.queries = 0
        self.lock = threading.Lock()

    def get(self, key):
        with self.lock:
            self.queries += 1
        time.sleep(0.05)  # 50 ms query
        return dict(self.data[key])

    def set(self, key, value):
        self.data[key] = value


class Cache:
    def __init__(self):
        self.store = {}  # key -> (value, expires_at)

    def get(self, key):
        item = self.store.get(key)
        if item and item[1] > time.monotonic():
            return item[0]
        return None

    def set(self, key, value, ttl):
        self.store[key] = (value, time.monotonic() + ttl)

    def delete(self, key):
        self.store.pop(key, None)


db, cache = SlowDB(), Cache()


def get_product(key, ttl=5.0):
    value = cache.get(key)
    if value is not None:
        return value, "HIT"
    value = db.get(key)
    cache.set(key, value, ttl)
    return value, "MISS"


def update_product(key, value):
    db.set(key, value)
    cache.delete(key)  # delete, don't update: avoids racing writers leaving stale data


# --- stampede protection: only one thread recomputes a missing key ---
_locks: dict[str, threading.Lock] = {}


def get_product_single_flight(key, ttl=5.0):
    value = cache.get(key)
    if value is not None:
        return value
    lock = _locks.setdefault(key, threading.Lock())
    with lock:
        value = cache.get(key)  # someone may have filled it while we waited
        if value is None:
            value = db.get(key)
            cache.set(key, value, ttl)
    return value


def stampede(fn, n=50):
    cache.delete("product:42")
    db.queries = 0
    threads = [threading.Thread(target=fn, args=("product:42",)) for _ in range(n)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    return db.queries


if __name__ == "__main__":
    print("== Cache-aside ==")
    for i in range(3):
        t = time.perf_counter()
        v, status = get_product("product:42")
        print(f"read {i + 1}: {status:<4} {v}  {1000 * (time.perf_counter() - t):.1f} ms")

    print("\n== Update with delete-on-write ==")
    update_product("product:42", {"name": "Lamp", "price": 25})
    print("after update:", get_product("product:42"))
    print("next read:   ", get_product("product:42"))

    print("\n== Stampede: 50 concurrent requests on an expired hot key ==")
    print(f"naive cache-aside -> {stampede(lambda k: get_product(k))} DB queries")
    print(f"single-flight     -> {stampede(get_product_single_flight)} DB query")
