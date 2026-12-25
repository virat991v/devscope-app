-- DEVSCOPE schema v1 (Cloudflare D1 / SQLite)
-- Privacy model (enforced in API on EVERY request, not just here):
--   * A student can access only rows where student_id = their own id.
--   * A teacher can access a student's rows ONLY via:
--       class_teachers(teacher_id = me, class_id = C)
--       AND memberships(class_id = C, student_id = target)
--   * No query may read student data by student_id alone for teachers.
-- Provider secrets/tokens are NEVER stored in these tables in plaintext;
-- connected_accounts.secret_ref points to a server-only secret store.
PRAGMA foreign_keys = ON;

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student','teacher')),
  password_hash TEXT, -- NULL for OAuth-only accounts; argon2id/bcrypt hash only
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE auth_accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('google','github','email')),
  provider_account_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (provider, provider_account_id)
);
CREATE INDEX idx_auth_accounts_user ON auth_accounts(user_id);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY, -- opaque token hash, never the raw token
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_sessions_user ON sessions(user_id);

CREATE TABLE classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE class_teachers (
  class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (class_id, teacher_id)
);
CREATE INDEX idx_class_teachers_teacher ON class_teachers(teacher_id);

CREATE TABLE memberships (
  class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (class_id, student_id) -- unique class+student
);
CREATE INDEX idx_memberships_student ON memberships(student_id);

CREATE TABLE invitations (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE, -- SHA-256 of invite token; raw token only in link
  created_by TEXT NOT NULL REFERENCES users(id),
  expires_at TEXT,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_invitations_class ON invitations(class_id);

CREATE TABLE connected_accounts (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK (source IN ('github','leetcode','hackerrank','linkedin','certificates')),
  external_username TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending','verified','failed','revoked')),
  secret_ref TEXT, -- server-only reference; never returned by any API
  connected_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (student_id, source)
);

CREATE TABLE evidence (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK (source IN ('github','leetcode','hackerrank','linkedin','certificates')),
  kind TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  provenance TEXT NOT NULL,
  captured_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_evidence_student_source ON evidence(student_id, source, captured_at);

CREATE TABLE sync_state (
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  cursor TEXT,
  last_success_at TEXT,
  last_error TEXT,
  source_version TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (student_id, source)
);

CREATE TABLE jobs (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  kind TEXT NOT NULL, -- sync | analyze | report | resume
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','succeeded','failed')),
  idempotency_key TEXT NOT NULL UNIQUE,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_jobs_student_status ON jobs(student_id, status);

CREATE TABLE scores (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rubric_version TEXT NOT NULL,
  total REAL NOT NULL,
  available_weight INTEGER NOT NULL,
  breakdown_json TEXT NOT NULL, -- ScoreBreakdown incl. unavailable labels
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_scores_student ON scores(student_id, created_at);

CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  content_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (student_id, revision)
);

CREATE TABLE resumes (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  r2_key TEXT NOT NULL, -- private object; downloads via short-lived signed URL
  evidence_refs_json TEXT NOT NULL, -- every claim traces to evidence ids
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (student_id, revision)
);
