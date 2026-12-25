"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api, clearToken, getToken, ApiError, type ApiClass } from "@/lib/api";

interface Member { id: string; email: string; display_name: string; joined_at: string }
interface ClassDetail {
  class: ApiClass;
  viewerRole: "teacher" | "student";
  members?: Member[]; // teacher-owner only; students never receive the roster
  membership?: { joined_at: string };
}

export default function ClassPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const [detail, setDetail] = useState<ClassDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) { router.push("/login"); return; }
    api<ClassDetail>(`/classes/${encodeURIComponent(params.id)}`)
      .then(setDetail)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          clearToken(); router.push("/login"); return;
        }
        setError(err instanceof ApiError ? err.message : "Could not load this class.");
      });
  }, [params.id, router]);

  if (error) {
    return (
      <main className="max-w-3xl mx-auto px-6 py-16">
        <p className="eyebrow">{"// Class"}</p>
        <p role="alert" className="text-error mt-6">{error}</p>
        <Link href="/dashboard" className="inline-block mt-6 border border-white/20 rounded-full px-5 py-2 min-h-[40px]">
          ← Back to dashboard
        </Link>
      </main>
    );
  }
  if (!detail) return <p className="eyebrow px-6 py-16">{"// Loading class…"}</p>;

  const { class: cls, viewerRole, members, membership } = detail;
  return (
    <main className="max-w-3xl mx-auto px-6 py-16">
      <Link href="/dashboard" className="text-muted text-sm hover:text-white">← Back to dashboard</Link>
      <p className="eyebrow mt-8">{"// Class"}</p>
      <h1 className="text-3xl font-bold mt-3">{cls.name}</h1>
      <p className="text-muted mt-1">
        {cls.member_count ?? 0} students · You are the {viewerRole}
        {cls.created_at ? ` · Created ${cls.created_at}` : ""}
      </p>

      {viewerRole === "teacher" ? (
        <>
          <section className="bg-charcoal border border-white/10 rounded-card p-6 mt-10">
            <h2 className="font-bold">Students</h2>
            {!members || members.length === 0
              ? <p className="text-muted text-sm mt-3">No students joined yet. Share the invite link from your dashboard.</p>
              : (
                <ul className="mt-4 space-y-3 text-sm">
                  {members.map((m) => (
                    <li key={m.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/5 pb-3">
                      <span>{m.display_name} <span className="text-muted">· {m.email}</span></span>
                      <span className="text-muted">Joined {m.joined_at}</span>
                    </li>
                  ))}
                </ul>
              )}
          </section>
          <section className="bg-charcoal border border-white/10 rounded-card p-6 mt-6">
            <h2 className="font-bold">Invite link</h2>
            <p className="text-muted text-sm mt-2">
              Invite links are shown once when a class is created. Regenerating or
              revoking an invite link arrives in a later phase — for now, create a
              new class if a link leaks.
            </p>
          </section>
        </>
      ) : (
        <>
          <section className="bg-electric rounded-card p-6 mt-10">
            <p className="eyebrow">{"// Membership"}</p>
            <h2 className="font-bold text-xl mt-2">You&apos;re in this class ✅</h2>
            {membership && <p className="text-white/80 text-sm mt-1">Joined {membership.joined_at}</p>}
          </section>
          <section className="bg-charcoal border border-white/10 rounded-card p-6 mt-6">
            <h2 className="font-bold">Analyzer &amp; connections — Phase 2</h2>
            <p className="text-muted text-sm mt-2">
              Next, you will connect GitHub, LeetCode/HackerRank, LinkedIn and
              certificates here. DEVSCOPE then builds your evidence-backed score,
              progress report and auto-updated resume. Nothing to do yet — your
              teacher can already see that you joined.
            </p>
            <ol className="text-sm mt-4 space-y-2 list-decimal list-inside text-muted">
              <li>Connect GitHub (official OAuth)</li>
              <li>Add LeetCode / HackerRank usernames</li>
              <li>Upload certificates + LinkedIn profile</li>
              <li>Get your DEVSCOPE score and report</li>
            </ol>
          </section>
        </>
      )}
      <p className="eyebrow mt-12">{"// Analyzer, connections and reports arrive in Phase 2–4"}</p>
    </main>
  );
}
