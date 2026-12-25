/** API base from env; auth flows are Phase 1 stubs (see apps/api). */
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8787";
export const authUrl = (provider: "google" | "github") =>
  `${API_BASE}/auth/${provider}/start`; // TODO(phase1): OAuth apps + callback
