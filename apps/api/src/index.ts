import type { Role } from "@devscope/shared";
import { hashPassword, verifyPassword, randomToken, sha256Hex, signState, verifyState } from "./crypto";
import { SYNC_SOURCES, SourceError, fetchSource, fetchGitHub, computeScore, parseProfileUsername, namesClearlyDiffer, type SourceSnapshot, type SyncSource } from "./sources";

export interface Env {
  DB: D1Database;
  FILES?: R2Bucket; // binding commented out until R2 enabled
  JOBS: Queue;
  ENVIRONMENT: string;
  // OAuth (wrangler secret put; client IDs may also be vars):
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  LINKEDIN_CLIENT_ID?: string;
  LINKEDIN_CLIENT_SECRET?: string;
  SESSION_SECRET?: string; // signs OAuth state; falls back to client secret
  OAUTH_REDIRECT_BASE?: string; // e.g. https://devscope-api.aryanvirat111.workers.dev
  WEB_BASE_URL?: string; // e.g. http://localhost:3000 or https://<app>.pages.dev
  TURNSTILE_SECRET_KEY?: string;
  ANALYZER_SHARED_SECRET?: string;
  GITHUB_TOKEN?: string; // optional app-owned token: raises public API rate limit
}

interface UserRow { id: string; email: string; display_name: string; role: Role; password_hash: string | null; created_at: string }
const publicUser = (u: UserRow) => ({ id: u.id, email: u.email, displayName: u.display_name, role: u.role, createdAt: u.created_at });

// ---------- CORS + responses ----------
function corsOrigin(req: Request): string | null {
  const origin = req.headers.get("origin");
  if (!origin) return null;
  try {
    const { hostname, protocol } = new URL(origin);
    if (hostname === "localhost" || hostname === "127.0.0.1") return origin;
    if (protocol === "https:" && hostname.endsWith(".pages.dev")) return origin;
  } catch { /* ignore */ }
  return null;
}
function withCors(req: Request, res: Response): Response {
  const origin = corsOrigin(req);
  if (!origin) return res;
  const h = new Headers(res.headers);
  h.set("access-control-allow-origin", origin);
  h.set("access-control-allow-methods", "GET,POST,DELETE,OPTIONS");
  h.set("access-control-allow-headers", "content-type,authorization");
  h.set("vary", "origin");
  return new Response(res.body, { status: res.status, headers: h });
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const err = (code: string, status: number, extra: Record<string, unknown> = {}) =>
  json({ error: { code, ...extra } }, status);

// ---------- helpers ----------
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try { const b = await req.json(); return typeof b === "object" && b ? (b as Record<string, unknown>) : null; }
  catch { return null; }
}
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

async function createSession(env: Env, userId: string): Promise<string> {
  const token = randomToken(32);
  const expires = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
  await env.DB.prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?1, ?2, ?3)")
    .bind(await sha256Hex(token), userId, expires).run();
  return token;
}

