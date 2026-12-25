# DEVSCOPE — Project Brief

Source: Virat's six Eraser flowchart/architecture diagrams, shared 2026-12-25.
Status: Understanding phase. Design-first, then build. Architecture marked "Proposed" in diagrams.

## What it is
A platform for colleges where students connect their developer profiles
(GitHub + LinkedIn + at least one coding platform: LeetCode and/or HackerRank)
and upload certificates. A dedicated Analyzer module processes each source into
evidence-backed insights, a DEVSCOPE score, a student progress report, and an
auto-updated downloadable AI resume. Teachers create classes, share invite
links, and view only their own class members' results.

## Roles and access
- Public: overview page, login/sign up.
- Teacher: creates class, shares invitation link, sees assigned classes,
  member list (search/filter), student profile, and that student's
  Overview / Analyzer / Progress report / Resume.
- Student: joins via invite (token preserved through login), guided setup,
  own overview, Analyzer, progress report, resume preview/download,
  manage connections and certificates.
- Hard boundaries: student isolation, teacher sees assigned class members
  only, backend rechecks identity and class permissions on every request,
  provider secrets never reach the frontend.

## Student setup (required)
1. Connect GitHub and LinkedIn.
2. Connect LeetCode or HackerRank (or both).
3. Upload certificates if available.
4. Initial sync; connection status shows missing requirements.

## Analyzer (dedicated module/page)
Per-source analysis, combined into source-backed results:
- GitHub: repo purpose, languages, code-quality evidence, actual contribution.
- LeetCode: solved problems, streaks, topics, language data.
- HackerRank: tasks, languages, imported scores, progress.
- LinkedIn: profile and relevant posts (access to verify).
- Certificates: extract details, classify, assess relevance
  (extraction is not authenticity proof).
Outputs: strengths, trends, language progress, evidence details with
source and date; unavailable data is labeled, never treated as zero.
Platform scores shown separately from DEVSCOPE scores.

## Two independent outputs
1. Student progress report: platform breakdown, history, strengths, gaps,
   solved history and trends.
2. AI resume: generated only from supported evidence (factual project, skill
   and certificate descriptions; no invented facts), downloadable PDF,
   updated immediately after successful processing.

## Core principles (from diagrams)
- Evidence-backed: every claim traces to source evidence with provenance.
- Missing is not zero: unavailable data is labeled, not scored as 0.
- Last-good data: failed fetch/analysis keeps previous results, shows sync
  status, retries with backoff, reconnects when authorization expires.
- Safe cleanup: delete obsolete/unreferenced content only after successful
  replacement; keep solved history, useful trends, referenced evidence.
- Automatic updates: events where supported, scheduled incremental sync
  otherwise; idempotent jobs, stale-job protection, deduplication.

## Proposed architecture
- Web frontend: session token only, role-aware routing, query cache refreshed
  on job completion, loading/empty/processing/stale/error/reconnect states,
  responsive design system, accessible controls, restrained motion.
- API/server functions: validate request + session, authorization
  (own student or assigned class member), read/certificate/class/connection
  services.
- External connectors (feasibility to verify): GitHub, LinkedIn, HackerRank,
  LeetCode; OAuth callback where supported, permitted data only.
- Background processing: durable jobs per student/source, sync worker with
  rate limits/backoff/incremental cursors, Analyzer orchestrator
  (repository, coding, profile/certificate analysis), DEVSCOPE scoring with
  versioned rubric (TBD), report + resume generation, validation/
  normalization/deduplication, publish only valid revisions.
- Data services (proposed Supabase foundation): PostgreSQL with row access
  policies, private object storage for certificates and resume PDFs,
  server-only encrypted credentials/secret references.
- AI provider: TBD; minimum necessary evidence, no invented facts.

## Data model highlights
Users/profiles with authorized role; classes; memberships (unique class +
student); invitations (token hash, active status); class teacher assignments;
connected accounts; evidence with provenance; secret references (server only);
sync state (cursor, last success, error, source version); jobs; repository
evidence; solved records/snapshots; certificates; platform metrics in
original units; scoring rubric versions; DEVSCOPE scores with supporting
evidence; analysis runs; progress reports; resume revisions; output evidence
references; retention/cleanup policy.

## Implementation order (from diagram D)
1. Validate integration access and fields for all four platforms.
   Gate: if required onboarding data access is not feasible, resolve
   unsupported access with client before promising automation.
2. Define data contracts, permissions and DEVSCOPE scoring rubric.
3. Build public overview, authentication, teacher classes, invite join.
   Verify student isolation and teacher class boundaries.
4. Build connection setup, private uploads, sync jobs.
   Verify missing platforms, retries, reconnect, preserved last-good data.
5. Build platform Analyzer and source-evidence views.
   Verify derived insights against source evidence; missing is not zero.
6. Build progress reports and immediate auto-resume generation.
   Verify factual claims, contribution attribution, PDF, access rules.
7. Add ongoing incremental updates and safe obsolete-data cleanup.
   Verify idempotency, stale-job protection, retained solved history.
8. Complete responsive UI, loading states, smooth interactions.
Then: college pilot validating teacher and student journeys; release after
client acceptance and operational checks.

## Integration access decision (discussed 2026-12-25)
Virat proposed logging into students' LinkedIn/LeetCode/HackerRank accounts
for analytics. Muse's recommendation: never collect or store student
passwords or session cookies, and never log in as the student server-side
(account restriction/ban risk, 2FA/CAPTCHA fragility, credential liability,
college trust). Instead:
- GitHub: official OAuth.
- LeetCode/HackerRank: public username only, public profile stats, cached
  and rate-limited; verify ownership with a code placed in the public
  profile/bio or a matching GitHub link.
- LinkedIn: Sign In with LinkedIn (OpenID Connect) for identity only
  (name/headline/photo/email); richer profile data via student-uploaded
  LinkedIn profile PDF/data export or student-confirmed fields. No scraping
  of logged-in sessions.
- Certificates: student upload (already in design).
Every source: explicit consent, disconnect + delete, source/date labeling,
last-good retention on failure.

## Design references (shared by Virat, 2026-12-25)
- mtxfinance.com — premium fintech, editorial flow storytelling
  (first payment to final settlement), calm confidence.
- fjouvenot.com — luxury watch, slow scroll, one object as hero,
  "time doesn't pass, it transforms", specs as poetry.
- cardendenboy.com — typographic digital book, huge type, whitespace,
  numbered exhibits, document as experience.
- cemiar.webflow.io — enterprise B2B automation, module-per-workflow,
  trust badges, results/metrics sections.
- flyloiter.com — playful immersive concept site, strong single idea,
  live-feeling status microcopy.
Common thread: one strong concept, typography-led, scroll storytelling,
restraint, premium whitespace. Proposed synthesis: editorial landing
(MTX/Jouvenot), precision-instrument app, typographic reports/resume
(Cardenden), trust/modules for colleges (Cemiar), sparing playful
microcopy (Loiter) for students only.

## Open questions
- DEVSCOPE scoring rubric: definition TBD (weights, per-platform rules).
- Integration feasibility: LinkedIn, LeetCode, HackerRank data access
  (official APIs vs permitted alternatives); GitHub OAuth is the easy one.
- AI provider choice and cost.
- Who is the "client" for acceptance/pilot: Virat's college, a teacher, or
  a paying client?
- Design direction for UI (next step, design-first): style, colours, type,
  references; dark vs light; how much motion.
- Backend foundation: diagrams propose Supabase; Virat also wants a full
  move to Cloudflare for an existing project — decide DEVSCOPE's home.
