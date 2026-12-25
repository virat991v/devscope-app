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
- Phase 1 Foundations 🟡 real auth + class create/join implemented (email works; OAuth needs apps+secrets, see below).
  invite pages, API stubs with auth-guard structure, analyzer scoring
  + tests, schema v1. Remaining: real auth wiring, Cloudflare
  resources, GitHub repo + CI.
  Checkpoint: Virat + friend can sign up, create/join a class.
- Phase 2 Connections ⏳ · Phase 3 Analyzer+Score ⏳ ·
  Phase 4 Outputs ⏳ · Phase 5 Teacher ⏳ · Phase 6 Pilot ⏳

## Phase 1 auth + classes (implemented)

API (`apps/api`, deployed https://devscope-api.aryanvirat111.workers.dev):
`POST /auth/register|login|logout`, `GET /auth/me`,
`GET /auth/google|github/start|callback`, `POST/GET /classes`,
`POST /join`, `GET /classes/:id/members`, `GET /teacher/students/:id`.
Passwords PBKDF2-SHA256 (100k iterations, salted); session + invite
tokens random, SHA-256 hashed at rest; teacher access fail-closed via
class_teachers + memberships. CORS: localhost + *.pages.dev.
OAuth callback redirects to `WEB_BASE_URL/dashboard#token=...`
(fragment only); dashboard stores token in localStorage.

### What Virat must do to enable Google/GitHub login

Email+password works with no setup. For OAuth buttons:

1. **Google**: console.cloud.google.com → APIs & Services →
   Credentials → Create OAuth client ID (Web application).
   Authorized redirect URI:
   `https://devscope-api.aryanvirat111.workers.dev/auth/google/callback`
   (configure OAuth consent screen first; External, add yourself as
   test user while in Testing mode).
2. **GitHub**: github.com → Settings → Developer settings →
   OAuth Apps → New OAuth App. Homepage URL: web URL.
   Authorization callback URL:
   `https://devscope-api.aryanvirat111.workers.dev/auth/github/callback`
3. Set secrets (paste values only into wrangler prompt, never chat/git):
   ```bash
   cd apps/api
   wrangler secret put GOOGLE_CLIENT_ID
   wrangler secret put GOOGLE_CLIENT_SECRET
   wrangler secret put GITHUB_CLIENT_ID
   wrangler secret put GITHUB_CLIENT_SECRET
   wrangler secret put SESSION_SECRET   # any long random string
   wrangler deploy
   ```
   Until then OAuth endpoints return honest `501 oauth_not_configured`.
4. When web deploys to Pages, set `WEB_BASE_URL` in
   `apps/api/wrangler.toml` to the Pages URL and redeploy api.
   Web env: `NEXT_PUBLIC_API_URL` (defaults to workers.dev URL).

Deploy: `cd apps/api && wrangler deploy` · web: `npm run build:web`
then Pages. Verify auth crypto: `node --test apps/api/test/crypto.test.mjs`

## Page map (app shell, role-specific)

Public: `/` landing · `/login` · `/join/<token>` invite (token preserved
through login). Logged-in pages share an app shell (top nav with role
badge + logout, sidebar that differs by role; wrong role gets a blocked
panel, never the other role's data).

Student: `/dashboard` overview (honest no-score state, connection
summary, next steps, my classes) · `/analyzer` source tabs + rubric
/1000 (missing = unavailable, never zero) · `/report` progress report ·
`/resume` paper preview + download (disabled until evidence) ·
`/connections` GitHub/LeetCode/HackerRank/LinkedIn/certificates
(save/disconnect, pending verification; certificate file upload waits
for R2 — metadata only for now) · `/classes` my classes + join ·
`/classes/<id>` class detail · `/setup` guided setup checklist.

Teacher: `/dashboard` overview (real class/student totals, create
class) · `/classes` my classes + create · `/classes/<id>` members
table (search, student clickable) · `/teacher/students` all students
across own classes only · `/teacher/students/<id>` student profile
(classes, connection status, Analyzer/report/resume empty states).

API additions: `GET/POST/DELETE /connections` (student, own rows only;
`secret_ref` never returned), `GET /teacher/students` (own classes
only, fail-closed), `GET /teacher/students/:id` now also returns
shared classes + connection status. CORS allows DELETE.
