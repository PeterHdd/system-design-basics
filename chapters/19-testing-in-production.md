# 19 · Testing in production (shipping safely)

## The problem

You built a new checkout flow. It passed unit tests (small pieces of code checked alone), integration tests (pieces checked together) and **staging** (a copy of production used for final checks). You ship it to everyone and… conversions (the share of visitors who buy) drop 8%, a payment edge case fails for one bank, and the new query melts the DB under real traffic.

**Staging is never production.** It lacks real traffic volume, real data shapes, real devices and real third-party behaviour. So mature teams *also* test in production, **safely**: limit who sees a change, watch it closely, and be able to undo it in seconds.

> Testing in production doesn't replace tests before production. It's the last layer: **limit the blast radius (how many users a bad change can reach), observe, roll back (return to the previous version) fast.**

## The toolbox

### 1 · Feature flags: separate deploy from release

A **deploy** puts new code on the servers. A **release** turns it on for users. A **feature flag** is an if-statement you can flip from a dashboard:

```mermaid
flowchart LR
    D["Deploy code<br/>(flag OFF)"] --> I["Turn on for<br/>internal staff"] --> B["Beta users<br/>/ 1%"] --> P["10% → 50% → 100%"] --> C["Remove flag<br/>(clean up!)"]
    P -.->|"metrics bad"| K["Kill switch:<br/>flag OFF in seconds"]
```

```js
if (flags.isEnabled("new_checkout", { userId, country, plan })) {
  return newCheckout();
}
return oldCheckout();
```

- New code ships **dark** (deployed but off). Turning it on is a config change, not a deploy.
- Target by user, %, country, plan or employee status.
- **Kill switch:** turn it off instantly without a rollback deploy.
- Clean up old flags. Hundreds of stale flags become their own bug source.
- Tools: LaunchDarkly, Unleash, Flagsmith, GrowthBook, PostHog, or a simple config table.

### 2 · Canary releases: a new *version* to a small slice of traffic

```mermaid
flowchart LR
    LB{{Load balancer}} -->|95%| S["v1 (stable)"]
    LB -->|5%| C["v2 (canary)"]
    C --> M{"Compare metrics<br/>v2 vs v1"}
    M -->|healthy| UP[Increase to 25% → 50% → 100%]
    M -->|"errors / latency worse"| RB[Automatic rollback]
```

The name comes from the canaries miners took underground: a small group goes first and warns everyone else. Feature flags gate a *feature*; canaries gate a whole *build*. Compare the canary against the baseline (the current version) on error rate, latency, CPU and business metrics, and **roll back automatically** if it's worse (Argo Rollouts, Flagger, Spinnaker, cloud deploy tools).

<!-- sim:canary -->

### 3 · Blue-green deployments

```mermaid
flowchart LR
    U[Users] --> R{Router}
    R -->|"100% (live)"| B[Blue: v1]
    R -.->|"0% → switch"| G[Green: v2]
```

Run two full environments, switch traffic all at once, and switch back instantly if needed. Simple rollback, but it costs double capacity during the switch and is all-or-nothing (unlike a canary). **Database migrations** (changes to the database structure, like adding a column) must work with both versions (expand → migrate → contract).

### 4 · Dark launches & shadow traffic

```mermaid
flowchart LR
    U[Users] --> V1[v1 serves the response]
    V1 -->|"copy of request (async)"| V2[v2 shadow]
    V2 --> CMP["Compare outputs & latency<br/>response discarded"]
```

- **Shadow traffic:** mirror real requests to the new system and compare results. Users never see it. Great for rewrites, new search engines or new ML models.
- **Dark launch:** run the new backend path for real traffic without showing the UI, to test the load. (Facebook famously dark-launched chat to load-test it before release.)
- ⚠️ Shadows must **not** cause side effects (no emails, no charges). Stub or flag the writes.

### 5 · A/B tests: is it *better*, not just working?

Split users randomly: control (A) vs variant (B). Measure the **business metric** (conversion, retention) and check statistical significance (enough data that the difference isn't luck) before deciding. Define the success metric *and* **guardrail metrics** (errors, latency, revenue) **before** starting, and don't stop early when the numbers look good (peeking).

### 6 · Observability & automatic rollback

None of this works without chapter 13: per-version and per-flag metrics, error tracking, SLO burn alerts, and **one-click (or automatic) rollback**.

### 7 · Chaos engineering

Deliberately inject failures (kill instances, add latency, cut a dependency) in production during working hours, to prove timeouts, retries, failover and fallbacks actually work.

## Rollout playbook for a public feature

1. Ship behind a flag (off) with tests passing. Make DB changes backward-compatible.
2. Enable for internal users ("dogfooding").
3. 1% canary or flag rollout. Watch errors, latency and key business metrics for a set time.
4. Ramp: 5% → 25% → 50% → 100%, pausing at each step. Auto-rollback on SLO breach.
5. Optional A/B test if the question is "is it better?"
6. 100% → remove the flag and the old code path.

## When X vs when Y

<details>
<summary><b>Q1. Feature flag or canary deployment?</b></summary>

A feature flag when you want to control *who* sees a specific feature, independently of deploys (gradual rollout by user, instant kill switch, A/B tests). A canary when you're changing the whole build or infrastructure (new runtime, dependency upgrade, refactor) and want to compare versions on a slice of traffic. Many teams use both.
</details>

<details>
<summary><b>Q2. Blue-green or canary?</b></summary>

Blue-green for a fast, simple all-at-once switch with an instant rollback when you can afford double capacity briefly. A canary when you want to limit the blast radius and compare metrics gradually. That's safer for risky changes at scale.
</details>

<details>
<summary><b>Q3. You're replacing the search backend. How do you test it with production traffic before any user sees it?</b></summary>

Shadow traffic: mirror real queries to the new backend asynchronously, compare its results and latency with the old one, and fix discrepancies. Then roll it out with a flag or canary, starting with internal users.
</details>

<details>
<summary><b>Q4. Your new feature needs a new DB column, and the old version is still running during the rollout. How do you migrate?</b></summary>

Expand → migrate → contract. Add the nullable column (one that's allowed to be empty) first (both versions work). Deploy code that writes to both and reads the new one behind a flag. Backfill (fill in the new column for existing rows). Once 100% is on the new code, remove the old column in a later release. Never make a breaking schema change (a change to the database structure that old code can't handle) in the same step as the code that needs it.
</details>

<details>
<summary><b>Q5. The canary shows the same error rate but conversions are down 3%. Roll back?</b></summary>

Probably pause and investigate, or roll back. Technical health isn't the only signal. Business metrics are guardrails too. Confirm it's significant (enough traffic, not noise) before concluding, but don't keep ramping up while revenue falls.
</details>
