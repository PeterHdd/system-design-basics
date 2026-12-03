# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
One audience, two starting points: developers learning system design from zero (junior devs, bootcamp grads who have never scaled anything) and developers preparing for system design interviews. Both follow the same single path, from one server to designing Uber and Netflix, and finish interview-ready.

## Product Purpose
A free, interactive course that teaches system design by growth: every chapter adds one piece only when a real problem forces it. Success is a reader who can reason from first principles in a design interview, proven by chapter quizzes, a final exam and a certificate.

## Positioning
The course is a single story of one system growing, not a catalog of topics. Each component (load balancer, replication, sharding, cache, queue...) appears at the moment the previous design breaks, and the reader can break it themselves in a simulator before reading why.

## Operating Context
Read on desktop at a desk and on phones in short sessions. Readers move chapter to chapter in order, play with simulators inline, answer quizzes at the end of each chapter, and come back later to continue where they left off.

## Capabilities and Constraints
- 19 chapters in three parts: Foundations (01-14), Interview case studies (15-18), Shipping safely (19). Content lives in `../chapters/*.md` and is the single source of truth.
- 11 interactive simulators, 84 graded quiz questions, a final exam (70% to pass) and a printable certificate.
- Design exercises with optional AI feedback; optional Supabase login that syncs progress. Everything works with zero configuration via localStorage.
- Next.js App Router, deployed on Vercel.

## Evidence on Hand
Real chapter content, simulators, quizzes and exam in the repo. No testimonials, user counts, or press exist; do not invent any.

## Product Principles
1. The path is the product: always show where the reader is in the journey and what comes next.
2. Show the problem before the solution.
3. Let people touch it: simulators beat diagrams, diagrams beat prose.
4. No fluff: plain, direct language; nothing that does not help the reader learn.

## Accessibility & Inclusion
WCAG AA contrast, full keyboard use, respects reduced motion. Long reading sessions must stay comfortable.