async function getSessionUser(req: Request, env: Env): Promise<UserRow | null> {
  const auth = req.headers.get("authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return null;
  const tokenHash = await sha256Hex(auth.slice(7).trim());
  const row = await env.DB.prepare(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id = ?1 AND s.expires_at > datetime('now')`,
  ).bind(tokenHash).first<UserRow>();
  return row ?? null;
}
function requireRole(user: UserRow | null, role: Role): Response | null {
  if (!user) return err("unauthorized", 401);
  if (user.role !== role) return err("forbidden", 403, { requiredRole: role });
  return null;
}

/** Privacy guard: teacher may view a student ONLY via shared class. Fail closed. */
async function teacherCanViewStudent(env: Env, teacherId: string, studentId: string): Promise<boolean> {
  const row = await env.DB.prepare(
    `SELECT 1 AS ok FROM class_teachers ct
     JOIN memberships m ON m.class_id = ct.class_id
     WHERE ct.teacher_id = ?1 AND m.student_id = ?2 LIMIT 1`,
  ).bind(teacherId, studentId).first();
  return !!row;
}

// ---------- email auth ----------
async function register(req: Request, env: Env): Promise<Response> {
  const b = await readJson(req);
  if (!b) return err("invalid_json", 400);
  const email = str(b.email).toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";
  const name = str(b.name) || str(b.displayName);
  const role = b.role;
  if (!EMAIL_RE.test(email)) return err("invalid_email", 400);
  if (password.length < 8) return err("weak_password", 400, { message: "Password must be at least 8 characters." });
  if (!name) return err("name_required", 400);
  if (role !== "student" && role !== "teacher") return err("invalid_role", 400);

  const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ?1").bind(email).first();
  if (existing) return err("email_taken", 409, { message: "An account with this email already exists. Log in instead." });

  const id = crypto.randomUUID();
  const passwordHash = await hashPassword(password);
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO users (id, email, display_name, role, password_hash) VALUES (?1,?2,?3,?4,?5)")
        .bind(id, email, name, role, passwordHash),
      env.DB.prepare("INSERT INTO auth_accounts (id, user_id, provider, provider_account_id) VALUES (?1,?2,'email',?3)")
        .bind(crypto.randomUUID(), id, email),
    ]);
  } catch (e) {
    if (String(e).includes("UNIQUE")) return err("email_taken", 409);
    throw e;
  }
  const user = await env.DB.prepare("SELECT * FROM users WHERE id = ?1").bind(id).first<UserRow>();
  return json({ token: await createSession(env, id), user: publicUser(user!) }, 201);
}

async function login(req: Request, env: Env): Promise<Response> {
  const b = await readJson(req);
  if (!b) return err("invalid_json", 400);
  const email = str(b.email).toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";
  const user = await env.DB.prepare("SELECT * FROM users WHERE email = ?1").bind(email).first<UserRow>();
  // Same error for unknown email / OAuth-only / wrong password (no enumeration).
  if (!user || !(await verifyPassword(password, user.password_hash)))
    return err("invalid_credentials", 401, { message: "Email or password is incorrect." });
  return json({ token: await createSession(env, user.id), user: publicUser(user) });
}

// ---------- OAuth (Google + GitHub) ----------
// Choice: on callback we redirect to `${WEB_BASE_URL}/dashboard#token=...`
// (fragment, never sent to servers/logs); dashboard stores it in
// localStorage and clears the fragment. Without WEB_BASE_URL, JSON is returned.
type Provider = "google" | "github";
interface OAuthState { provider: Provider; role: Role; invite?: string; exp: number; nonce: string }

function oauthConfig(env: Env, provider: Provider) {
  const id = provider === "google" ? env.GOOGLE_CLIENT_ID : env.GITHUB_CLIENT_ID;
  const secret = provider === "google" ? env.GOOGLE_CLIENT_SECRET : env.GITHUB_CLIENT_SECRET;
  return id && secret ? { id, secret } : null;
}
const oauthNotConfigured = (provider: Provider) => err("oauth_not_configured", 501, {
  message: `${provider} OAuth is not configured yet. Create the OAuth app and set ${provider.toUpperCase()}_CLIENT_ID / ${provider.toUpperCase()}_CLIENT_SECRET via wrangler secret put (see README).`,
});

async function oauthStart(req: Request, env: Env, provider: Provider): Promise<Response> {
  const cfg = oauthConfig(env, provider);
  if (!cfg) return oauthNotConfigured(provider);
  const url = new URL(req.url);
  const role: Role = url.searchParams.get("role") === "teacher" ? "teacher" : "student";
  const invite = url.searchParams.get("invite") ?? undefined;
  const state = await signState(
    { provider, role, invite, exp: Date.now() + 10 * 60 * 1000, nonce: randomToken(16) } satisfies OAuthState,
    env.SESSION_SECRET ?? cfg.secret,
  );
  const base = (env.OAUTH_REDIRECT_BASE ?? url.origin).replace(/\/$/, "");
  const redirectUri = `${base}/auth/${provider}/callback`;
  const authUrl = provider === "google"
    ? `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
        client_id: cfg.id, redirect_uri: redirectUri, response_type: "code",
        scope: "openid email profile", state, prompt: "select_account" })}`
    : `https://github.com/login/oauth/authorize?${new URLSearchParams({
        client_id: cfg.id, redirect_uri: redirectUri, scope: "read:user user:email", state })}`;
  return Response.redirect(authUrl, 302);
}

async function oauthProfile(provider: Provider, cfg: { id: string; secret: string }, code: string, redirectUri: string) {
  if (provider === "google") {
    const tok = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: cfg.id, client_secret: cfg.secret, redirect_uri: redirectUri, grant_type: "authorization_code" }),
    });
    if (!tok.ok) return null;
    const { access_token } = await tok.json() as { access_token?: string };
    if (!access_token) return null;
    const info = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { authorization: `Bearer ${access_token}` } });
    if (!info.ok) return null;
    const p = await info.json() as { sub: string; email?: string; name?: string; email_verified?: boolean };
    return p.email && p.email_verified !== false
      ? { providerAccountId: p.sub, email: p.email.toLowerCase(), name: p.name || p.email.split("@")[0] } : null;
  }
  const tok = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST", headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ code, client_id: cfg.id, client_secret: cfg.secret, redirect_uri: redirectUri }),
  });
  if (!tok.ok) return null;
  const { access_token } = await tok.json() as { access_token?: string };
  if (!access_token) return null;
  const headers = { authorization: `Bearer ${access_token}`, accept: "application/vnd.github+json", "user-agent": "devscope-api" };
  const info = await fetch("https://api.github.com/user", { headers });
  if (!info.ok) return null;
  const p = await info.json() as { id: number; login: string; name?: string; email?: string };
  let email = p.email;
  if (!email) {
    const emails = await fetch("https://api.github.com/user/emails", { headers });
    if (emails.ok) {
      const list = await emails.json() as { email: string; primary: boolean; verified: boolean }[];
      email = (list.find((e) => e.primary && e.verified) ?? list.find((e) => e.verified))?.email;
    }
  }
  return email ? { providerAccountId: String(p.id), email: email.toLowerCase(), name: p.name || p.login } : null;
}

async function oauthCallback(req: Request, env: Env, provider: Provider): Promise<Response> {
  const cfg = oauthConfig(env, provider);
  if (!cfg) return oauthNotConfigured(provider);
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const stateRaw = url.searchParams.get("state") ?? "";
  const state = await verifyState<OAuthState>(stateRaw, env.SESSION_SECRET ?? cfg.secret);
  if (!code || !state || state.provider !== provider || state.exp < Date.now())
    return err("oauth_state_invalid", 400, { message: "OAuth state check failed; please try logging in again." });

  const base = (env.OAUTH_REDIRECT_BASE ?? url.origin).replace(/\/$/, "");
  const profile = await oauthProfile(provider, cfg, code, `${base}/auth/${provider}/callback`);
  if (!profile) return err("oauth_profile_failed", 502, { message: `Could not read your ${provider} profile/email.` });

  // Upsert: known auth_account -> that user; else known email -> link; else create.
  let user = await env.DB.prepare(
    `SELECT u.* FROM auth_accounts a JOIN users u ON u.id = a.user_id
     WHERE a.provider = ?1 AND a.provider_account_id = ?2`,
  ).bind(provider, profile.providerAccountId).first<UserRow>();
  if (!user) {
    user = await env.DB.prepare("SELECT * FROM users WHERE email = ?1").bind(profile.email).first<UserRow>() ?? null;
    if (user) {
      await env.DB.prepare("INSERT OR IGNORE INTO auth_accounts (id, user_id, provider, provider_account_id) VALUES (?1,?2,?3,?4)")
        .bind(crypto.randomUUID(), user.id, provider, profile.providerAccountId).run();
    } else {
      const id = crypto.randomUUID();
      await env.DB.batch([
        env.DB.prepare("INSERT INTO users (id, email, display_name, role) VALUES (?1,?2,?3,?4)")
          .bind(id, profile.email, profile.name, state.role),
        env.DB.prepare("INSERT INTO auth_accounts (id, user_id, provider, provider_account_id) VALUES (?1,?2,?3,?4)")
          .bind(crypto.randomUUID(), id, provider, profile.providerAccountId),
      ]);
      user = await env.DB.prepare("SELECT * FROM users WHERE id = ?1").bind(id).first<UserRow>() ?? null;
    }
  }
  const token = await createSession(env, user!.id);
  if (env.WEB_BASE_URL) {
    const invite = state.invite ? `&invite=${encodeURIComponent(state.invite)}` : "";
    return Response.redirect(`${env.WEB_BASE_URL.replace(/\/$/, "")}/dashboard#token=${token}${invite}`, 302);
  }
  return json({ token, user: publicUser(user!), invite: state.invite ?? null });
}

