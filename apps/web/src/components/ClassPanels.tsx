"use client";
import { useState } from "react";
import Link from "next/link";
import { api, ApiError, type ApiClass } from "@/lib/api";
import { Card, inputCls, btnCls } from "@/components/AppUI";

/** Teacher: create a class, invite link shown once. */
export function CreateClassPanel({ onCreated }: { onCreated: () => void }) {
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function createClass(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(null);
    const form = e.currentTarget;
    const name = String(new FormData(form).get("name") ?? "");
    try {
      const res = await api<{ class: ApiClass; inviteToken: string }>("/classes",
        { method: "POST", body: JSON.stringify({ name }) });
      setInviteLink(`${window.location.origin}/join/${res.inviteToken}`);
      form.reset();
      onCreated();
    } catch (err) { setError(err instanceof ApiError ? err.message : "Could not create class."); }
    finally { setBusy(false); }
  }

  return (
    <Card>
      <h2 className="font-semibold text-[15px]">Create a class</h2>
      <form onSubmit={createClass} className="flex gap-3 mt-4 flex-wrap">
        <input name="name" required maxLength={120} placeholder="Class name, e.g. SE-A 2026" className={inputCls} />
        <button disabled={busy} className={btnCls}>{busy ? "Creating…" : "Create"}</button>
      </form>
      {error && <p role="alert" className="text-error text-sm mt-3">{error}</p>}
      {inviteLink && (
        <p className="text-sm mt-4 break-all">
          <span className="text-success">Invite link (shown once, share with students):</span><br />
          <span className="font-mono">{inviteLink}</span>
        </p>
      )}
    </Card>
  );
}

/** Student: join a class by invite link/token. */
export function JoinClassPanel({ onJoined }: { onJoined: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function joinByToken(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(null);
    const form = e.currentTarget;
    const raw = String(new FormData(form).get("token") ?? "").trim();
    const token = raw.includes("/join/") ? raw.split("/join/")[1].split(/[?#]/)[0] : raw;
    try {
      await api("/join", { method: "POST", body: JSON.stringify({ token }) });
      form.reset();
      onJoined();
    } catch (err) { setError(err instanceof ApiError ? err.message : "Could not join class."); }
    finally { setBusy(false); }
  }

  return (
    <Card>
      <h2 className="font-semibold text-[15px]">Join a class</h2>
      <p className="text-muted text-sm mt-1">Paste the invite link your teacher shared.</p>
      <form onSubmit={joinByToken} className="flex gap-3 mt-4 flex-wrap">
        <input name="token" required placeholder="Paste invite link or token" className={inputCls} />
        <button disabled={busy} className={btnCls}>{busy ? "Joining…" : "Join"}</button>
      </form>
      {error && <p role="alert" className="text-error text-sm mt-3">{error}</p>}
    </Card>
  );
}

export function ClassList({ classes, role }: { classes: ApiClass[]; role: "student" | "teacher" }) {
  if (classes.length === 0)
    return (
      <p className="text-muted mt-3">
        {role === "teacher"
          ? "No classes yet — create your first one above."
          : "Not in any class yet — join with your teacher's invite link above."}
      </p>
    );
  return (
    <ul className="space-y-2 mt-3">
      {classes.map((c) => (
        <li key={c.id} className="border border-white/10 bg-charcoal/50 rounded-xl px-4 py-3.5 hover:border-electric/60 transition-colors">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <Link href={`/classes/${c.id}`} className="font-medium text-[15px] hover:text-electric transition-colors">
              {c.name} <span aria-hidden="true">→</span>
            </Link>
            <span className="text-muted text-sm">
              {role === "teacher"
                ? `${c.member_count ?? 0} students`
                : c.joined_at ? `Joined ${c.joined_at}` : "Member"}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
