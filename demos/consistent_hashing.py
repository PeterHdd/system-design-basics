"""Modulo hashing vs consistent hashing when adding a shard. Chapter 05.

Run: python3 demos/consistent_hashing.py
"""
import bisect
import hashlib
from collections import Counter


def h(s: str) -> int:
    return int(hashlib.md5(s.encode()).hexdigest(), 16)


def modulo_shard(key: str, shards: list[str]) -> str:
    return shards[h(key) % len(shards)]


class ConsistentHashRing:
    def __init__(self, nodes: list[str], vnodes: int = 100):
        self.vnodes = vnodes
        self.ring: list[tuple[int, str]] = []
        for n in nodes:
            self.add(n)

    def add(self, node: str):
        for i in range(self.vnodes):  # many virtual points per node -> even spread
            bisect.insort(self.ring, (h(f"{node}#{i}"), node))

    def get(self, key: str) -> str:
        idx = bisect.bisect(self.ring, (h(key), "")) % len(self.ring)  # next node clockwise
        return self.ring[idx][1]


if __name__ == "__main__":
    keys = [f"user:{i}" for i in range(100_000)]
    before, after = ["A", "B", "C", "D"], ["A", "B", "C", "D", "E"]

    moved = sum(modulo_shard(k, before) != modulo_shard(k, after) for k in keys)
    print(f"hash % N, 4 -> 5 shards: {moved / len(keys):.0%} of keys move")

    ring = ConsistentHashRing(before)
    placement = {k: ring.get(k) for k in keys}
    print("ring load (4 shards):", dict(sorted(Counter(placement.values()).items())))
    ring.add("E")
    moved = sum(placement[k] != ring.get(k) for k in keys)
    print(f"consistent hashing, 4 -> 5 shards: {moved / len(keys):.0%} of keys move (ideal: 20%)")
    print("ring load (5 shards):", dict(sorted(Counter(ring.get(k) for k in keys).items())))
