# 08 · CDN & object storage

## The problem

Two new pains:

1. **Files.** Users upload images, videos and PDFs. Storing them on app servers breaks horizontal scaling (chapter 02), and serving a 50 MB video through your app wastes CPU and bandwidth.
2. **Distance.** Your servers are in Frankfurt. A user in Tokyo waits about 250 ms per round trip, for every image, script and stylesheet.

## Object storage

**Object storage** (S3, Cloudflare R2, Google Cloud Storage, Azure Blob) is a huge key → file store run by a cloud provider: you give each file a name (the key) and get it back by that name.

- You `PUT` a file under a key (`avatars/42.jpg`) and `GET` it back by key
- Effectively unlimited size, very durable (S3 advertises "11 nines", 99.999999999%: store 10 million files and you'd expect to lose one about every 10,000 years), and cheap per GB
- **Not a filesystem.** No partial edits; you replace whole objects. Higher latency than local disk.

### Upload pattern: presigned URLs

Don't stream uploads through your app servers. Let the client upload **directly** to storage. Your app hands the browser a **presigned URL**: a temporary upload link, signed with your storage credentials, that only allows uploading that one file for a few minutes.

```mermaid
sequenceDiagram
    participant C as Client
    participant App
    participant S3 as Object storage
    participant DB
    C->>App: I want to upload avatar.jpg (2 MB)
    App->>App: check auth, size, type
    App-->>C: presigned PUT URL (valid 5 min)
    C->>S3: PUT avatar.jpg (directly)
    S3-->>C: 200 OK
    C->>App: upload done, key = avatars/42.jpg
    App->>DB: save key on user row
```

The app only handles tiny JSON requests and storage takes the heavy bytes. The **database stores the key (a pointer), never the file itself.**

## CDN (content delivery network)

A **CDN** (Cloudflare, CloudFront, Fastly, Akamai) is a network of servers around the world (**edge locations**, also called PoPs, points of presence) that cache your content close to users.

```mermaid
flowchart TB
    subgraph Tokyo
        UT[User in Tokyo] --> ET[CDN edge Tokyo]
    end
    subgraph São Paulo
        US[User in São Paulo] --> ES[CDN edge São Paulo]
    end
    subgraph Frankfurt
        UF[User in Berlin] --> EF[CDN edge Frankfurt]
    end
    ET -.->|"cache MISS only"| O
    ES -.->|"cache MISS only"| O
    EF -.->|"cache MISS only"| O
    O["Origin<br/>(object storage / your app)"]
```

How it works:

1. The user asks for `cdn.example.com/avatars/42.jpg` and DNS routes them to the **nearest edge**.
2. **Hit:** the edge has it and returns it in ~10-20 ms.
3. **Miss:** the edge fetches it from the **origin** (your own servers or storage) once, caches it, and returns it. Later users nearby get the hit.

How long the edge keeps it is controlled by the `Cache-Control` HTTP header from the origin. `max-age` is in seconds (31,536,000 is one year), `public` means anyone may cache it, and `private` / `no-store` mean only the user's own browser may keep it, or nobody:

```
Cache-Control: public, max-age=31536000, immutable    ← static assets with versioned names
Cache-Control: public, max-age=60                     ← semi-dynamic pages
Cache-Control: private, no-store                      ← personal data, never cache at the edge
```

<!-- sim:cdn -->

### Cache busting

To update a cached file, **change its name**: `app.3f9a2c.js` instead of `app.js`. The extra characters are a fingerprint of the file's contents, so every new version gets a new name. Then you can cache it "forever" and deploy instantly. Purging the CDN (telling it to delete its copies) is the slower, fallback option.

### What else CDNs do for you

- **Cut latency** (shorter distance, and TLS terminates at the edge)
- **Offload the origin** (90%+ of static traffic never reaches you)
- **Absorb DDoS attacks** (floods of junk traffic meant to knock you offline) and give you a **WAF** (web application firewall, which blocks malicious requests)
- Image resizing, compression (gzip/brotli), HTTP/3
- **Edge compute** (Workers, Lambda@Edge): run small bits of logic close to the user

## The full static path

```mermaid
flowchart LR
    U[User] --> CDN[CDN edge]
    CDN -->|miss| S3[(Object storage)]
    U -->|API calls| LB{{Load balancer}} --> App[App servers]
    App -->|presigned URLs| U
    App --> DB[(DB: stores keys only)]
```

## When X vs when Y

<details>
<summary><b>Q1. Store user-uploaded images in the database as BLOBs (raw file bytes in a database column), or in object storage?</b></summary>

Object storage, with the key or URL in the DB. Blobs bloat the DB, slow down backups and replication, and use expensive DB I/O for something storage and a CDN serve far more cheaply. Small exceptions exist (tiny thumbnails in some designs), but the default is object storage.
</details>

<details>
<summary><b>Q2. Should API JSON responses go through the CDN?</b></summary>

Public, non-personal responses that are the same for everyone (product catalog, public profiles) can, with a short `max-age` or `stale-while-revalidate` (serve the old copy while fetching a fresh one), and that can remove huge load. Personalized responses (`/me`, cart) should be `private` or `no-store`. Getting this wrong leaks one user's data to another.
</details>

<details>
<summary><b>Q3. You deployed a new `logo.png` but users still see the old one. Why, and how do you avoid it next time?</b></summary>

The CDN and browsers cached the old file under the same URL. Purge it now. Next time use content-hashed filenames (`logo.a81f.png`) so a new version is a new URL.
</details>

<details>
<summary><b>Q4. Upload through your app server or with a presigned URL?</b></summary>

A presigned URL in almost all cases: no large bodies tying up app workers, no timeouts on slow mobile uploads, and less bandwidth cost. Proxy through the app only when you must inspect or transform the bytes in-line, and even then consider an "uploaded" event that triggers background processing (chapter 09).
</details>