// ---------- classes ----------
async function createClass(req: Request, env: Env, user: UserRow): Promise<Response> {
  const b = await readJson(req);
  const name = str(b?.name);
  if (!name || name.length > 120) return err("invalid_class_name", 400);
  const classId = crypto.randomUUID();
  const inviteToken = randomToken(24);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO classes (id, name, created_by) VALUES (?1,?2,?3)").bind(classId, name, user.id),
    env.DB.prepare("INSERT INTO class_teachers (class_id, teacher_id) VALUES (?1,?2)").bind(classId, user.id),
    env.DB.prepare("INSERT INTO invitations (id, class_id, token_hash, created_by) VALUES (?1,?2,?3,?4)")
      .bind(crypto.randomUUID(), classId, await sha256Hex(inviteToken), user.id),
  ]);
  // Plaintext invite token returned exactly once; only its hash is stored.
  return json({ class: { id: classId, name, createdBy: user.id }, inviteToken }, 201);
}

async function listClasses(env: Env, user: UserRow): Promise<Response> {
  const rows = user.role === "teacher"
    ? await env.DB.prepare(
        `SELECT c.id, c.name, c.created_by, c.created_at,
                (SELECT COUNT(*) FROM memberships m WHERE m.class_id = c.id) AS member_count
         FROM classes c JOIN class_teachers ct ON ct.class_id = c.id
         WHERE ct.teacher_id = ?1 ORDER BY c.created_at DESC`).bind(user.id).all()
    : await env.DB.prepare(
        `SELECT c.id, c.name, c.created_by, c.created_at, m.joined_at
         FROM classes c JOIN memberships m ON m.class_id = c.id
         WHERE m.student_id = ?1 ORDER BY m.joined_at DESC`).bind(user.id).all();
  return json({ classes: rows.results });
}

async function joinClass(req: Request, env: Env, user: UserRow): Promise<Response> {
  const b = await readJson(req);
  const token = str(b?.token);
  if (!token) return err("token_required", 400);
  const invite = await env.DB.prepare(
    `SELECT i.class_id, c.name FROM invitations i JOIN classes c ON c.id = i.class_id
     WHERE i.token_hash = ?1 AND i.revoked_at IS NULL
       AND (i.expires_at IS NULL OR i.expires_at > datetime('now'))`,
  ).bind(await sha256Hex(token)).first<{ class_id: string; name: string }>();
  if (!invite) return err("invalid_invite", 404, { message: "This invite link is invalid or expired." });
  const before = await env.DB.prepare("SELECT 1 AS ok FROM memberships WHERE class_id = ?1 AND student_id = ?2")
    .bind(invite.class_id, user.id).first();
  await env.DB.prepare("INSERT OR IGNORE INTO memberships (class_id, student_id) VALUES (?1,?2)")
    .bind(invite.class_id, user.id).run();
  return json({ class: { id: invite.class_id, name: invite.name }, alreadyMember: !!before });
}

async function classMembers(env: Env, user: UserRow, classId: string): Promise<Response> {
  const owns = await env.DB.prepare("SELECT 1 AS ok FROM class_teachers WHERE class_id = ?1 AND teacher_id = ?2")
    .bind(classId, user.id).first();
  if (!owns) return err("forbidden", 403, { reason: "not_your_class" }); // fail closed
  const rows = await env.DB.prepare(
    `SELECT u.id, u.email, u.display_name, m.joined_at
     FROM memberships m JOIN users u ON u.id = m.student_id
     WHERE m.class_id = ?1 ORDER BY u.display_name`).bind(classId).all();
  return json({ members: rows.results });
}

async function getClass(env: Env, user: UserRow, classId: string): Promise<Response> {
  const cls = await env.DB.prepare(
    `SELECT c.id, c.name, c.created_by, c.created_at,
            (SELECT COUNT(*) FROM memberships m WHERE m.class_id = c.id) AS member_count
     FROM classes c WHERE c.id = ?1`).bind(classId)
    .first<{ id: string; name: string; created_by: string; created_at: string; member_count: number }>();
  if (!cls) return err("not_found", 404);

  if (user.role === "teacher") {
    const owns = await env.DB.prepare("SELECT 1 AS ok FROM class_teachers WHERE class_id = ?1 AND teacher_id = ?2")
      .bind(classId, user.id).first();
    if (!owns) return err("forbidden", 403, { reason: "not_your_class" }); // fail closed
    const rows = await env.DB.prepare(
      `SELECT u.id, u.email, u.display_name, m.joined_at
       FROM memberships m JOIN users u ON u.id = m.student_id
       WHERE m.class_id = ?1 ORDER BY u.display_name`).bind(classId).all();
    return json({ class: cls, viewerRole: "teacher", members: rows.results });
  }

  const membership = await env.DB.prepare(
    "SELECT joined_at FROM memberships WHERE class_id = ?1 AND student_id = ?2")
    .bind(classId, user.id).first<{ joined_at: string }>();
  if (!membership) return err("forbidden", 403, { reason: "not_a_member" }); // fail closed
  // Student view: own membership only — never the full roster or classmates' emails.
  return json({ class: cls, viewerRole: "student", membership: { joined_at: membership.joined_at } });
}


// ---------- connections (student-owned) ----------
const SOURCES = ["github", "leetcode", "hackerrank", "linkedin", "certificates"] as const;
type Source = typeof SOURCES[number];
const isSource = (v: unknown): v is Source => typeof v === "string" && (SOURCES as readonly string[]).includes(v);

