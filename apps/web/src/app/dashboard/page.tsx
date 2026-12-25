"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, clearToken, getToken, setToken, ApiError, type ApiClass, type ApiUser } from "@/lib/api";

interface Member { id: string; email: string; display_name: string; joined_at: string }

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<ApiUser | null>(null);
  const [classes, setClasses] = useState<ApiClass[]>([]);
  const [members, setMembers] = useState<Record<string, Member[]>>({});
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const me = await api<{ user: ApiUser }>("/auth/me");
    setUser(me.user);
    const res = await api<{ classes: ApiClass[] }>("/classes");
    setClasses(res.classes);
  }, []);

  useEffect(() => {
    // OAuth callback lands here with #token=... (&invite=...). Store + clean URL.
    if (window.location.hash.includes("token=")) {
      const params = new URLSearchParams(window.location.hash.slice(1));
      const token = params.get("token");
      const invite = params.get("invite");
      if (token) setToken(token);
      history.replaceState(null, "", window.location.pathname);
      if (token && invite) {
        api("/join", { method: "POST", body: JSON.stringify({ token: invite }) })
          .catch((e) => setError(e instanceof ApiError ? e.message : "Could not join class."))
          .finally(() => load().catch(() => router.push("/login")));
        return;
      }
    }
    if (!getToken()) { router.push("/login"); return; }
    load().catch(() => { clearToken(); router.push("/login"); });
  }, [load, router]);

  async function createClass(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(null);
    const form = e.currentTarget;
    const name = String(new FormData(form).get("name") ?? "");
    try {
      const res = await api<{ class: ApiClass; inviteToken: string }>("/classes",
        { method: "POST", body: JSON.stringify({ name }) });
      setInviteLink(`${window.location.origin}/join/${res.inviteToken}`);
      form.reset();
      await load();
    } catch (err) { setError(err instanceof ApiError ? err.message : "Could not create class."); }
    finally { setBusy(false); }
  }

  async function joinByToken(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(null);
    const form = e.currentTarget;
    const raw = String(new FormData(form).get("token") ?? "").trim();
    const token = raw.includes("/join/") ? raw.split("/join/")[1] : raw;
    try {
      await api("/join", { method: "POST", body: JSON.stringify({ token }) });
      form.reset();
      await load();
    } catch (err) { setError(err instanceof ApiError ? err.message : "Could not join class."); }
    finally { setBusy(false); }
  }

  async function showMembers(classId: string) {
    try {
      const res = await api<{ members: Member[] }>(`/classes/${classId}/members`);
      setMembers((m) => ({ ...m, [classId]: res.members }));
    } catch (err) { setError(err instanceof ApiError ? err.message : "Could not load members."); }
  }

  async function logout() {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    clearToken(); router.push("/login");
  }

  const input = "bg-ink border border-white/15 rounded-control px-4 py-3 min-h-[40px] flex-1";
  if (!user) return <p className="eyebrow px-6 py-16">{"// Loading…"}</p>;
  return (
    <main className="max-w-3xl mx-auto px-6 py-16">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow">{"// Dashboard"}</p>
          <h1 className="text-3xl font-bold mt-3">{user.displayName}</h1>
          <p className="text-muted mt-1">{user.email} · <span className="capitalize">{user.role}</span></p>
        </div>
        <button onClick={logout} className="border border-white/20 rounded-full px-5 py-2 min-h-[40px]">Log out</button>
      </div>

      {error && <p role="alert" className="text-error text-sm mt-6">{error}</p>}

      {user.role === "teacher" ? (
        <section className="bg-charcoal border border-white/10 rounded-card p-6 mt-10">
          <h2 className="font-bold">Create a class</h2>
          <form onSubmit={createClass} className="flex gap-3 mt-4">
            <input name="name" required maxLength={120} placeholder="Class name, e.g. SE-A 2026" className={input} />
            <button disabled={busy} className="bg-electric rounded-full px-6 min-h-[40px] disabled:opacity-60">Create</button>
          </form>
          {inviteLink && (
            <p className="text-sm mt-4 break-all">
              <span className="text-success">Invite link (shown once, share with students):</span><br />
              <span className="font-mono">{inviteLink}</span>
            </p>
          )}
        </section>
      ) : (
        <section className="bg-charcoal border border-white/10 rounded-card p-6 mt-10">
          <h2 className="font-bold">Join a class</h2>
          <form onSubmit={joinByToken} className="flex gap-3 mt-4">
            <input name="token" required placeholder="Paste invite link or token" className={input} />
            <button disabled={busy} className="bg-electric rounded-full px-6 min-h-[40px] disabled:opacity-60">Join</button>
          </form>
        </section>
      )}

      <section className="mt-10">
        <h2 className="font-bold">{user.role === "teacher" ? "Your classes" : "Your classes"}</h2>
        {classes.length === 0
          ? <p className="text-muted mt-3">{user.role === "teacher" ? "No classes yet — create your first one above." : "Not in any class yet — paste an invite link above."}</p>
          : <ul className="space-y-3 mt-4">{classes.map((c) => (
              <li key={c.id} className="bg-charcoal border border-white/10 rounded-card p-5">
                <div className="flex items-center justify-between gap-4">
                  <Link href={`/classes/${c.id}`} className="font-medium hover:text-electric">
                    {c.name} <span aria-hidden="true">→</span>
                  </Link>
                  {user.role === "teacher" && (
                    <span className="text-muted text-sm">{c.member_count ?? 0} students
                      <button onClick={() => showMembers(c.id)} className="text-white border border-white/20 rounded-full px-4 py-1 ml-3 min-h-[32px]">Members</button>
                    </span>)}
                </div>
                {members[c.id] && (members[c.id].length === 0
                  ? <p className="text-muted text-sm mt-3">No students joined yet.</p>
                  : <ul className="mt-3 space-y-1 text-sm">{members[c.id].map((m) => (
                      <li key={m.id}>{m.display_name} <span className="text-muted">· {m.email}</span></li>))}</ul>)}
              </li>))}
            </ul>}
      </section>
      <p className="eyebrow mt-12">{"// Analyzer, connections and reports arrive in Phase 2–4"}</p>
    </main>
  );
}
