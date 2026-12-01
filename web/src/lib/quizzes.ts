export type Question = {
  id: string;
  q: string;
  options: string[];
  answer: number; // index into options
  explain: string;
};

const qs = (num: number, list: Omit<Question, "id">[]): Question[] =>
  list.map((q, i) => ({ ...q, id: `${String(num).padStart(2, "0")}-${i + 1}` }));

export const quizzes: Record<number, Question[]> = {
  1: qs(1, [
    {
      q: "A user in Sydney calls your Frankfurt API. Your server metrics show 20 ms per request, but the user sees ~1.2 s. What explains most of the gap?",
      options: ["The database is slow", "Network round trips (DNS, TCP, TLS, request) over ~280 ms each", "The browser is rendering slowly", "The server CPU is overloaded"],
      answer: 1,
      explain: "Server metrics only measure time inside the server. Each long-distance round trip costs ~280 ms, and a new connection needs several.",
    },
    {
      q: "You're launching an MVP for 500 users. What's the best starting architecture?",
      options: ["Kubernetes cluster with autoscaling", "Load balancer + 3 app servers + read replicas", "One server (maybe with a managed database)", "Microservices with a message queue"],
      answer: 2,
      explain: "Add components when a named problem needs them. One server is simple, cheap and fast to change.",
    },
    {
      q: "What's usually the first thing worth splitting off a single server?",
      options: ["The database", "The CSS files", "The logs", "The DNS"],
      answer: 0,
      explain: "App and DB compete for CPU/RAM/disk, and multiple app servers need a shared DB anyway.",
    },
    {
      q: "Why does HTTP keep-alive (connection reuse) matter for latency?",
      options: ["It compresses responses", "It skips the TCP and TLS handshakes on later requests", "It caches the database", "It makes DNS faster"],
      answer: 1,
      explain: "Reusing an open connection avoids paying 2-3 round trips of handshakes on every request.",
    },
  ]),
  2: qs(2, [
    {
      q: "Your app stores user sessions in server memory. You add a second server behind a load balancer. What happens?",
      options: ["Nothing, it just works", "Users randomly appear logged out", "The database crashes", "Requests get faster"],
      answer: 1,
      explain: "Server B doesn't have the session stored on server A. Move sessions to Redis/DB or use signed tokens.",
    },
    {
      q: "Which is a real downside of vertical scaling?",
      options: ["Requires rewriting the app", "Needs a load balancer", "Hard ceiling and still a single point of failure", "Can't run databases"],
      answer: 2,
      explain: "There's a biggest machine, prices rise steeply near the top, and one big machine still dies.",
    },
    {
      q: "Where should user-uploaded files live once you have multiple app servers?",
      options: ["Local disk of the server that received the upload", "Object storage like S3", "In the load balancer", "In each user's browser"],
      answer: 1,
      explain: "Every server must be able to read every file. Object storage is shared, durable and cheap.",
    },
    {
      q: "Why is the database usually scaled vertically for as long as possible?",
      options: ["Databases can't run on more than one machine", "Splitting a stateful DB is much harder than adding stateless app copies", "Vertical scaling is always cheaper", "Load balancers can't route SQL"],
      answer: 1,
      explain: "The DB is all state. Sharding is complex, so you exhaust bigger machines, replicas and caching first.",
    },
  ]),
  3: qs(3, [
    {
      q: "Some requests take 20 ms and others 30 s. Which load-balancing algorithm fits best?",
      options: ["Round robin", "Least connections", "Random", "IP hash"],
      answer: 1,
      explain: "Least connections avoids piling new requests onto a server that's busy with long ones.",
    },
    {
      q: "Your autoscaler adds and removes an instance every few minutes. What's the fix?",
      options: ["Remove the max instance count", "Wider gap between thresholds, longer evaluation windows and cooldowns", "Switch to round robin", "Use bigger instances"],
      answer: 1,
      explain: "That's flapping. Scale out fast, scale in slowly, with hysteresis and cooldowns.",
    },
    {
      q: "Users see errors exactly when instances scale in. Most likely cause?",
      options: ["DNS caching", "Instances killed with requests still in flight (no draining)", "Too many replicas", "TLS certificate expired"],
      answer: 1,
      explain: "Enable connection draining and handle SIGTERM gracefully: stop taking new requests, finish current ones.",
    },
    {
      q: "Which metric is best for autoscaling background workers?",
      options: ["CPU of the API servers", "Queue depth / time to drain the queue", "Number of users logged in", "Disk usage"],
      answer: 1,
      explain: "Workers can be idle on CPU while jobs pile up. Queue depth reflects the real backlog.",
    },
    {
      q: "A TV ad will bring 10× traffic within a minute at 20:00. Best plan?",
      options: ["Rely on reactive CPU autoscaling", "Scheduled scale-out before 20:00 plus warm caches", "Turn off the load balancer", "Reduce the minimum instance count"],
      answer: 1,
      explain: "Instances take minutes to boot. Known spikes need capacity in place ahead of time.",
    },
  ]),
  4: qs(4, [
    {
      q: "A user updates their name, reloads, and sees the old name. Reads go to an async replica. What's this?",
      options: ["Cache stampede", "Replication lag", "Split brain", "Hot shard"],
      answer: 1,
      explain: "The replica hasn't applied the write yet. Use read-your-own-writes (route that user's reads to the primary briefly).",
    },
    {
      q: "What does adding read replicas NOT help with?",
      options: ["Read throughput", "Availability via failover", "Write throughput", "Running analytics without hurting the primary"],
      answer: 2,
      explain: "All writes still go through one primary, and every replica must apply every write.",
    },
    {
      q: "Payments must never lose an acknowledged write if the primary dies. Replication mode for the standby?",
      options: ["Asynchronous", "Synchronous / semi-synchronous", "No replication, just backups", "Multi-primary"],
      answer: 1,
      explain: "Sync replication confirms the write on a standby before acknowledging it, so failover loses nothing.",
    },
    {
      q: "What is 'split brain'?",
      options: ["Two nodes both acting as primary and accepting writes", "A query split across shards", "A cache with two eviction policies", "Running app and DB on one server"],
      answer: 0,
      explain: "It happens with bad failover: two primaries diverge. Managed failover and fencing prevent it.",
    },
  ]),
  5: qs(5, [
    {
      q: "Multi-tenant SaaS where nearly every query is scoped to one company. Best shard key?",
      options: ["created_at", "tenant_id", "A random UUID per row", "country"],
      answer: 1,
      explain: "Queries hit one shard, and joins within a tenant still work. Watch for one giant tenant.",
    },
    {
      q: "You range-shard an events table by created_at. What goes wrong?",
      options: ["Reads get slower", "All new writes hit one hot shard", "Joins become impossible", "Nothing"],
      answer: 1,
      explain: "'Now' always lives on the last shard, so it does all the writing while the others idle.",
    },
    {
      q: "With hash(key) % N, going from 4 to 5 shards moves roughly what share of keys?",
      options: ["~5%", "~20%", "~50%", "~80%"],
      answer: 3,
      explain: "Most keys change their modulo result. Consistent hashing moves only ~1/N (≈20%).",
    },
    {
      q: "Your DB is 300 GB, 2,000 writes/sec, CPU fine. Shard now?",
      options: ["Yes, immediately", "No. Tune indexes and size the machine first; shard when you measure the limit", "Yes, but by user name", "Switch to a CDN instead"],
      answer: 1,
      explain: "Sharding is a one-way door. A single well-tuned DB handles this comfortably.",
    },
    {
      q: "Why add virtual nodes to a consistent hash ring?",
      options: ["To encrypt keys", "To spread load more evenly across physical nodes", "To make lookups O(1)", "To enable transactions"],
      answer: 1,
      explain: "Many points per node smooth out the uneven arc sizes you get with one point each.",
    },
  ]),
  6: qs(6, [
    {
      q: "A query filters on status = ? and sorts by created_at. Best composite index?",
      options: ["(created_at, status)", "(status, created_at)", "(status) only", "Two separate indexes are always better"],
      answer: 1,
      explain: "Equality column first, then the range/sort column. Rows come out already sorted.",
    },
    {
      q: "An index on (a, b, c) helps which query?",
      options: ["WHERE b = ?", "WHERE c = ?", "WHERE a = ? AND b = ?", "WHERE b = ? AND c = ?"],
      answer: 2,
      explain: "The leftmost-prefix rule: the index is sorted by a first, so queries must use the leading columns.",
    },
    {
      q: "What's the main cost of adding many indexes?",
      options: ["Slower reads", "Slower writes and more storage", "Less durability", "No transactions"],
      answer: 1,
      explain: "Every insert/update/delete must update every index.",
    },
    {
      q: "A dashboard query takes 8 s. First move?",
      options: ["Add a read replica", "Run EXPLAIN ANALYZE and check for sequential scans", "Shard the table", "Add a CDN"],
      answer: 1,
      explain: "A missing index can make it about 1000× faster for free. A replica just runs the same slow query elsewhere.",
    },
    {
      q: "Why might WHERE LOWER(email) = ? ignore an index on email?",
      options: ["Indexes don't support text", "The function changes the value, so the plain index can't be used", "LOWER is too slow", "Email is unique"],
      answer: 1,
      explain: "Index the expression LOWER(email) instead, or store a normalized column.",
    },
  ]),
  7: qs(7, [
    {
      q: "Profiles are read 1000× per edit. Which caching pattern?",
      options: ["Write-behind", "Cache-aside with delete-on-write", "No cache", "Write-through for all users"],
      answer: 1,
      explain: "Only cache what's read. Deleting on write keeps it fresh, and the next read refills it.",
    },
    {
      q: "A hot key expires and 10,000 requests hit the DB at once. What's this, and one fix?",
      options: ["Cache penetration; bigger cache", "Cache stampede; single-flight lock or jittered TTLs", "Replication lag; sync replicas", "Hot shard; consistent hashing"],
      answer: 1,
      explain: "Only one request should recompute. Jitter stops keys from expiring together.",
    },
    {
      q: "Requests for IDs that don't exist always miss the cache and hit the DB. Fix?",
      options: ["Cache the 'not found' result briefly", "Increase the TTL", "Use write-through", "Add replicas"],
      answer: 0,
      explain: "Negative caching stops cache penetration.",
    },
    {
      q: "Why delete the cache key on update instead of setting the new value?",
      options: ["It's faster", "Concurrent updates can leave an older value in the cache if you set it", "Redis can't overwrite keys", "It saves memory"],
      answer: 1,
      explain: "With delete, the next read loads the current DB value, avoiding the race between writers.",
    },
    {
      q: "Which data should NOT be served from a long-TTL shared cache?",
      options: ["Product descriptions", "Feature-flag config", "An account balance shown at checkout", "Rendered blog posts"],
      answer: 2,
      explain: "Money at the moment of purchase must be exactly current. Read it from the primary.",
    },
  ]),
  8: qs(8, [
    {
      q: "Where should user-uploaded images live?",
      options: ["As BLOBs in Postgres", "In object storage, with the key stored in the DB", "On the app server disk", "In Redis"],
      answer: 1,
      explain: "Object storage + CDN is cheaper and faster, and it keeps the DB lean.",
    },
    {
      q: "You deployed a new logo.png but users see the old one. Best long-term fix?",
      options: ["Set max-age=0 everywhere", "Content-hashed filenames like logo.a81f.png", "Disable the CDN", "Ask users to clear their cache"],
      answer: 1,
      explain: "A new version gets a new URL, so you can cache 'forever' and still deploy instantly.",
    },
    {
      q: "What's the danger of caching /api/me at the CDN with Cache-Control: public?",
      options: ["Slower responses", "One user's private data served to other users", "Higher origin load", "None"],
      answer: 1,
      explain: "Personalized responses must be private / no-store.",
    },
    {
      q: "Why use presigned upload URLs?",
      options: ["They encrypt the file", "Clients upload directly to storage, so app servers skip the heavy bytes", "They make files public", "They resize images"],
      answer: 1,
      explain: "The app only authorizes; storage handles the bandwidth.",
    },
  ]),
  9: qs(9, [
    {
      q: "Which belongs in a queue rather than the request path?",
      options: ["Checking the password at login", "Sending the welcome email after signup", "Validating a form field", "Reading the cart to render checkout"],
      answer: 1,
      explain: "It's a slow, unreliable side effect the user doesn't need to wait for.",
    },
    {
      q: "Most queues deliver at-least-once. What must consumers be?",
      options: ["Stateful", "Idempotent", "Single-threaded", "Synchronous"],
      answer: 1,
      explain: "Messages can arrive twice (crash before ACK), so processing twice must be safe.",
    },
    {
      q: "What's a dead-letter queue for?",
      options: ["Deleted users", "Messages that keep failing after N attempts", "Slow consumers", "Encrypted messages"],
      answer: 1,
      explain: "It stops poison messages blocking the queue forever. Alert on it and replay later.",
    },
    {
      q: "You save an order then publish 'order_created'; the app crashes between the two. Which pattern prevents the lost event?",
      options: ["Circuit breaker", "Transactional outbox", "Read-your-writes", "Blue-green"],
      answer: 1,
      explain: "Write the event to an outbox table in the same transaction, and a relay publishes it.",
    },
    {
      q: "Several teams need to read the same event stream independently and replay history. Pick:",
      options: ["A simple work queue (SQS)", "A log like Kafka", "A Redis cache", "Cron jobs"],
      answer: 1,
      explain: "Logs keep messages, support many consumer groups with their own offsets, and allow replay.",
    },
  ]),
  10: qs(10, [
    {
      q: "Which operation is idempotent?",
      options: ["POST /payments", "UPDATE balance = balance - 100", "PUT /users/42 {name: 'Ada'}", "INSERT INTO orders VALUES (...)"],
      answer: 2,
      explain: "Setting a value N times leaves the same end state.",
    },
    {
      q: "Who should generate the idempotency key?",
      options: ["The server, per request", "The client, once per user intention, reused on retries", "The database", "The load balancer"],
      answer: 1,
      explain: "If each retry had a new key, the server couldn't tell it's the same operation.",
    },
    {
      q: "What actually makes idempotency safe when two retries arrive at the same moment?",
      options: ["Checking 'exists?' in app code first", "A UNIQUE constraint on the key in the database", "A longer timeout", "A bigger thread pool"],
      answer: 1,
      explain: "Check-then-insert races. The DB constraint guarantees only one wins.",
    },
    {
      q: "The same idempotency key arrives with a different amount. Best response?",
      options: ["Process it as a new payment", "Return the stored response silently", "Reject it as a client error (e.g. 422)", "Retry later"],
      answer: 2,
      explain: "Same key, different body means a client bug. Never guess which one was meant.",
    },
  ]),
  11: qs(11, [
    {
      q: "A dependency has p50 80 ms and p99 400 ms. Reasonable timeout?",
      options: ["100 ms", "~1 s", "30 s", "No timeout"],
      answer: 1,
      explain: "A bit above p99. Too low fails healthy calls; too high lets one slow dependency hold your threads.",
    },
    {
      q: "Which error should generally NOT be retried?",
      options: ["503", "Connection timeout", "400 Bad Request", "429 after Retry-After"],
      answer: 2,
      explain: "A bad request will fail the same way again.",
    },
    {
      q: "Why add jitter to exponential backoff?",
      options: ["To retry faster", "So many clients don't retry in sync and hammer a recovering service", "To log better", "To encrypt retries"],
      answer: 1,
      explain: "Randomness spreads retries out and prevents retry storms.",
    },
    {
      q: "Each of 3 layers retries 3 times. During an outage, one user request can become how many calls at the bottom?",
      options: ["3", "9", "27", "6"],
      answer: 2,
      explain: "3 × 3 × 3 = 27. Retry at one layer only and use retry budgets.",
    },
    {
      q: "A circuit breaker in the OPEN state…",
      options: ["Sends all traffic through", "Fails fast without calling the dependency", "Retries every call 5 times", "Restarts the dependency"],
      answer: 1,
      explain: "After a cooldown it goes half-open and lets trial calls test recovery.",
    },
  ]),
  12: qs(12, [
    {
      q: "Fixed window: limit 100/min. What's the edge problem?",
      options: ["It blocks everything", "200 requests can pass within a couple of seconds around the window boundary", "It needs a queue", "It can't work in Redis"],
      answer: 1,
      explain: "100 at 12:00:59 plus 100 at 12:01:00. Token bucket and sliding window avoid this.",
    },
    {
      q: "What does a token bucket allow that a leaky bucket smooths out?",
      options: ["Bursts up to the bucket capacity", "Unlimited traffic", "Only one request per second", "Requests without keys"],
      answer: 0,
      explain: "Tokens accumulate, so a burst can spend them, then the refill rate enforces the average.",
    },
    {
      q: "Your rate-limit Redis is down. For a login brute-force limiter, you should…",
      options: ["Fail open (allow everything)", "Fail closed or fall back to strict local limits", "Disable login", "Ignore it"],
      answer: 1,
      explain: "The limit protects security, so losing it is worse than briefly rejecting some traffic.",
    },
    {
      q: "For an LLM API, rate limiting by requests/min alone is weak because…",
      options: ["Requests are free", "One request can be 50 or 100k tokens, so cost varies hugely", "LLMs don't support limits", "Tokens can't be counted"],
      answer: 1,
      explain: "Limit tokens per minute too. That's what drives GPU load and cost.",
    },
    {
      q: "With 10 app servers each enforcing 100/min locally, a client can get up to:",
      options: ["100/min", "1,000/min", "10/min", "Unlimited"],
      answer: 1,
      explain: "Use a shared counter (Redis) or enforce at the gateway, or divide the limit per server.",
    },
  ]),
  13: qs(13, [
    {
      q: "Average latency 180 ms, p99 2.3 s. What does that mean?",
      options: ["Everything is fine", "1 in 100 requests takes 2.3 s; pages making many calls will often hit it", "The average is wrong", "The DB is down"],
      answer: 1,
      explain: "Averages hide the tail. Track p50/p95/p99.",
    },
    {
      q: "What should page someone at 3 am?",
      options: ["CPU > 80%", "Error rate above SLO for 5 minutes", "A new deploy finished", "Disk at 60%"],
      answer: 1,
      explain: "Alert on symptoms users feel. Causes go on dashboards or tickets.",
    },
    {
      q: "A 99.9% monthly SLO allows roughly how much 'bad' time?",
      options: ["~4 minutes", "~43 minutes", "~7 hours", "~3 days"],
      answer: 1,
      explain: "0.1% of ~43,800 minutes. 99.99% is ~4 minutes.",
    },
    {
      q: "Which tool shows where the time went in one specific slow request across services?",
      options: ["Metrics", "Distributed tracing", "Uptime pings", "A load test"],
      answer: 1,
      explain: "A trace shows each hop's duration. Then use logs (filtered by trace ID) for the details.",
    },
    {
      q: "Low CPU everywhere but p99 latency is 3 s. Most likely?",
      options: ["Too much computation", "Waiting: a slow dependency, pool exhaustion or locks", "Too many indexes", "A CDN problem"],
      answer: 1,
      explain: "Low CPU plus high latency means the app is waiting, not computing.",
    },
  ]),
  14: qs(14, [
    {
      q: "Order of fixes for a slow, read-heavy 200 GB database:",
      options: ["Shard → cache → indexes", "Indexes → cache → read replicas", "Replicas → shard → indexes", "CDN → shard → replicas"],
      answer: 1,
      explain: "Cheapest and most effective first. Sharding solves write and size problems this DB doesn't have.",
    },
    {
      q: "The recommendations service is down and the whole product page fails. Missing patterns?",
      options: ["Sharding and replicas", "Timeout + circuit breaker with fallback + bulkhead", "CDN and object storage", "Idempotency keys"],
      answer: 1,
      explain: "Non-critical dependencies must degrade gracefully, never take down the critical path.",
    },
    {
      q: "The email worker sometimes sends a receipt twice. Best fix?",
      options: ["Turn off retries", "Dedupe by message/order ID in the consumer, with a visibility timeout longer than processing", "Add more workers", "Use a CDN"],
      answer: 1,
      explain: "At-least-once delivery requires idempotent consumers.",
    },
    {
      q: "A small team building the final system should run which components themselves?",
      options: ["Kafka and DB failover", "Mostly managed services; build the app logic and the decisions", "Their own CDN", "Their own object storage"],
      answer: 1,
      explain: "Managed DBs, queues, caches and CDNs let a small team focus on the product.",
    },
  ]),
  15: qs(15, [
    {
      q: "'Design Twitter.' Your first move?",
      options: ["Draw the load balancer", "Ask clarifying questions to scope features and scale", "Pick Kafka", "Write the SQL schema"],
      answer: 1,
      explain: "Requirements first. Drawing boxes before knowing what to build is the #1 failure.",
    },
    {
      q: "1 billion requests/day is roughly how many per second on average?",
      options: ["~1,200", "~12,000", "~120,000", "~1.2M"],
      answer: 1,
      explain: "1B ÷ ~86,400 s ≈ 11,600/s. Peak is 2-5× that.",
    },
    {
      q: "Why do back-of-the-envelope estimates matter?",
      options: ["Interviewers like math", "They decide the architecture: read/write ratio, storage, whether caching/sharding is needed", "To pick a programming language", "They don't"],
      answer: 1,
      explain: "The numbers tell you which problems you actually have.",
    },
  ]),
  16: qs(16, [
    {
      q: "How many codes do 7 base62 characters give?",
      options: ["~62 million", "~3.5 billion", "~3.5 trillion", "~10^20"],
      answer: 2,
      explain: "62^7 ≈ 3.5 × 10^12. Plenty for years.",
    },
    {
      q: "Why do most shorteners use 302 instead of 301?",
      options: ["302 is faster", "Every click reaches the service, so it can count clicks and change or expire targets", "301 is deprecated", "Browsers block 301"],
      answer: 1,
      explain: "Browsers cache 301 permanently and skip the service.",
    },
    {
      q: "Where should click analytics happen?",
      options: ["Synchronously before redirecting", "Asynchronously via a queue/stream", "In the browser only", "In the DB primary"],
      answer: 1,
      explain: "Keep the redirect fast. Analytics can lag and must never break redirects.",
    },
    {
      q: "Why avoid purely sequential short codes?",
      options: ["They're too long", "They're guessable, so people can enumerate everyone's links", "They collide", "Base62 can't encode them"],
      answer: 1,
      explain: "Use random codes or shuffle the counter (multiply by a prime modulo 62^7).",
    },
  ]),
  17: qs(17, [
    {
      q: "Where do 1M+ driver location updates per second go for matching?",
      options: ["Postgres, one row update each", "An in-memory geo index sharded by region, with the raw stream to Kafka", "Object storage", "The CDN"],
      answer: 1,
      explain: "Only the latest position matters for matching. History is written asynchronously.",
    },
    {
      q: "How do you find drivers near a rider efficiently?",
      options: ["Scan all drivers and compute distance", "Geospatial cells (geohash/H3/S2): query the rider's cell + neighbours", "Sort drivers by ID", "Ask every driver app"],
      answer: 1,
      explain: "Cells turn 'nearby' into a few key lookups.",
    },
    {
      q: "How do you guarantee one driver isn't assigned two rides at once?",
      options: ["Hope it's rare", "A conditional update: SET ride = X WHERE ride IS NULL (compare-and-set)", "Cache the assignment", "Use eventual consistency"],
      answer: 1,
      explain: "Only one matcher's update succeeds. The other moves on to the next driver.",
    },
    {
      q: "Why partition Uber's data by geography?",
      options: ["Legal reasons only", "Rides and matching are local, so regions rarely need to talk to each other", "It's cheaper storage", "To simplify the apps"],
      answer: 1,
      explain: "A Berlin rider never matches a Tokyo driver. Regions scale independently.",
    },
  ]),
  18: qs(18, [
    {
      q: "Where should video bytes be served from?",
      options: ["App servers via the load balancer", "Edge caches close to users (CDN / caches inside ISPs)", "The primary database", "Directly from the encoding workers"],
      answer: 1,
      explain: "Tens of Tbps at peak can only come from the edge.",
    },
    {
      q: "How does playback adapt when the network gets worse?",
      options: ["The server re-encodes live", "The player picks a lower-bitrate version for upcoming segments (ABR)", "The CDN compresses more", "It pauses until the network recovers"],
      answer: 1,
      explain: "Videos are split into short segments at many qualities. The player switches per segment.",
    },
    {
      q: "How is a 2-hour master encoded quickly?",
      options: ["One very large machine", "Split into chunks, encode in parallel via a job queue, then package", "Encode only when someone presses play", "Upload it already encoded"],
      answer: 1,
      explain: "Chunked parallel encoding with idempotent jobs, autoscaled on queue depth.",
    },
    {
      q: "Consistency for 'continue watching' position?",
      options: ["Strong, synchronous across regions", "Eventual is fine", "None; don't store it", "Store it in the CDN"],
      answer: 1,
      explain: "Resuming a few seconds off is harmless, and a partitioned high-write store scales well.",
    },
  ]),
  19: qs(19, [
    {
      q: "What's the main benefit of feature flags?",
      options: ["Faster builds", "Separating deploy from release: gradual rollout and an instant kill switch", "Smaller bundles", "Better SEO"],
      answer: 1,
      explain: "Code ships dark, and turning it on or off is a config change.",
    },
    {
      q: "You're upgrading the runtime of the whole service. Safest rollout?",
      options: ["Feature flag", "Canary release comparing v2 vs v1 metrics with auto-rollback", "Deploy to 100% at night", "A/B test"],
      answer: 1,
      explain: "Canaries gate a whole build on a slice of traffic.",
    },
    {
      q: "You're replacing the search backend and want to test with real traffic before users see it:",
      options: ["Blue-green switch", "Shadow traffic: mirror requests and compare results", "Feature flag at 100%", "Chaos engineering"],
      answer: 1,
      explain: "Shadowing is invisible to users. Make sure it causes no side effects.",
    },
    {
      q: "A new column is needed while old and new versions run side by side. Approach?",
      options: ["Rename the column in the same deploy", "Expand → migrate → contract across releases", "Stop all traffic during the migration", "Use a cache instead"],
      answer: 1,
      explain: "Backward-compatible steps let both versions work during the rollout.",
    },
    {
      q: "Canary error rate looks the same, but conversions dropped 3%. What do you do?",
      options: ["Keep ramping, the errors are fine", "Pause / roll back and investigate; business metrics are guardrails too", "Delete the metric", "Add more instances"],
      answer: 1,
      explain: "Technical health isn't the only signal. Confirm it's significant, but don't ramp into a revenue drop.",
    },
  ]),
};