async function listConnections(env: Env, user: UserRow): Promise<Response> {
  const rows = await env.DB.prepare(
    `SELECT ca.source, ca.external_username, ca.verification_status, ca.connected_at,
            ca.created_at, ca.updated_at,
            ss.cursor AS bio_code, ss.last_success_at, ss.last_error
     FROM connected_accounts ca
     LEFT JOIN sync_state ss ON ss.student_id = ca.student_id AND ss.source = ca.source
     WHERE ca.student_id = ?1 ORDER BY ca.source`).bind(user.id).all<Record<string, unknown>>();
  // Attach connected display name (from latest snapshot) + soft name-mismatch
  // flag. Connections link to the DEVSCOPE user id — emails on other
  // platforms may differ freely and are never compared.
  const connections = [];
  for (const row of rows.results) {
    const snapRow = await env.DB.prepare(
      `SELECT payload_json FROM evidence WHERE student_id = ?1 AND source = ?2 AND kind = 'profile_snapshot'
       ORDER BY captured_at DESC LIMIT 1`).bind(user.id, row.source).first<{ payload_json: string }>();
    let displayName: string | null = null;
    if (snapRow) {
      try {
        const snap = JSON.parse(snapRow.payload_json) as SourceSnapshot;
        const n = snap.stats?.name;
        displayName = typeof n === "string" && n ? n : null;
      } catch { /* ignore corrupt */ }
    }
    let pdfMetadata: unknown = null;
    if (row.source === "linkedin") {
      const pdfRow = await env.DB.prepare(
        `SELECT payload_json, captured_at FROM evidence WHERE student_id = ?1 AND source = 'linkedin'
         AND kind = 'linkedin_profile_pdf_metadata' ORDER BY captured_at DESC LIMIT 1`)
        .bind(user.id).first<{ payload_json: string; captured_at: string }>();
      if (pdfRow) { try { pdfMetadata = { ...JSON.parse(pdfRow.payload_json), recordedAt: pdfRow.captured_at }; } catch { /* ignore */ } }
    }
    connections.push({
      ...row, display_name: displayName,
      name_mismatch: namesClearlyDiffer(user.display_name, displayName),
      pdf_metadata: pdfMetadata,
    });
  }
  // secret_ref is never selected or returned. bio_code is the student's own
  // ownership code (stored in sync_state.cursor) — safe to show its owner.
  return json({ connections });
}

const newBioCode = () => `devscope-${randomToken(4).replace(/[^A-Za-z0-9]/g, "").slice(0, 6).toUpperCase()}`;

async function saveConnection(req: Request, env: Env, user: UserRow): Promise<Response> {
  const b = await readJson(req);
  if (!b || !isSource(b.source)) return err("invalid_source", 400, { message: "Choose a valid source." });
  const source = b.source;
  // For certificates this field holds the file name only (metadata record;
  // the file itself is not uploaded until R2 is enabled in Phase 2).
  const rawUsername = str(b.username) || str(b.externalUsername) || str(b.filename);
  // Students may paste a full profile URL — extract the username.
  const username = source === "certificates" ? rawUsername : parseProfileUsername(source, rawUsername);
  if (!username || username.length > 200)
    return err("username_required", 400, { message: source === "certificates" ? "Choose a certificate file first." : "Enter your username for this source." });
  if (source !== "certificates" && !/^[A-Za-z0-9._\-]{1,100}$/.test(username))
    return err("invalid_username", 400, { message: "Username can contain letters, numbers, dots, dashes and underscores." });
  const existingConn = await env.DB.prepare(
    "SELECT external_username FROM connected_accounts WHERE student_id = ?1 AND source = ?2")
    .bind(user.id, source).first<{ external_username: string | null }>();
  if (existingConn && existingConn.external_username !== username) {
    // Different account claimed: old evidence/code must not carry over.
    await env.DB.batch([
      env.DB.prepare("DELETE FROM evidence WHERE student_id = ?1 AND source = ?2").bind(user.id, source),
      env.DB.prepare("DELETE FROM sync_state WHERE student_id = ?1 AND source = ?2").bind(user.id, source),
    ]);
  }
  await env.DB.prepare(
    `INSERT INTO connected_accounts (id, student_id, source, external_username, verification_status, connected_at)
     VALUES (?1,?2,?3,?4,'pending',datetime('now'))
     ON CONFLICT(student_id, source) DO UPDATE SET
       external_username = excluded.external_username,
       verification_status = 'pending',
       connected_at = datetime('now'),
       updated_at = datetime('now')`)
    .bind(crypto.randomUUID(), user.id, source, username).run();
  // Ownership bio code: (re)generate when the username is new/changed.
  let bioCode: string | null = null;
  if ((SYNC_SOURCES as string[]).includes(source)) {
    const prev = await env.DB.prepare("SELECT cursor FROM sync_state WHERE student_id = ?1 AND source = ?2")
      .bind(user.id, source).first<{ cursor: string | null }>();
    bioCode = prev?.cursor ?? newBioCode();
    await env.DB.prepare(
      `INSERT INTO sync_state (student_id, source, cursor) VALUES (?1,?2,?3)
       ON CONFLICT(student_id, source) DO UPDATE SET cursor = excluded.cursor, updated_at = datetime('now')`)
      .bind(user.id, source, bioCode).run();
  }
  const row = await env.DB.prepare(
    `SELECT source, external_username, verification_status, connected_at, created_at, updated_at
     FROM connected_accounts WHERE student_id = ?1 AND source = ?2`).bind(user.id, source).first();
  return json({ connection: { ...(row as object), bio_code: bioCode }, status: "pending_verification" }, 201);
}

async function deleteConnection(req: Request, env: Env, user: UserRow): Promise<Response> {
  const source = new URL(req.url).searchParams.get("source");
  if (!isSource(source)) return err("invalid_source", 400, { message: "Choose a valid source." });
  const res = await env.DB.prepare("DELETE FROM connected_accounts WHERE student_id = ?1 AND source = ?2")
    .bind(user.id, source).run();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM evidence WHERE student_id = ?1 AND source = ?2").bind(user.id, source),
    env.DB.prepare("DELETE FROM sync_state WHERE student_id = ?1 AND source = ?2").bind(user.id, source),
  ]);
  return json({ ok: true, source, deleted: (res.meta.changes ?? 0) > 0 });
}

