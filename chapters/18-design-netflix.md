# 18 · Design a video streaming service (Netflix)

This one is about **moving enormous amounts of bytes cheaply**: video processing pipelines, object storage, CDNs and adaptive streaming. The "app" part is comparatively small.

## 1 · Requirements

**Functional**
- Browse a catalog and see personalized rows
- Press play: video starts fast and adapts to the network
- Resume where you left off, on any device
- Internal: studios upload masters (the original, full-quality files) that get processed into streamable formats
- Out of scope: billing, live streaming, social features

**Non-functional**
- **Start playback in < 2 s**, minimal rebuffering
- Massive egress (data sent out of your network, which cloud providers charge for): at peak, video is a large share of internet traffic
- Catalog/metadata must be highly available. A slightly stale "continue watching" is fine.

## 2 · Estimates

- 200M members, ~100M streams/day, peak ~15M concurrent streams
- Average **bitrate** (data per second of video) ~5 Mbps (megabits per second) → 15M × 5 Mbps = **75 Tbps** (terabits per second) **at peak**. No single data center can serve that. **Video must come from the edge.**
- Catalog: ~20k titles × dozens of **encodings** each (versions at different qualities and formats) → petabytes (thousands of terabytes) in object storage, but a tiny number of *titles* make up most views (caching heaven).

## 3 · Two very different systems

```mermaid
flowchart TB
    subgraph Control["Control plane (AWS-style cloud): small requests"]
        API[API gateway] --> CAT[Catalog service]
        API --> PERS[Personalization / recommendations]
        API --> PLAY[Playback service<br/>which files, which CDN, DRM license]
        API --> HIST[Viewing history]
    end
    subgraph Data["Data plane (CDN): huge bytes"]
        OCA["Edge caches inside ISPs<br/>(Netflix Open Connect)"]
    end
    U[TV / phone / browser] --> API
    U -->|video segments| OCA
    OCA -.->|fill at night| ORIGIN[(Object storage<br/>all encodings)]
```

- **Control plane:** login, browsing, recommendations, "which file should this device play?" Normal microservices (many small services, each owning one job), caches and databases. Small payloads.
- **Data plane:** the actual video bytes, served from caches **inside ISPs** (internet service providers, the companies that connect homes to the internet), very close to viewers.

## 4 · The upload & processing pipeline

```mermaid
flowchart LR
    S[Studio master file<br/>hundreds of GB] --> UP[Upload to object storage]
    UP --> Q[[Job queue]]
    Q --> SPLIT[Split into chunks]
    SPLIT --> ENC["Parallel encoders<br/>(many resolutions × bitrates × codecs)"]
    ENC --> PKG["Package into segments<br/>(HLS / DASH, ~2-6 s each)"]
    PKG --> STORE[(Object storage)]
    STORE --> PUSH[Pre-position on edge caches<br/>off-peak]
```

- **Chunk and encode in parallel**: split the video into chunks and **encode** them (compress them into streamable formats) across many workers. A queue hands out the chunks, and the workers autoscale on queue depth (chapters 03 & 09). A 2-hour movie gets processed in minutes, not days.
- Each title becomes a **ladder** of encodings: 240p…4K, several bitrates, several codecs (compression formats: H.264, HEVC, AV1) for different devices.
- Jobs are **idempotent** per chunk (chapter 10), so a crashed encoder just gets its chunk retried.

## 5 · Playback: adaptive bitrate streaming

```mermaid
sequenceDiagram
    participant P as Player
    participant API as Playback API
    participant E as Edge cache (ISP)
    P->>API: play title 123 (device, DRM support, network)
    API-->>P: manifest URL + nearest healthy edges + license
    P->>E: GET manifest (list of qualities + segment URLs)
    P->>E: GET segment 1 @ 720p
    Note over P: buffer filling fast, bandwidth is good
    P->>E: GET segment 2 @ 1080p
    Note over P: network drops
    P->>E: GET segment 3 @ 480p (switch down, no rebuffer)
```

The video is split into short **segments**, each available at every quality. The **player** measures throughput (download speed) and buffer level (how many seconds are already downloaded) and picks the quality for each next segment. That's how it adapts without stopping.

<!-- sim:abr -->

## 6 · Deep dives

### Why caches inside ISPs?

- Egress from a cloud region to the internet is expensive and far away
- Edge boxes inside ISP networks serve users within a few ms, with no transit cost (the fees networks charge to carry each other's traffic)
- Popular titles are **pre-positioned** overnight (predicted from viewing data), so peak-hour traffic almost never reaches the origin
- If an edge is overloaded or down, the playback service steers clients to the next best one (health checks, chapter 03)

### Catalog & personalization

- Metadata (titles, descriptions, artwork) is read-heavy and changes rarely → heavily cached (chapter 07), replicated across regions
- Home-page rows are **precomputed** offline per user (machine-learning jobs that run on a schedule) and cached. Serving is a lookup, not a model run per request.
- If personalization is down → fall back to popular/trending rows (circuit breaker + fallback, chapter 11)

### "Continue watching"

- The player sends a heartbeat (a small "still here, at minute 42" message) with its position every ~10-30 s
- Writes go into a high-write store (Cassandra-style, keyed by `user_id`)
- **Eventual consistency** (copies may disagree for a moment but catch up) is fine: resuming 10 seconds early is not a problem

### Resilience culture

Netflix popularized **chaos engineering** (Chaos Monkey): deliberately killing instances in production to prove the system survives. That's testing in production (chapter 19) applied to reliability.

## 7 · Wrap-up

- **Separate the control plane (small, smart) from the data plane (huge, dumb, at the edge).**
- Spend compute once (encoding) to save bandwidth forever.
- The client is part of the system (adaptive bitrate).
- Monitor: playback start time, rebuffer ratio, bitrate delivered, edge cache hit rate.

## When X vs when Y

<details>
<summary><b>Q1. Serve video from your app servers through the load balancer?</b></summary>

Never. Video bytes go from object storage through CDN/edge caches straight to players. App servers only hand out manifests (the list of video segment URLs for each quality), licenses (keys that let the device decrypt the video) and URLs. Pushing tens of Tbps through app servers would be absurdly expensive and slow.
</details>

<details>
<summary><b>Q2. Encode every quality on demand when someone presses play, or ahead of time?</b></summary>

Ahead of time for a catalog that's watched many times: encode once, serve millions. On-demand transcoding (converting video between formats when it's requested) makes sense for user-generated content with a long tail (a huge number of videos that are each watched rarely) (some platforms encode popular videos fully and rare ones lazily).
</details>

<details>
<summary><b>Q3. Strong or eventual consistency for viewing progress?</b></summary>

Eventual. Losing a few seconds of position is harmless, and a high-write, partitioned store (keyed by user) scales far better than synchronous strong consistency across regions.
</details>