export const allQuestionIds = Object.values(quizzes).flat().map((q) => q.id);

export const exam: Omit<Question, "id">[] = [
  { q: "A flash sale tomorrow at 10:00 is expected to bring 20× traffic. Which is NOT a sensible preparation?", options: ["Scheduled scale-out before 10:00", "Warming caches for sale products", "Removing rate limits to let everyone in", "Making checkout idempotent"], answer: 2, explain: "Rate limits and load shedding are your safety valve under extreme load." },
  { q: "p99 latency is 3 s, CPU everywhere is 20%. Where do you look first?", options: ["Add CPUs", "Traces, to find which dependency or pool the request waits on", "Shard the DB", "Clear the CDN"], answer: 1, explain: "Low CPU plus high latency means waiting. Traces locate the slow hop." },
  { q: "Users see an old price for 10 minutes after a change. Which is NOT a plausible cause?", options: ["App cache TTL without invalidation", "CDN caching the product page", "Browser cache", "A missing database index"], answer: 3, explain: "An index affects speed, not staleness." },
  { q: "Which pairing is correct?", options: ["Replicas → write scaling", "Sharding → write and data-size scaling", "CDN → database scaling", "Indexes → availability"], answer: 1, explain: "Replicas scale reads, sharding scales writes and size, CDNs offload static/edge traffic, indexes speed up queries." },
  { q: "A worker charges a card, then crashes before ACK. What prevents a double charge?", options: ["Exactly-once queues", "An idempotency key passed to the payment provider + a dedupe record", "A longer timeout", "Running fewer workers"], answer: 1, explain: "At-least-once delivery + idempotent processing = effectively once." },
  { q: "Autoscale an API and background workers. Which metrics?", options: ["Both on disk usage", "API: requests/instance or CPU; workers: queue depth", "Both on memory", "API: queue depth; workers: CPU"], answer: 1, explain: "Each scales on the signal that reflects its own backlog." },
  { q: "Which statement about a CDN is FALSE?", options: ["It reduces latency for far-away users", "It absorbs DDoS traffic", "It should cache personalized API responses publicly", "It offloads the origin"], answer: 2, explain: "Personalized responses must be private/no-store or you leak data." },
  { q: "During a dependency outage your retries multiply load 27×. What helps most?", options: ["More retries", "Retry at one layer, use backoff + jitter, retry budgets and a circuit breaker", "Shorter cache TTL", "Bigger database"], answer: 1, explain: "Stop amplification and fail fast while the dependency recovers." },
  { q: "A URL shortener gets 20k redirects/sec, mostly for a few links. Biggest win?", options: ["Sharding the links table", "Caching (Redis + in-process/edge) for hot codes", "Synchronous replication", "Bigger IDs"], answer: 1, explain: "The read-heavy hot set fits in memory." },
  { q: "Which needs strong consistency in a ride-hailing app?", options: ["Driver location on the map", "Assigning a driver to a ride", "Trip history analytics", "Recommended pickup spots"], answer: 1, explain: "Double-booking a driver is a real bug. Locations can be slightly stale." },
  { q: "The best way to roll out a risky new checkout to the public?", options: ["Ship to 100% and monitor", "Flag off → internal → 1% → ramp with guardrail metrics and a kill switch", "Only test in staging", "Ask users for feedback after launch"], answer: 1, explain: "Limit the blast radius, observe, and be able to roll back in seconds." },
  { q: "Which is a good reason to introduce a message queue?", options: ["To make a login check faster", "To absorb spikes and decouple slow side effects from the request", "To replace the database", "To cache images"], answer: 1, explain: "Queues buffer and decouple. Synchronous needs stay synchronous." },
];
