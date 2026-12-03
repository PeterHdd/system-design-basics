# 17 · Design a ride-hailing app (Uber)

This one tests **real-time location at scale**, **geospatial indexing** (finding things by location), and **consistency where it matters** (one driver, one ride).

## 1 · Requirements

**Functional**
- Drivers send their location every few seconds while online
- A rider requests a ride and sees nearby drivers and an ETA (estimated time of arrival)
- Match the rider with a nearby available driver; the driver accepts or declines
- Both see each other's live location during the trip
- Out of scope: payments in depth, surge pricing details, ratings

**Non-functional**
- Matching in a few seconds
- **A driver must never be assigned to two rides**. That needs **strong consistency**: every part of the system agrees on the latest assignment immediately.
- Location updates are huge in volume but individually unimportant (losing one is fine)
- Available in every city; data is naturally **partitioned by region**

## 2 · Estimates

- 5M drivers online at peak, location every 4 s → **~1.25M location writes/sec**
- Rides: ~20M/day → **~250 ride requests/sec**, ~1k at peak
- Location payload ~100 bytes. We only need **the latest** position for matching, plus a trip trail.

**Key insight:** location updates outnumber ride requests 1000:1. They need a completely different path from trips.

## 3 · API

```
PUT  /drivers/me/location   {lat, lng, heading}       (driver app, every ~4 s; or a WebSocket)
POST /rides                 {pickup, dropoff}  → {ride_id, status: matching}
POST /rides/{id}/accept     (driver)
GET  /rides/{id}            → status, driver, ETA      (or pushed over WebSocket)
```

## 4 · Data model

| Data | Store | Why |
|---|---|---|
| Driver's current location + status | **In-memory geo index** (Redis GEO / custom, sharded by region) | 1M+ writes/sec, only the latest value matters, needs "nearby" queries |
| Rides (a state machine: each ride moves through fixed steps, matching → assigned → in progress → completed) | **Relational DB** (Postgres), sharded by city/region | Transactions, strong consistency for assignment |
| Location history / trip trails | Append-only store (Kafka → Cassandra / object storage) | Huge volume, write-once, read rarely |

## 5 · High-level design

```mermaid
flowchart TB
    DA[Driver app] -->|"location every 4 s<br/>(WebSocket)"| GW[Gateway / connection servers]
    RA[Rider app] -->|request ride| GW
    GW --> LOC[Location service]
    LOC --> GEO[("Geo index<br/>(in-memory, per region)")]
    LOC --> K[[Location stream<br/>Kafka]]
    K --> HIST[(Trip trails / analytics)]
    GW --> RIDE[Ride service]
    RIDE --> MATCH[Matching service]
    MATCH -->|"drivers near pickup?"| GEO
    MATCH -->|"assign (atomic)"| DB[(Rides DB)]
    RIDE --> DB
    MATCH --> PUSH[Notification / push]
    PUSH --> DA
    PUSH --> RA
```

## 6 · Deep dives

### Finding nearby drivers: geospatial indexing

"Which drivers are within 2 km of this point?" can't be a full scan of 5M drivers.

```mermaid
flowchart LR
    subgraph Grid["World split into cells (geohash / H3 / S2)"]
        A1[cell 9q8yy] --- A2[cell 9q8yz] --- A3[cell 9q8z0]
        B1[cell 9q8yv] --- B2["cell 9q8yw<br/>📍 rider"] --- B3[cell 9q8yx]
    end
```

- Divide the map into cells: **geohash** (string prefixes, nearby points share prefixes), **Google S2**, or **Uber's H3** (hexagons).
- Index: `cell_id → set of available drivers`.
- Query: the rider's cell + its neighbours → candidate drivers → sort by real road ETA.
- When a driver moves, remove them from the old cell and add them to the new one.

Redis has this built in (`GEOADD`, `GEOSEARCH`), which is fine for an interview, and you shard by region.

<!-- sim:geo-index -->

### Handling 1M+ location writes/sec

- Keep **only the latest** location in memory. No durable write per update.
- **Shard by region/city**: drivers in Berlin never need to be compared with drivers in Tokyo.
- Stream raw updates to Kafka for trip trails, ETA models and analytics (asynchronously, chapter 09).
- Use **WebSockets**: a connection the app keeps open, so either side can send a message at any time without a new request. Keep the connection servers stateless with respect to business logic.

### Matching without double-booking

Two riders' matchers may pick the same nearby driver at the same moment.

```mermaid
sequenceDiagram
    participant M1 as Matcher (rider A)
    participant M2 as Matcher (rider B)
    participant DB as Rides DB
    M1->>DB: UPDATE drivers SET ride=A WHERE id=7 AND ride IS NULL
    M2->>DB: UPDATE drivers SET ride=B WHERE id=7 AND ride IS NULL
    DB-->>M1: 1 row updated ✅ assigned
    DB-->>M2: 0 rows updated → try next driver
```

A **conditional update** (compare-and-set: "assign this driver only if they're still available", in one atomic step) or a short lock with a TTL makes assignment atomic. Offer the ride to the driver with a timeout (~15 s). If they decline or time out, release them and try the next candidate.

### Ride state machine

```mermaid
stateDiagram-v2
    [*] --> Matching
    Matching --> DriverAssigned: driver accepts
    Matching --> Cancelled: no driver / rider cancels
    DriverAssigned --> InProgress: pickup
    DriverAssigned --> Cancelled
    InProgress --> Completed: dropoff
    Completed --> [*]
```

Each transition is a guarded update (`WHERE status = 'matching'`) and **idempotent** (chapter 10). The apps retry on bad networks constantly.

### Failure thinking

- Location service down → matching uses slightly stale positions. Degrade, don't fail.
- A region's geo index is lost → rebuild it within seconds from the next location updates (it's soft state: data that's cheap to rebuild, so losing it is fine).
- Rides DB primary fails → failover. This is the one place we pay for strong consistency.

## 7 · Wrap-up

- **Two paths:** a huge, lossy, in-memory location path and a small, strongly consistent ride path.
- Partition everything by geography.
- Monitor: match time, match success rate, location update lag, ETA accuracy.

## When X vs when Y

<details>
<summary><b>Q1. Should every location update be written to Postgres?</b></summary>

No. 1M+ writes/sec of data where only the latest value matters belongs in an in-memory geo index (sharded by region), with the raw stream going to Kafka for history. Postgres holds the rides, which need transactions.
</details>

<details>
<summary><b>Q2. Geohash vs a quadtree vs H3?</b></summary>

All divide space into cells. Geohash is simple and prefix-based (easy in Redis or any key-value store) but has edge effects at cell borders (query the neighbours too). Quadtrees adapt to density (small cells downtown, big ones in the countryside). H3 hexagons have equal-distance neighbours, which is nice for ETAs and surge pricing. In an interview, any of them is fine if you explain the "query my cell + neighbours" idea.
</details>

<details>
<summary><b>Q3. Push driver locations to riders with polling (the app asking "anything new?" every few seconds) or WebSockets?</b></summary>

WebSockets (or similar persistent connections) for the active trip: updates every few seconds to two parties, with lower latency and overhead than polling. Polling is acceptable as a fallback on bad networks.
</details>