// ---------- Phase 2: public-data sync + bio-code verify + analyzer ----------
async function getConnection(env: Env, studentId: string, source: string) {
  return env.DB.prepare(
    `SELECT ca.external_username, ca.verification_status, ss.cursor AS bio_code,
            ss.last_success_at, ss.last_error
     FROM connected_accounts ca
     LEFT JOIN sync_state ss ON ss.student_id = ca.student_id AND ss.source = ca.source
     WHERE ca.student_id = ?1 AND ca.source = ?2`).bind(studentId, source)
    .first<{ external_username: string | null; verification_status: string; bio_code: string | null; last_success_at: string | null; last_error: string | null }>();
}

async function latestSnapshots(env: Env, studentId: string): Promise<Partial<Record<SyncSource, SourceSnapshot>>> {
  const out: Partial<Record<SyncSource, SourceSnapshot>> = {};
  for (const source of SYNC_SOURCES) {
    const row = await env.DB.prepare(
      `SELECT payload_json FROM evidence WHERE student_id = ?1 AND source = ?2 AND kind = 'profile_snapshot'
       ORDER BY captured_at DESC LIMIT 1`).bind(studentId, source).first<{ payload_json: string }>();
    if (row) { try { out[source] = JSON.parse(row.payload_json) as SourceSnapshot; } catch { /* ignore corrupt */ } }
  }
  return out;
}

async function analyzerSummary(env: Env, studentId: string) {
  const snaps = await latestSnapshots(env, studentId);
  const liRow = await env.DB.prepare(
    `SELECT payload_json FROM evidence WHERE student_id = ?1 AND source = 'linkedin' AND kind = 'profile_snapshot'
     ORDER BY captured_at DESC LIMIT 1`).bind(studentId).first<{ payload_json: string }>();
  let linkedinSnap: SourceSnapshot | null = null;
  if (liRow) { try { linkedinSnap = JSON.parse(liRow.payload_json) as SourceSnapshot; } catch { /* ignore corrupt */ } }
  const connections = await env.DB.prepare(
    `SELECT ca.source, ca.external_username, ca.verification_status, ss.last_success_at, ss.last_error
     FROM connected_accounts ca
     LEFT JOIN sync_state ss ON ss.student_id = ca.student_id AND ss.source = ca.source
     WHERE ca.student_id = ?1 ORDER BY ca.source`).bind(studentId).all();
  return {
    sources: [
      ...SYNC_SOURCES.map((source) => ({
        source,
        status: snaps[source] ? "synced" : "unavailable",
        snapshot: snaps[source] ?? null,
      })),
      { source: "linkedin", status: linkedinSnap ? "synced" : "unavailable", snapshot: linkedinSnap },
    ],
    connections: connections.results,
    score: computeScore(snaps, linkedinSnap),
  };
}

