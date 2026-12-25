import type { Role } from "@devscope/shared";

export interface Env {
  DB: D1Database;
  FILES: R2Bucket;
  JOBS: Queue;
  ENVIRONMENT: string;
  // Secrets (wrangler secret put): GOOGLE_CLIENT_SECRET,
  // GITHUB_CLIENT_SECRET, SESSION_SECRET, TURNSTILE_SECRET_KEY,
  // ANALYZER_SHARED_SECRET. Never return these from any route.
}

interface SessionUser { id: string; role: Role }

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const notImplemented = (feature: string) =>
  json({ error: { code: "not_implemented", feature, phase: 1,
    message: `${feature} is a Phase 1 stub; wiring is the next step.` } }, 501);

/**
 * Session middleware skeleton.
 * TODO(phase1): read `devscope_session` cookie, hash it, look up
 * sessions table, check expiry, return user. Until then: always null,
 * so guarded routes correctly reject.
 */
async function getSessionUser(_req: Request, _env: Env): Promise<SessionUser | null> {
  return null;
}

function requireRole(user: SessionUser | null, role: Role): Response | null {
  if (!user) return json({ error: { code: "unauthorized" } }, 401);
  if (user.role !== role) return json({ error: { code: "forbidden", requiredRole: role } }, 403);
  return null;
}

/**
 * Privacy guard for teacher -> student access (see db schema comments).
 * TODO(phase5): implement as a single D1 query joining class_teachers
 * AND memberships; never authorise by student_id alone.
 */
async function teacherCanViewStudent(
  _env: Env, _teacherId: string, _studentId: string,
): Promise<boolean> {
  return false; // fail closed until implemented + tested
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const route = `${req.method} ${url.pathname}`;

    if (route === "GET /health")
      return json({ ok: true, service: "devscope-api", environment: env.ENVIRONMENT });

    // --- Auth stubs (Google + GitHub OAuth, email+password) ---
    if (route === "GET /auth/google/start") return notImplemented("google_oauth_start");
    if (route === "GET /auth/google/callback") return notImplemented("google_oauth_callback");
    if (route === "GET /auth/github/start") return notImplemented("github_oauth_start");
    if (route === "GET /auth/github/callback") return notImplemented("github_oauth_callback");
    if (route === "POST /auth/email/signup") return notImplemented("email_signup");
    if (route === "POST /auth/email/login") return notImplemented("email_login");
    if (route === "POST /auth/logout") return notImplemented("logout");

    // --- Classes (guarded; stubs behind auth) ---
    if (route === "POST /classes") {
      const user = await getSessionUser(req, env);
      return requireRole(user, "teacher") ?? notImplemented("create_class");
    }
    if (route === "POST /classes/join") {
      const user = await getSessionUser(req, env);
      return requireRole(user, "student") ?? notImplemented("join_class_by_invite");
    }
    const studentMatch = url.pathname.match(/^\/teacher\/students\/([^/]+)$/);
    if (req.method === "GET" && studentMatch) {
      const user = await getSessionUser(req, env);
      const denied = requireRole(user, "teacher");
      if (denied) return denied;
      if (!(await teacherCanViewStudent(env, user!.id, studentMatch[1])))
        return json({ error: { code: "forbidden", reason: "not_your_class_member" } }, 403);
      return notImplemented("teacher_student_profile");
    }

    return json({ error: { code: "not_found", route } }, 404);
  },

  // Queue consumer skeleton: sync/analyze jobs (Phase 2-3).
  async queue(batch: MessageBatch): Promise<void> {
    for (const msg of batch.messages) msg.ack(); // TODO: dispatch by job kind
  },
};
