# System Design Basics: website

An interactive version of the chapters: simulators, graded quizzes, a final exam, a certificate, AI-reviewed design exercises and optional login.

```bash
cd web
npm install
npm run dev        # http://localhost:3000 (syncs ../chapters first)
npm run build      # production build
```

Everything works with **zero configuration**: progress is saved in the browser's localStorage. Two optional extras are switched on by environment variables (see `.env.example`).

## How it fits together

| Piece | Where |
|---|---|
| Chapter content | `../chapters/*.md` → copied to `content/` by `scripts/sync-content.mjs` on dev/build |
| Simulators | `src/components/sims/*` (placed by `<!-- sim:name -->` markers in the markdown) |
| Quiz questions + final exam | `src/lib/quizzes.ts` |
| Design exercises (case studies) | `src/lib/designExercises.ts` + `src/app/api/grade/route.ts` |
| Progress (local + cloud sync) | `src/lib/progress.tsx` |
| DB schema | `supabase/schema.sql` |

To add a simulator: build the component, register it in `src/components/sims/index.tsx`, then put `<!-- sim:your-name -->` in a chapter.

## Optional: login + synced progress (Supabase)

1. Create a project at [supabase.com](https://supabase.com) (the free tier is fine).
2. SQL editor → run `supabase/schema.sql` (tables + row-level security).
3. Authentication → Providers: enable **GitHub** (create a GitHub OAuth app whose callback URL is the one Supabase shows) and/or keep **Email** for magic links.
4. Authentication → URL configuration: set the Site URL to your domain and add `https://your-domain/progress` (plus `http://localhost:3000/progress`) to the redirect URLs.
5. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

On sign-in, local answers merge with the account (first answer wins), and later answers are upserted with `(user_id, question_id)` as the primary key, so retries are idempotent.

## Optional: AI feedback on design exercises

Set `ANTHROPIC_API_KEY` (and optionally `ANTHROPIC_MODEL`). Without it, the exercises show a self-check rubric instead.
`/api/grade` has a 30 s timeout, a per-user token-bucket rate limit (3 burst, 5/hour) and, when Supabase is configured, requires sign-in, so nobody can run up your bill anonymously. The limiter is in-memory (per instance), so move it to Redis/Upstash if you scale out.

## Deploy (Vercel)

1. Import the GitHub repo in Vercel and set **Root Directory = `web`**. Keep "Include files outside the root directory" enabled, because the build reads `../chapters`.
2. Add the env vars above (all optional).
3. Deploy, then add your domain (e.g. `learn.petercoding.com`) and update the Supabase URLs.

It also runs on any Node host (`npm run build && npm start`), e.g. your own VPS behind a reverse proxy.