async function syncConnection(env: Env, user: UserRow, source: string): Promise<Response> {
  if (!(SYNC_SOURCES as string[]).includes(source))
    return err("sync_not_supported", 400, { message: "Sync is available for GitHub, LeetCode and HackerRank. LinkedIn connects with one click; certificates arrive later." });
  const conn = await getConnection(env, user.id, source);
  if (!conn?.external_username)
    return err("not_connected", 404, { message: `Save your ${source} username first, then sync.` });
  try {
    const snap = await fetchSource(source as SyncSource, conn.external_username, env.GITHUB_TOKEN);
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO evidence (id, student_id, source, kind, payload_json, provenance, captured_at)
         VALUES (?1,?2,?3,'profile_snapshot',?4,?5,?6)`)
        .bind(crypto.randomUUID(), user.id, source, JSON.stringify(snap), snap.provenance, snap.fetchedAt),
      env.DB.prepare(
        `INSERT INTO sync_state (student_id, source, last_success_at, last_error, source_version)
         VALUES (?1,?2,?3,NULL,'public-v1')
         ON CONFLICT(student_id, source) DO UPDATE SET
           last_success_at = excluded.last_success_at, last_error = NULL,
           source_version = 'public-v1', updated_at = datetime('now')`)
        .bind(user.id, source, snap.fetchedAt),
    ]);
    return json({ ok: true, source, snapshot: snap, lastSyncedAt: snap.fetchedAt });
  } catch (e) {
    // Last-good: previous evidence is untouched; only the error is recorded.
    const message = e instanceof SourceError ? e.message : "Sync failed. Your previous data is kept.";
    const code = e instanceof SourceError ? e.code : "sync_failed";
    await env.DB.prepare(
      `INSERT INTO sync_state (student_id, source, last_error) VALUES (?1,?2,?3)
       ON CONFLICT(student_id, source) DO UPDATE SET last_error = excluded.last_error, updated_at = datetime('now')`)
      .bind(user.id, source, message).run();
    return err(code, code === "profile_not_found" ? 404 : 502,
      { message, lastGoodAt: conn.last_success_at });
  }
}

async function verifyConnection(env: Env, user: UserRow, source: string): Promise<Response> {
  if (!(SYNC_SOURCES as string[]).includes(source))
    return err("verify_not_supported", 400, { message: "Bio-code verification is available for GitHub, LeetCode and HackerRank." });
  const conn = await getConnection(env, user.id, source);
  if (!conn?.external_username)
    return err("not_connected", 404, { message: `Save your ${source} username first.` });
  if (conn.verification_status === "verified")
    return json({ verified: true, status: "verified", message: "Already verified." });
  if (!conn.bio_code)
    return err("no_bio_code", 409, { message: "No ownership code yet — re-save your username to generate one." });
  let snap: SourceSnapshot;
  try {
    snap = await fetchSource(source as SyncSource, conn.external_username, env.GITHUB_TOKEN);
  } catch (e) {
    const message = e instanceof SourceError ? e.message : "Could not reach the public profile.";
    return err(e instanceof SourceError ? e.code : "verify_failed", 502, { message });
  }
  if (snap.bio == null)
    return json({ verified: false, status: "pending",
      message: `Your public ${source} bio/about text is not readable, so the code cannot be checked yet. Make sure your profile is public and the code is in your bio/about.` });
  const found = snap.bio.toLowerCase().includes(conn.bio_code.toLowerCase());
  await env.DB.prepare(
    "UPDATE connected_accounts SET verification_status = ?3, updated_at = datetime('now') WHERE student_id = ?1 AND source = ?2")
    .bind(user.id, source, found ? "verified" : "failed").run();
  return json(found
    ? { verified: true, status: "verified", message: "Ownership verified — code found in your public bio. You can remove the code from your bio now." }
    : { verified: false, status: "failed", message: `Code ${conn.bio_code} was not found in your public ${source} bio/about. Add it exactly, save, wait a moment, then verify again.` });
}


// ---------- one-click connect: GitHub + LinkedIn OAuth ----------
// Separate from login OAuth (/auth/*): here a LOGGED-IN student connects a
// platform account to their DEVSCOPE user id. The platform email may differ
// from the DEVSCOPE email — that is fine and never checked. Access tokens
// are used once in the callback and NOT stored.
type ConnectProvider = "github" | "linkedin";
interface ConnectState { purpose: string; userId: string; exp: number; nonce: string }

function connectConfig(env: Env, provider: ConnectProvider) {
  const id = provider === "github" ? env.GITHUB_CLIENT_ID : env.LINKEDIN_CLIENT_ID;
  const secret = provider === "github" ? env.GITHUB_CLIENT_SECRET : env.LINKEDIN_CLIENT_SECRET;
  return id && secret ? { id, secret } : null;
}
const connectNotConfigured = (provider: ConnectProvider) => err("oauth_not_configured", 501, {
  message: provider === "linkedin"
    ? "LinkedIn connect is not set up yet. The admin must create a LinkedIn developer app (Sign In with LinkedIn) and set LINKEDIN_CLIENT_ID / LINKEDIN_CLIENT_SECRET via wrangler secret put (see README)."
    : "GitHub connect is not set up yet. Set GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET via wrangler secret put (see README).",
});
const connectRedirectUri = (req: Request, env: Env, provider: ConnectProvider) =>
  `${(env.OAUTH_REDIRECT_BASE ?? new URL(req.url).origin).replace(/\/$/, "")}/connections/${provider}/callback`;
const backToConnections = (env: Env, params: string, fallback: unknown) =>
  env.WEB_BASE_URL
    ? Response.redirect(`${env.WEB_BASE_URL.replace(/\/$/, "")}/connections?${params}`, 302)
    : json(fallback);

async function connectStart(req: Request, env: Env, user: UserRow, provider: ConnectProvider): Promise<Response> {
  const cfg = connectConfig(env, provider);
  if (!cfg) return connectNotConfigured(provider);
  // Bearer-authenticated start; signed state carries the student id so the
  // (unauthenticated) callback can link the account to the right student.
  const state = await signState(
    { purpose: `connect-${provider}`, userId: user.id, exp: Date.now() + 10 * 60 * 1000, nonce: randomToken(16) } satisfies ConnectState,
    env.SESSION_SECRET ?? cfg.secret,
  );
  const redirectUri = connectRedirectUri(req, env, provider);
  const url = provider === "github"
    ? `https://github.com/login/oauth/authorize?${new URLSearchParams({
        client_id: cfg.id, redirect_uri: redirectUri, scope: "read:user user:email", state })}`
    : `https://www.linkedin.com/oauth/v2/authorization?${new URLSearchParams({
        response_type: "code", client_id: cfg.id, redirect_uri: redirectUri,
        scope: "openid profile email", state })}`;
  return json({ url });
}

async function storeSnapshot(env: Env, studentId: string, source: string, snap: SourceSnapshot): Promise<void> {
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO evidence (id, student_id, source, kind, payload_json, provenance, captured_at)
       VALUES (?1,?2,?3,'profile_snapshot',?4,?5,?6)`)
      .bind(crypto.randomUUID(), studentId, source, JSON.stringify(snap), snap.provenance, snap.fetchedAt),
    env.DB.prepare(
      `INSERT INTO sync_state (student_id, source, last_success_at, last_error, source_version)
       VALUES (?1,?2,?3,NULL,'public-v1')
       ON CONFLICT(student_id, source) DO UPDATE SET
         last_success_at = excluded.last_success_at, last_error = NULL,
         source_version = 'public-v1', updated_at = datetime('now')`)
      .bind(studentId, source, snap.fetchedAt),
  ]);
}

async function upsertVerifiedConnection(env: Env, studentId: string, source: Source, username: string): Promise<void> {
  const existing = await env.DB.prepare(
    "SELECT external_username FROM connected_accounts WHERE student_id = ?1 AND source = ?2")
    .bind(studentId, source).first<{ external_username: string | null }>();
  if (existing && existing.external_username !== username) {
    // Different account connected: old evidence must not carry over.
    await env.DB.batch([
      env.DB.prepare("DELETE FROM evidence WHERE student_id = ?1 AND source = ?2").bind(studentId, source),
      env.DB.prepare("DELETE FROM sync_state WHERE student_id = ?1 AND source = ?2").bind(studentId, source),
    ]);
  }
  await env.DB.prepare(
    `INSERT INTO connected_accounts (id, student_id, source, external_username, verification_status, connected_at)
     VALUES (?1,?2,?3,?4,'verified',datetime('now'))
     ON CONFLICT(student_id, source) DO UPDATE SET
       external_username = excluded.external_username,
       verification_status = 'verified',
       connected_at = datetime('now'),
       updated_at = datetime('now')`)
    .bind(crypto.randomUUID(), studentId, source, username).run();
}

