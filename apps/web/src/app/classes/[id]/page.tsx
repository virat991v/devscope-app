"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import { PageHeader, Card } from "@/components/AppUI";
import { api, ApiError, type ApiClass, type Member } from "@/lib/api";

interface ClassDetail {
  class: ApiClass;
  viewerRole: "teacher" | "student";
  members?: Member[]; // teacher-owner only; students never receive the roster
  membership?: { joined_at: string };
}

function ClassInner() {
  const params = useParams<{ id: string }>();
  const [detail, setDetail] = useState<ClassDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    api<ClassDetail>(`/classes/${encodeURIComponent(params.id)}`)
      .then(setDetail)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load this class."));
  }, [params.id]);

  if (error) {
    return (
      <div>
        <PageHeader eyebrow="Class" title="Could not open this class" />
        <p role="alert" className="text-error mt-6">{error}</p>
        <Link href="/classes" className="mt-6 inline-flex h-10 items-center rounded-lg border border-white/20 px-4 text-sm transition-colors hover:border-white/50">
          ← Back to my classes
        </Link>
      </div>
    );
  }
  if (!detail) return <p className="eyebrow">{"// Loading class…"}</p>;

  const { class: cls, viewerRole, members, membership } = detail;
  const visibleMembers = (members ?? []).filter((m) =>
    `${m.display_name} ${m.email}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6">
      <Link href="/classes" className="text-muted text-sm hover:text-white">← Back to my classes</Link>
      <PageHeader eyebrow="Class" title={cls.name}
        sub={`${cls.member_count ?? 0} students · You are the ${viewerRole}${cls.created_at ? ` · Created ${cls.created_at}` : ""}`} />

      {viewerRole === "teacher" ? (
        <>
          <Card>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <h2 className="font-semibold text-[15px]">Students ({members?.length ?? 0})</h2>
              <input value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Search students" aria-label="Search students"
                className="h-10 w-full sm:w-64 rounded-lg border border-white/15 bg-ink px-3.5 text-sm outline-none transition-colors focus:border-electric" />
            </div>
            {!members || members.length === 0 ? (
              <p className="text-muted text-sm mt-4">No students joined yet. Share the invite link shown when you created this class.</p>
            ) : visibleMembers.length === 0 ? (
              <p className="text-muted text-sm mt-4">No students match “{search}”.</p>
            ) : (
              <div className="overflow-x-auto mt-4">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wider text-muted border-b border-white/10">
                      <th className="py-2 pr-4 font-medium">Student</th>
                      <th className="py-2 pr-4 font-medium">Email</th>
                      <th className="py-2 font-medium">Joined</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleMembers.map((m) => (
                      <tr key={m.id} className="border-b border-white/5 transition-colors hover:bg-white/[0.03]">
                        <td className="py-3 pr-4">
                          <Link href={`/teacher/students/${m.id}`} className="font-medium hover:text-electric">
                            {m.display_name} <span aria-hidden="true">→</span>
                          </Link>
                        </td>
                        <td className="py-3 pr-4 text-muted">{m.email}</td>
                        <td className="py-3 text-muted">{m.joined_at}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          <Card>
            <h2 className="font-semibold text-[15px]">Invite link</h2>
            <p className="text-muted text-sm mt-2">
              Invite links are shown once when a class is created. Regenerating or
              revoking an invite link arrives in a later phase — for now, create a
              new class if a link leaks.
            </p>
            <Link href="/classes" className="inline-block mt-4 text-sm underline underline-offset-4">Create another class →</Link>
          </Card>
        </>
      ) : (
        <>
          <section className="bg-electric rounded-2xl p-6">
            <p className="eyebrow text-white/70">{"// Membership"}</p>
            <h2 className="font-semibold text-lg mt-2">You&apos;re in this class ✅</h2>
            {membership && <p className="text-white/80 text-sm mt-1">Joined {membership.joined_at}</p>}
            <p className="text-white/80 text-sm mt-2">
              Your teacher can see your Analyzer, progress report and resume for
              this class once your sources are connected and analysed.
            </p>
          </section>
          <Card>
            <h2 className="font-semibold text-[15px]">Your next steps</h2>
            <ol className="text-sm mt-4 space-y-2 list-decimal list-inside text-muted">
              <li><Link href="/connections" className="text-white hover:underline underline-offset-4">Connect GitHub, LinkedIn and a coding platform</Link></li>
              <li><Link href="/setup" className="text-white hover:underline underline-offset-4">Finish guided setup</Link></li>
              <li><Link href="/analyzer" className="text-white hover:underline underline-offset-4">Check your Analyzer</Link> — score after verification (Phase 3)</li>
              <li><Link href="/report" className="text-white hover:underline underline-offset-4">Progress report</Link> and <Link href="/resume" className="text-white hover:underline underline-offset-4">resume</Link> follow from real evidence</li>
            </ol>
          </Card>
        </>
      )}
    </div>
  );
}

export default function ClassPage() {
  return (
    <AppShell>
      <ClassInner />
    </AppShell>
  );
}
