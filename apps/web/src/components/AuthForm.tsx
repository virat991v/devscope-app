"use client";
import { useState } from "react";
import { API_BASE, authUrl } from "@/lib/api";

export default function AuthForm({ inviteToken }: { inviteToken?: string }) {
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [role, setRole] = useState<"student" | "teacher">("student");
  const [note, setNote] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    // TODO(phase1): Turnstile token + real session handling.
    const res = await fetch(`${API_BASE}/auth/email/${mode}`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...data, role, inviteToken }),
    }).catch(() => null);
    setNote(res
      ? `API responded ${res.status} — auth backend is a Phase 1 stub, wiring next.`
      : "API not reachable yet — start apps/api locally (see README).");
  }

  const input = "w-full bg-ink border border-white/15 rounded-control px-4 py-3 min-h-[40px]";
  return (
    <div className="bg-charcoal border border-white/10 rounded-card p-8 w-full max-w-md">
      <p className="eyebrow">{"// "}{inviteToken ? "Join your class" : "Welcome"}</p>
      <h1 className="text-3xl font-bold mt-3">{mode === "signup" ? "Create account" : "Log in"}</h1>
      <div className="grid grid-cols-2 gap-3 mt-6">
        <a href={authUrl("google")} className="border border-white/20 rounded-full py-3 text-center min-h-[40px]">Google</a>
        <a href={authUrl("github")} className="border border-white/20 rounded-full py-3 text-center min-h-[40px]">GitHub</a>
      </div>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        {mode === "signup" && (
          <>
            <input name="displayName" required placeholder="Full name" className={input} autoComplete="name" />
            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Role">
              {(["student", "teacher"] as const).map((r) => (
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
        <button className="w-full bg-electric rounded-full py-3 min-h-[40px] font-medium">
          {mode === "signup" ? "Create account →" : "Log in →"}
        </button>
      </form>
      {note && <p role="status" className="text-warning text-sm mt-4">{note}</p>}
      <button onClick={() => setMode(mode === "signup" ? "login" : "signup")} className="text-muted mt-6 text-sm">
        {mode === "signup" ? "Already have an account? Log in" : "New here? Create account"}
      </button>
    </div>
  );
}