async function connectCallback(req: Request, env: Env, provider: ConnectProvider): Promise<Response> {
  const cfg = connectConfig(env, provider);
  if (!cfg) return connectNotConfigured(provider);
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = await verifyState<ConnectState>(url.searchParams.get("state") ?? "", env.SESSION_SECRET ?? cfg.secret);
  if (!code || !state || state.purpose !== `connect-${provider}` || state.exp < Date.now())
    return backToConnections(env, `connect_error=${provider}_state`, { error: { code: "oauth_state_invalid" } });
  const student = await env.DB.prepare("SELECT * FROM users WHERE id = ?1").bind(state.userId).first<UserRow>();
  if (!student || student.role !== "student")
    return backToConnections(env, `connect_error=${provider}_user`, { error: { code: "forbidden" } });
  const redirectUri = connectRedirectUri(req, env, provider);

  try {
    if (provider === "github") {
      const tok = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST", headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ code, client_id: cfg.id, client_secret: cfg.secret, redirect_uri: redirectUri }),
      });
      const { access_token } = tok.ok ? await tok.json() as { access_token?: string } : {};
      if (!access_token) throw new Error("token exchange failed");
      const info = await fetch("https://api.github.com/user", {
        headers: { authorization: `Bearer ${access_token}`, accept: "application/vnd.github+json", "user-agent": "devscope-api" },
      });
      if (!info.ok) throw new Error("profile fetch failed");
      const profile = await info.json() as { login: string; name?: string };
      await upsertVerifiedConnection(env, student.id, "github", profile.login);
      // Snapshot via existing sync logic (token used once, never stored).
      let syncNote = "";
      try {
        const snap = await fetchGitHub(profile.login, access_token);
        await storeSnapshot(env, student.id, "github", snap);
      } catch { syncNote = "&sync=failed"; }
      return backToConnections(env, `connected=github${syncNote}`, { ok: true, connected: "github", username: profile.login });
    }

    // LinkedIn — Sign In with LinkedIn (OpenID Connect). Identity only:
    // name/email/picture/locale. Headline is NOT in userinfo -> unavailable.
    const tok = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code", code, client_id: cfg.id,
        client_secret: cfg.secret, redirect_uri: redirectUri }),
    });
    const { access_token } = tok.ok ? await tok.json() as { access_token?: string } : {};
    if (!access_token) throw new Error("token exchange failed");
    const info = await fetch("https://api.linkedin.com/v2/userinfo", {
      headers: { authorization: `Bearer ${access_token}` },
    });
    if (!info.ok) throw new Error("userinfo fetch failed");
    const p = await info.json() as {
      sub: string; name?: string; email?: string; email_verified?: boolean;
      picture?: string; locale?: { language?: string; country?: string } | string;
    };
    const username = p.email ?? p.name ?? p.sub;
    await upsertVerifiedConnection(env, student.id, "linkedin", username);
    const snap: SourceSnapshot = {
      source: "linkedin", username, fetchedAt: new Date().toISOString(),
      provenance: "https://www.linkedin.com/ (Sign In with LinkedIn userinfo)",
      bio: null,
      stats: {
        name: p.name ?? null, email: p.email ?? null,
        emailVerified: p.email_verified ?? null, picture: p.picture ?? null,
        locale: typeof p.locale === "string" ? p.locale
          : [p.locale?.language, p.locale?.country].filter(Boolean).join("-") || null,
        headline: null, headlineStatus: "unavailable — upload your profile PDF (Phase 2b)",
      },
    };
    await storeSnapshot(env, student.id, "linkedin", snap);
    return backToConnections(env, "connected=linkedin", { ok: true, connected: "linkedin", username });
  } catch (e) {
    console.error("connect callback failed", provider, e);
    return backToConnections(env, `connect_error=${provider}`, { error: { code: "connect_failed" } });
  }
}

/** LinkedIn profile PDF: metadata only until R2 is enabled (Phase 2b parses
 *  it). The file itself is NOT uploaded or stored yet — said plainly. */
async function linkedinPdfMetadata(req: Request, env: Env, user: UserRow): Promise<Response> {
  const b = await readJson(req);
  const filename = str(b?.filename);
  const size = typeof b?.size === "number" ? b.size : 0;
  const contentType = str(b?.contentType);
  if (!filename.toLowerCase().endsWith(".pdf") || (contentType && contentType !== "application/pdf"))
    return err("invalid_file", 400, { message: "Choose your LinkedIn profile PDF (Profile → More → Save to PDF)." });
  if (!size || size > 10 * 1024 * 1024)
    return err("invalid_file", 400, { message: "PDF must be under 10 MB." });
  const payload = { filename, size, contentType: contentType || "application/pdf", stored: false,
    note: "Metadata only — private file storage (R2) is not enabled yet, so the PDF itself is not uploaded. Keep the file ready; parsing lands in Phase 2b." };
  await env.DB.prepare(
    `INSERT INTO evidence (id, student_id, source, kind, payload_json, provenance, captured_at)
     VALUES (?1,?2,'linkedin','linkedin_profile_pdf_metadata',?3,'student upload (metadata only; R2 pending)',datetime('now'))`)
    .bind(crypto.randomUUID(), user.id, JSON.stringify(payload)).run();
  return json({ ok: true, pdf: payload }, 201);
}

// ---------- teacher students (own classes only, fail closed) ----------
async function teacherStudents(env: Env, user: UserRow): Promise<Response> {
  const rows = await env.DB.prepare(
    `SELECT u.id, u.email, u.display_name,
            GROUP_CONCAT(c.id || '|' || c.name || '|' || m.joined_at, ';;') AS classes_raw
     FROM class_teachers ct
     JOIN memberships m ON m.class_id = ct.class_id
     JOIN users u ON u.id = m.student_id
     JOIN classes c ON c.id = ct.class_id
     WHERE ct.teacher_id = ?1
     GROUP BY u.id ORDER BY u.display_name`).bind(user.id)
    .all<{ id: string; email: string; display_name: string; classes_raw: string }>();
  const students = rows.results.map((s) => ({
    id: s.id, email: s.email, display_name: s.display_name,
    classes: s.classes_raw.split(";;").map((part) => {
      const [id, name, joined_at] = part.split("|");
      return { id, name, joined_at };
    }),
  }));
  return json({ students, total: students.length });
}

