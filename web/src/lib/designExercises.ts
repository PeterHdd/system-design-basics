export type DesignExerciseData = {
  id: string;
  prompt: string;
  rubric: string[];
};

/** Open-ended "design it yourself" exercises for the case-study chapters. */
export const designExercises: Record<number, DesignExerciseData> = {
  15: {
    id: "design-15",
    prompt:
      "Warm-up: design a 'paste bin' (users paste text, get a short link, others view it). 10M new pastes/day, 10:1 read:write, pastes up to 1 MB, optional expiry. Give requirements, estimates, API, data model, high-level design and one deep dive.",
    rubric: [
      "Clarifies functional and non-functional requirements",
      "Estimates QPS and storage (~115 writes/s, ~1.2k reads/s, TBs/year)",
      "Stores paste content in object storage, metadata in a DB",
      "Uses caching/CDN for reads",
      "Handles expiry (TTL check + cleanup job)",
      "Discusses ID generation and abuse/rate limiting",
    ],
  },
  16: {
    id: "design-16",
    prompt:
      "Design a URL shortener for 100M new links/month and a 100:1 read:write ratio. Describe code generation, storage, caching for hot links, and how you'd keep redirects fast if analytics is slow.",
    rubric: [
      "Estimates ~40 writes/s and ~4k+ reads/s, a few TB over years",
      "Code generation without collisions (ID ranges, random + UNIQUE, or hash + collision check), base62",
      "Caching (Redis / in-process / edge) for hot links, plus negative caching",
      "302 vs 301 trade-off",
      "Analytics asynchronous via a queue/stream",
      "Rate limiting and abuse handling, non-guessable codes",
    ],
  },
  17: {
    id: "design-17",
    prompt:
      "Design the matching part of a ride-hailing app: drivers send location every 4 s (millions online), riders request rides, and a driver must never be assigned two rides. Explain location storage, nearby search, and assignment.",
    rubric: [
      "Separates high-volume location updates from ride state",
      "Latest location in an in-memory geo index (geohash/H3/S2), sharded by region",
      "Nearby search via cell + neighbour cells, ranked by ETA",
      "Atomic assignment (conditional update / compare-and-set / lock with TTL)",
      "Ride state machine with idempotent transitions",
      "Streams raw locations asynchronously for history/analytics; degrades gracefully",
    ],
  },
  18: {
    id: "design-18",
    prompt:
      "Design a video streaming service for 15M concurrent viewers. Cover the upload/encoding pipeline, how video reaches viewers, how playback adapts to bad networks, and what happens if recommendations are down.",
    rubric: [
      "Separates control plane (APIs) from data plane (video bytes via CDN/edge)",
      "Estimates egress (tens of Tbps), so edge caching is essential",
      "Chunked, parallel, idempotent encoding into a bitrate ladder",
      "Segmented adaptive bitrate streaming (HLS/DASH), player-driven",
      "Pre-positions popular content on edges",
      "Fallbacks (e.g. trending rows) when personalization fails",
    ],
  },
  19: {
    id: "design-19",
    prompt:
      "You're launching a redesigned checkout to all users of a large shop. Write the rollout plan: how you deploy, who sees it when, what you measure, and how you roll back. Include the DB migration for a new column.",
    rubric: [
      "Feature flag separating deploy from release, with a kill switch",
      "Gradual rollout (internal → 1% → ramp) or canary with pauses",
      "Technical AND business guardrail metrics defined up front",
      "Automatic or one-click rollback criteria",
      "Expand → migrate → contract DB migration",
      "Optional A/B test with significance, and flag cleanup at the end",
    ],
  },
};
