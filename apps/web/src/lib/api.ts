/** DEVSCOPE API client. Token in localStorage (Phase 1; revisit with
 *  httpOnly cookies once web+api share a domain). */
export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  "https://devscope-api.aryanvirat111.workers.dev";

export interface ApiUser { id: string; email: string; displayName: string; role: "student" | "teacher" }
export interface ApiClass { id: string; name: string; created_by?: string; created_at?: string; member_count?: number; joined_at?: string }

const TOKEN_KEY = "devscope_token";
export const getToken = () => (typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY));
export const setToken = (t: string) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  }).catch(() => { throw new ApiError(0, "API not reachable. Check your connection and try again."); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = (data as { error?: { code?: string; message?: string } }).error;
    throw new ApiError(res.status, e?.message ?? friendly(e?.code, res.status));
  }
  return data as T;
}
function friendly(code: string | undefined, status: number): string {
  switch (code) {
    case "email_taken": return "An account with this email already exists. Log in instead.";
    case "invalid_credentials": return "Email or password is incorrect.";
    case "invalid_invite": return "This invite link is invalid or expired.";
    case "oauth_not_configured": return "That login option is not set up yet — use email for now.";
    case "unauthorized": return "Please log in again.";
    case "forbidden": return "You don't have access to that.";
    case "invalid_username": return "Username can contain letters, numbers, dots, dashes and underscores.";
    case "username_required": return "Enter your username for this source.";
    case "invalid_source": return "Choose a valid source.";
    case "not_connected": return "Save your username first.";
    case "profile_not_found": return "No public profile found for that username.";
    case "rate_limited": return "Rate limit hit — try again in a few minutes.";
    case "source_unavailable": return "That source is unreachable right now. Previous data is kept.";
    default: return `Something went wrong (${status}). Please try again.`;
  }
}

export const authUrl = (provider: "google" | "github", role: string, inviteToken?: string) =>
  `${API_BASE}/auth/${provider}/start?role=${role}${inviteToken ? `&invite=${encodeURIComponent(inviteToken)}` : ""}`;

export type SourceId = "github" | "leetcode" | "hackerrank" | "linkedin" | "certificates";
export interface ApiConnection {
  source: SourceId;
  external_username: string | null;
  verification_status: "pending" | "verified" | "failed" | "revoked";
  connected_at: string | null;
  created_at?: string;
  updated_at?: string;
  bio_code?: string | null;
  last_success_at?: string | null;
  last_error?: string | null;
  display_name?: string | null;
  name_mismatch?: boolean;
  pdf_metadata?: { filename: string; size: number; recordedAt?: string; note?: string } | null;
}
export interface SourceSnapshot {
  source: SourceId; username: string; fetchedAt: string;
  provenance: string; bio: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  stats: Record<string, any>;
}
export interface ScoreComponent {
  component: string; label: string; weight: number;
  fraction: number | null; points: number | null;
  status: "scored" | "unavailable"; detail: string;
}
export interface AnalyzerData {
  sources: { source: SourceId; status: "synced" | "unavailable"; snapshot: SourceSnapshot | null }[];
  connections: ApiConnection[];
  score: { rubricVersion: string; total: number | null; availableWeight: number; components: ScoreComponent[]; note: string };
}
export interface TeacherStudent {
  id: string; email: string; display_name: string;
  classes: { id: string; name: string; joined_at: string }[];
}
export interface Member { id: string; email: string; display_name: string; joined_at: string }
