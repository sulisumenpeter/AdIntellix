# AdIntelix | How the lead scoring worker ranks prospects

Sales teams need to explain why a prospect fits their ideal customer profile. This case study follows one background job through the advertising workspace, from a queued lead ID to a weighted score and a breakdown of the rules that contributed to it.

## Architecture

```mermaid
flowchart TD
    A[Redis and BullMQ] --> B[Lead scoring worker]
    B --> C{Valid payload?}
    C -->|No| D[Fail job]
    C -->|Yes| E[Load profile and lead by organisation]
    F[Supabase rules] --> G[Evaluate weighted matches]
    E --> G
    G --> H[Insert into lead_scores]
```

## Implementation decisions

**Run processing separately from the web server.** The [queue client](src/lib/queue/client.ts) connects to Redis. A separate [worker process](src/workers/index.ts) consumes import, scoring and reporting jobs. This lets processing continue independently of a browser session and introduces a second process to monitor.

**Check ownership before scoring.** The [scoring handler](src/workers/icp-lead-scoring.worker.ts) validates the payload with Zod and filters both profile and lead lookups by organisation. These checks matter because the worker uses a privileged Supabase client.

**Explain the number.** The handler records contributions by rule ID and rounds the earned share of possible points to a percentage. A lead earning 7 of 10 possible points scores 70. With zero possible points the handler returns zero, so an empty ruleset needs separate attention.

## Run locally

Use Node.js 22 and npm from the repository root. For scoring, provision test Redis and Supabase instances with the profile, lead, rule and score tables. Review [environment configuration](src/lib/env.ts) and export `REDIS_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` in the worker shell. Keep the service key server-side.

```sh
npm install
npm run dev
```

Open [the web app](http://localhost:3000). Run `npm run worker` in a second terminal. For a controlled check, queue a scoring job with a test lead and profile from the same organisation. Compare the inserted `lead_scores` row with the expected weights, then repeat with an unrelated organisation and verify the lookup fails.

Run `npm run build` to check the production build.
