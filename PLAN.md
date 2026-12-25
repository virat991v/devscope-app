# DEVSCOPE — Final Plan v1

Decided with Virat 2026-12-25. UI finalised first (dark tone,
tps.world palette + anysite.io system, 13-page prototype
`devscope-design-prototype`, DESIGN.md). No blind building: every
phase has a goal, deliverables, and a checkpoint before the next.

## Decisions (locked)
1. Goal: STARTUP — sell to colleges later. Multi-tenant, privacy and
   security serious from day 1, lean/free until pilot validates.
2. Timeline: no deadline — build it right, ship in phases.
3. Cloud: EVERYTHING on Cloudflare. Domain later (*.pages.dev first).
   - Pages = frontend, Workers = API, D1 = database (SQLite),
     R2 = certificates/resume files, Queues + Cron = sync jobs,
     Turnstile = bot protection, WAF/Access as needed.
   - D1 limits respected in schema design (500MB free / 10GB paid).
4. Frontend: Next.js + TypeScript + Tailwind + shadcn/ui, GSAP motion.
5. Backend: TypeScript Workers (API/auth/sync). Python Analyzer/AI
   service behind a clean queue/HTTP boundary (Cloudflare Python
   Workers are limited; host on Cloudflare Containers or small host).
6. AI: Gemini API (free tier first) behind an
   adapter; swap provider later. AI writes only from evidence.
7. Scoring: balanced rubric /1000 — GitHub 300, DSA 250,
   consistency 150, certificates 150, LinkedIn/profile 100, growth 50.
   Missing source excluded + renormalised + labelled, never zero.
   Platform scores shown separately from DEVSCOPE score.
8. Team: solo — Virat + Muse. Simple, documented architecture.
9. Pilot: Virat + friend test with real profiles first, college later.
10. Auth: BOTH — Google + GitHub OAuth AND email+password
    (hashed, Turnstile-protected). Roles: student / teacher.
11. Integrations (locked earlier): GitHub OAuth; LinkedIn sign-in +
    profile PDF upload; LeetCode/HackerRank public username +
    bio-code ownership check; certificates upload. NEVER collect
    student passwords or log in as the student.

## Phases

### Phase 0 — Decisions ✅ (this document)
Checkpoint: Virat approves plan v1.

### Phase 1 — Foundations
- GitHub repo (monorepo: web / api / analyzer), CI checks.
- Cloudflare: Pages + Workers + D1 + R2 + Turnstile wired.
- Database schema v1: users, roles, classes, memberships,
  invitations, connected accounts, evidence, sync state, jobs.
- Auth: Google, GitHub, email+password; sessions; role routing.
- Design system in code from DESIGN.md (tokens, components).
- Pages: landing, login/signup, invite join (from final UI).
Checkpoint: Virat + friend can sign up, create/join a class.

### Phase 2 — Connections
- GitHub OAuth connect + repo/language/activity fetch.
- LeetCode/HackerRank username + bio-code verification + public
  stats fetch (cache, rate-limit, last-good retention).
- LinkedIn sign-in + profile PDF upload/parse.
- Certificate upload to R2 (private, signed downloads).
- Guided setup + manage connections pages, all states.
Checkpoint: both testers connect all sources; missing/private data
labelled correctly, never zero.

### Phase 3 — Analyzer + Score
- Python Analyzer service: evidence normalisation, per-source
  analysis, balanced rubric v1 scoring with evidence references.
- Sync jobs (Queues/Cron): incremental, idempotent, retries,
  stale-job protection, reconnect flow.
- Analyzer page + student overview with real data.
Checkpoint: score explained by evidence; re-sync updates cleanly;
failed sync keeps last-good data.

### Phase 4 — Outputs
- Progress report (trends, solved history) from stored snapshots.
- AI resume: evidence-only generation, PDF to R2, download,
  auto-regenerate after successful sync.
- Safe cleanup: obsolete/duplicate/temp only after replacement.
Checkpoint: resume contains zero invented facts (manual audit).

### Phase 5 — Teacher
- Classes CRUD, invite links (token hashed, revocable).
- Member list search/filter, student profile (class members only).
- Privacy isolation tests: teacher A cannot see class B, student
  cannot see another student. Backend rechecks every request.
Checkpoint: isolation test suite passes.

### Phase 6 — Pilot + Launch prep
- Friend pilot feedback loop, fix top issues.
- Performance, accessibility, security review (secrets server-only,
  rate limits, audit logs).
- Domain purchase + Cloudflare DNS, production deploy.
- College pilot pitch using real demo data.
Checkpoint: ready to demo to a college.

## Risks / watchlist
- LeetCode/HackerRank public endpoints can change → adapters +
  last-good data + labelled unavailability.
- LinkedIn data limits → sign-in + PDF only, no scraping.
- D1 size limits → lean evidence storage, snapshots summarised.
- AI free-tier limits → adapter + caching + rules fallback.
- Solo maintenance → boring tech, docs, tests on privacy/scoring.