async function teacherStudentDetail(env: Env, user: UserRow, studentId: string): Promise<Response> {
  if (!(await teacherCanViewStudent(env, user.id, studentId)))
    return err("forbidden", 403, { reason: "not_your_class_member" }); // fail closed
  const student = await env.DB.prepare("SELECT * FROM users WHERE id = ?1").bind(studentId).first<UserRow>();
  if (!student) return err("not_found", 404);
  const classes = await env.DB.prepare(
    `SELECT c.id, c.name, m.joined_at FROM class_teachers ct
     JOIN memberships m ON m.class_id = ct.class_id
     JOIN classes c ON c.id = ct.class_id
     WHERE ct.teacher_id = ?1 AND m.student_id = ?2 ORDER BY c.name`).bind(user.id, studentId).all();
  const connections = await env.DB.prepare(
    `SELECT source, external_username, verification_status, connected_at
     FROM connected_accounts WHERE student_id = ?1 ORDER BY source`).bind(studentId).all();
  return json({ student: publicUser(student), classes: classes.results, connections: connections.results, analyzer: await analyzerSummary(env, studentId) });
}

// ---------- router ----------
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method === "OPTIONS") return withCors(req, new Response(null, { status: 204 }));
    try {
      return withCors(req, await route(req, env));
    } catch (e) {
      console.error("unhandled", e);
      return withCors(req, err("internal_error", 500));
    }
  },
  async queue(batch: MessageBatch): Promise<void> {
    for (const msg of batch.messages) msg.ack(); // Phase 2-3 dispatch
  },
};

async function route(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const r = `${req.method} ${url.pathname}`;

  if (r === "GET /health") return json({ ok: true, service: "devscope-api", environment: env.ENVIRONMENT });

  // Auth
  if (r === "POST /auth/register" || r === "POST /auth/email/signup") return register(req, env);
  if (r === "POST /auth/login" || r === "POST /auth/email/login") return login(req, env);
  if (r === "GET /auth/google/start") return oauthStart(req, env, "google");
  if (r === "GET /auth/google/callback") return oauthCallback(req, env, "google");
  if (r === "GET /auth/github/start") return oauthStart(req, env, "github");
  if (r === "GET /auth/github/callback") return oauthCallback(req, env, "github");
  if (r === "POST /auth/logout") {
    const auth = req.headers.get("authorization") ?? "";
    if (auth.startsWith("Bearer "))
      await env.DB.prepare("DELETE FROM sessions WHERE id = ?1").bind(await sha256Hex(auth.slice(7).trim())).run();
    return json({ ok: true });
  }
  if (r === "GET /auth/me") {
    const user = await getSessionUser(req, env);
    return user ? json({ user: publicUser(user) }) : err("unauthorized", 401);
  }

  // Classes
  if (r === "POST /classes") {
    const user = await getSessionUser(req, env);
    return requireRole(user, "teacher") ?? createClass(req, env, user!);
  }
  if (r === "GET /classes") {
    const user = await getSessionUser(req, env);
    return user ? listClasses(env, user) : err("unauthorized", 401);
  }
  if (r === "POST /join" || r === "POST /classes/join") {
    const user = await getSessionUser(req, env);
    return requireRole(user, "student") ?? joinClass(req, env, user!);
  }
  const classMatch = url.pathname.match(/^\/classes\/([^/]+)$/);
  if (req.method === "GET" && classMatch) {
    const user = await getSessionUser(req, env);
    return user ? getClass(env, user, decodeURIComponent(classMatch[1])) : err("unauthorized", 401);
  }
  const membersMatch = url.pathname.match(/^\/classes\/([^/]+)\/members$/);
  if (req.method === "GET" && membersMatch) {
    const user = await getSessionUser(req, env);
    return requireRole(user, "teacher") ?? classMembers(env, user!, membersMatch[1]);
  }

  // Connections (student only; own rows only)
  if (r === "GET /connections") {
    const user = await getSessionUser(req, env);
    return requireRole(user, "student") ?? listConnections(env, user!);
  }
  if (r === "POST /connections") {
    const user = await getSessionUser(req, env);
    return requireRole(user, "student") ?? saveConnection(req, env, user!);
  }
  if (r === "DELETE /connections") {
    const user = await getSessionUser(req, env);
    return requireRole(user, "student") ?? deleteConnection(req, env, user!);
  }
  if (r === "GET /connections/github/start" || r === "GET /connections/linkedin/start") {
    const user = await getSessionUser(req, env);
    const denied = requireRole(user, "student");
    if (denied) return denied;
    return connectStart(req, env, user!, url.pathname.includes("github") ? "github" : "linkedin");
  }
  if (r === "GET /connections/github/callback") return connectCallback(req, env, "github");
  if (r === "GET /connections/linkedin/callback") return connectCallback(req, env, "linkedin");
  if (r === "POST /connections/linkedin/pdf-metadata") {
    const user = await getSessionUser(req, env);
    return requireRole(user, "student") ?? linkedinPdfMetadata(req, env, user!);
  }
  const syncMatch = url.pathname.match(/^\/connections\/([^/]+)\/sync$/);
  if (req.method === "POST" && syncMatch) {
    const user = await getSessionUser(req, env);
    return requireRole(user, "student") ?? syncConnection(env, user!, decodeURIComponent(syncMatch[1]));
  }
  const verifyMatch = url.pathname.match(/^\/connections\/([^/]+)\/verify$/);
  if (req.method === "POST" && verifyMatch) {
    const user = await getSessionUser(req, env);
    return requireRole(user, "student") ?? verifyConnection(env, user!, decodeURIComponent(verifyMatch[1]));
  }
  if (r === "GET /analyzer/me") {
    const user = await getSessionUser(req, env);
    const denied = requireRole(user, "student");
    if (denied) return denied;
    return json(await analyzerSummary(env, user!.id));
  }
  if (r === "GET /teacher/students") {
    const user = await getSessionUser(req, env);
    return requireRole(user, "teacher") ?? teacherStudents(env, user!);
  }
  const studentMatch = url.pathname.match(/^\/teacher\/students\/([^/]+)$/);
  if (req.method === "GET" && studentMatch) {
    const user = await getSessionUser(req, env);
    const denied = requireRole(user, "teacher");
    if (denied) return denied;
    return teacherStudentDetail(env, user!, decodeURIComponent(studentMatch[1]));
  }

  return err("not_found", 404, { route: r });
}
