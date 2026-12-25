# DEVSCOPE

Startup-grade developer analytics for colleges: students connect
GitHub, LeetCode, HackerRank, LinkedIn and certificates; an Analyzer
produces evidence-backed insights, a DEVSCOPE score, a progress
report and an auto-updated AI resume. Teachers see only their own
class members.

Plan: `../PLAN.md` · Design: `../DESIGN.md` · Brief: `../PROJECT-BRIEF.md`
UI finalised 2026-12-25 (dark, ink #0A0A0A / electric blue #0017FF /
cream #F2EDE3, `//` mono eyebrows).

## Architecture

```
apps/web            Next.js + TypeScript + Tailwind (Cloudflare Pages)
apps/api            TypeScript Cloudflare Worker (API, auth, sync jobs)
services/analyzer   Python FastAPI service (scoring, AI) — HTTP boundary
packages/shared     Shared TypeScript types + rubric weights
db/migrations       D1/SQLite schema
Cloudflare: Pages + Workers + D1 + R2 (files) + Queues/Cron + Turnstile
```

Principles: evidence-backed claims; missing data labelled, never
zero; last-good data on sync failure; teacher access only via
class_teachers + memberships; provider secrets server-only; never
collect student passwords or log in as the student.

## Run locally

```bash
npm install                 # root: installs web + api + shared workspaces
npm run dev:web             # http://localhost:3000  (landing, /login, /join/<token>)
cd apps/api && npx wrangler dev   # http://localhost:8787  (GET /health)
cd services/analyzer
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --reload --port 8000   # GET /health, POST /analyze
```

Verify:

```bash
npm run typecheck           # shared + api + web
npm run build:web
cd services/analyzer && python3 -m unittest discover -s tests -v
sqlite3 /tmp/devscope.db < db/migrations/0001_init.sql
```

## Environment variables (names only — never commit secrets)

- web (`.env.local`): `NEXT_PUBLIC_API_BASE_URL`,
  `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
- api (`.dev.vars` locally, `wrangler secret put` in prod):
  `GOOGLE_CLIENT_ID/SECRET`, `GITHUB_CLIENT_ID/SECRET`,
  `SESSION_SECRET`, `TURNSTILE_SECRET_KEY`,
  `ANALYZER_BASE_URL`, `ANALYZER_SHARED_SECRET`
- analyzer (`.env`): `ANALYZER_SHARED_SECRET`, `AI_PROVIDER`, `AI_API_KEY`

## Cloudflare setup (later — not done in Phase 1 scaffold)

1. `wrangler d1 create devscope` → put real `database_id` in
   `apps/api/wrangler.toml`; apply `db/migrations/0001_init.sql`.
2. `wrangler r2 bucket create devscope-files`
3. `wrangler queues create devscope-jobs`
4. Create Turnstile widget → site key (web) + secret (api).
5. Create Google + GitHub OAuth apps → client IDs/secrets.
6. Deploy web to Pages, api via `wrangler deploy`; domain later.

## Phase checkpoint status

- Phase 0 Decisions ✅ (PLAN.md approved by Virat)
- Phase 1 Foundations 🟡 scaffold done (this repo): landing/login/
  invite pages, API stubs with auth-guard structure, analyzer scoring
  + tests, schema v1. Remaining: real auth wiring, Cloudflare
  resources, GitHub repo + CI.
  Checkpoint: Virat + friend can sign up, create/join a class.
- Phase 2 Connections ⏳ · Phase 3 Analyzer+Score ⏳ ·
  Phase 4 Outputs ⏳ · Phase 5 Teacher ⏳ · Phase 6 Pilot ⏳
