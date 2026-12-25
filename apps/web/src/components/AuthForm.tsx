"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, authUrl, getToken, setToken, ApiError, type ApiUser } from "@/lib/api";

export default function AuthForm({ inviteToken }: { inviteToken?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [role, setRole] = useState<"student" | "teacher">("student");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Already logged in + invite link -> join directly.
  useEffect(() => {
    if (!inviteToken || !getToken()) return;
    api("/join", { method: "POST", body: JSON.stringify({ token: inviteToken }) })
      .then(() => router.push("/dashboard"))
      .catch((e) => setError(e instanceof ApiError ? e.message : "Could not join class."));
  }, [inviteToken, router]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError(null);
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const res = await api<{ token: string; user: ApiUser }>(
        mode === "signup" ? "/auth/register" : "/auth/login",
        { method: "POST", body: JSON.stringify(
          mode === "signup"
            ? { email: data.email, password: data.password, name: data.displayName, role }
            : { email: data.email, password: data.password }) },
      );
      setToken(res.token);
      if (inviteToken && res.user.role === "student") {
        await api("/join", { method: "POST", body: JSON.stringify({ token: inviteToken }) });
      }
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally { setBusy(false); }
  }

  const input = "w-full bg-ink border border-white/15 rounded-control px-4 py-3 min-h-[40px]";
  return (
    <div className="bg-charcoal border border-white/10 rounded-card p-8 w-full max-w-md">
      <p className="eyebrow">{"// "}{inviteToken ? "Join your class" : "Welcome"}</p>
      <h1 className="text-3xl font-bold mt-3">{mode === "signup" ? "Create account" : "Log in"}</h1>
      <div className="grid grid-cols-2 gap-3 mt-6">
        <a href={authUrl("google", role, inviteToken)} className="border border-white/20 rounded-full py-3 text-center min-h-[40px]">Google</a>
        <a href={authUrl("github", role, inviteToken)} className="border border-white/20 rounded-full py-3 text-center min-h-[40px]">GitHub</a>
      </div>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        {mode === "signup" && (
          <>
            <input name="displayName" required placeholder="Full name" className={input} autoComplete="name" />
            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Role">
              {([ "student", "teacher" ] as const).map((r) => (
                <button type="button" key={r} onClick={() => setRole(r)} aria-pressed={role === r}
                  className={`rounded-full py-2 border min-h-[40px] capitalize ${role === r ? "bg-electric border-electric" : "border-white/20 text-muted"}`}>{r}</button>
              ))}
            </div>
          </>
        )}
        <input name="email" type="email" required placeholder="Email" className={input} autoComplete="email" />
        <input name="password" type="password" required minLength={8} placeholder="Password (min 8 chars)"
          className={input} autoComplete={mode === "signup" ? "new-password" : "current-password"} />
        {/* TODO(phase1): Cloudflare Turnstile widget here */}
        <button disabled={busy} className="w-full bg-electric rounded-full py-3 min-h-[40px] font-medium disabled:opacity-60">
          {busy ? "Please wait…" : mode === "signup" ? "Create account →" : "Log in →"}
        </button>
      </form>
      {error && <p role="alert" className="text-error text-sm mt-4">{error}</p>}
      <button onClick={() => { setMode(mode === "signup" ? "login" : "signup"); setError(null); }} className="text-muted mt-6 text-sm">
        {mode === "signup" ? "Already have an account? Log in" : "New here? Create account"}
      </button>
    </div>
  );
}
