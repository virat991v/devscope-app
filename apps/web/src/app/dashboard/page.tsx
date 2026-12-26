"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AppShell, { useAppUser } from "@/components/AppShell";
import { PageHeader, Card, StatusPill } from "@/components/AppUI";
import { CreateClassPanel, JoinClassPanel, ClassList } from "@/components/ClassPanels";
import { api, type AnalyzerData, type ApiClass, type ApiConnection } from "@/lib/api";
import { SOURCES } from "@/lib/sources";

function StudentOverview() {
  const user = useAppUser()!;
  const [classes, setClasses] = useState<ApiClass[]>([]);
  const [connections, setConnections] = useState<ApiConnection[]>([]);
  const [analyzer, setAnalyzer] = useState<AnalyzerData | null>(null);

  const load = useCallback(async () => {
    const [c, conn, an] = await Promise.all([
      api<{ classes: ApiClass[] }>("/classes"),
      api<{ connections: ApiConnection[] }>("/connections").catch(() => ({ connections: [] })),
      api<AnalyzerData>("/analyzer/me").catch(() => null),
    ]);
    setClasses(c.classes);
    setConnections(conn.connections);
    setAnalyzer(an);
  }, []);
  useEffect(() => { load().catch(() => {}); }, [load]);

  const bySource = new Map(connections.map((c) => [c.source, c]));
  const connected = connections.length;

  return (
    <div className="space-y-6">
      <PageHeader index="01" eyebrow="Student overview" title={`Hello, ${user.displayName}`}
        sub="Your evidence-backed developer profile, in one place." />

      <section className="relative overflow-hidden bg-electric rounded-[26px] p-8 md:p-10 shadow-[0_30px_80px_-30px_rgba(0,23,255,0.8)]">
        <p className="eyebrow text-white/70">{"// DEVSCOPE score"}</p>
        {analyzer?.score.total != null ? (
          <>
            <h2 className="text-6xl md:text-7xl font-bold mt-3 font-mono tracking-tight">{analyzer.score.total}<span className="text-2xl text-white/70"> / 1000</span></h2>
            <p className="text-white/80 mt-2 max-w-2xl">
              Partial score from {analyzer.score.availableWeight}/1000 available weight
              ({analyzer.score.components.filter((c) => c.status === "scored").map((c) => `${c.label} ${c.points}/${c.weight}`).join(" · ")}).
              Unavailable sources are excluded — never scored as zero.
            </p>
          </>
        ) : (
          <>
            <h2 className="text-3xl font-bold mt-3">No score yet — connect + sync your sources</h2>
            <p className="text-white/80 mt-2 max-w-2xl">
              Your score is built only from real evidence (GitHub, LeetCode/HackerRank,
              LinkedIn, certificates). Missing sources are labelled unavailable and
              excluded — never scored as zero. Connect sources and click Sync now.
            </p>
          </>
        )}
        <div className="flex gap-3 mt-6 flex-wrap">
          <Link href="/connections" className="bg-white text-electric rounded-full px-6 py-3 min-h-[40px] inline-flex items-center">Connect sources →</Link>
          <Link href="/analyzer" className="border border-white/40 rounded-full px-6 py-3 min-h-[40px] inline-flex items-center">Open Analyzer</Link>
        </div>
      </section>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold">Connections</h2>
            <span className="font-mono text-sm text-muted">{connected} / {SOURCES.length}</span>
          </div>
          <ul className="mt-4 space-y-3 text-sm">
            {SOURCES.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3">
                <span>{s.label}{s.required && <span className="text-muted"> · required</span>}</span>
                <StatusPill connection={bySource.get(s.id)} />
              </li>
            ))}
          </ul>
          <Link href="/connections" className="inline-block mt-5 text-sm underline underline-offset-4">Manage connections →</Link>
        </Card>

        <Card>
          <h2 className="font-bold">Next steps</h2>
          <ol className="mt-4 space-y-3 text-sm list-none">
            {[
              { done: connected > 0, label: "Connect GitHub + LinkedIn", href: "/connections" },
              { done: bySource.has("leetcode") || bySource.has("hackerrank"), label: "Add LeetCode or HackerRank username", href: "/connections" },
              { done: bySource.has("certificates"), label: "Add your certificates", href: "/connections" },
              { done: classes.length > 0, label: "Join your teacher's class", href: "/classes" },
              { done: analyzer?.score.total != null, label: "Sync sources + view Analyzer score", href: "/analyzer" },
            ].map((step) => (
              <li key={step.label} className="flex items-center gap-3">
                <span aria-hidden className={step.done ? "text-success" : "text-muted"}>{step.done ? "✓" : "○"}</span>
                <Link href={step.href} className="hover:underline underline-offset-4">{step.label}</Link>
              </li>
            ))}
          </ol>
          <Link href="/setup" className="inline-block mt-5 text-sm underline underline-offset-4">Guided setup →</Link>
        </Card>
      </div>

      <JoinClassPanel onJoined={load} />

      <section>
        <h2 className="font-bold text-lg">My classes</h2>
        <ClassList classes={classes} role="student" />
      </section>
    </div>
  );
}

function TeacherOverview() {
  const user = useAppUser()!;
  const [classes, setClasses] = useState<ApiClass[]>([]);
  const [totalStudents, setTotalStudents] = useState<number | null>(null);

  const load = useCallback(async () => {
    const [c, s] = await Promise.all([
      api<{ classes: ApiClass[] }>("/classes"),
      api<{ total: number }>("/teacher/students").catch(() => ({ total: 0 })),
    ]);
    setClasses(c.classes);
    setTotalStudents(s.total);
  }, []);
  useEffect(() => { load().catch(() => {}); }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader index="01" eyebrow="Teacher overview" title={`Hello, ${user.displayName}`}
        sub="Your classes and only your class members — student data stays private to their class teacher." />

      <div className="grid grid-cols-2 gap-6">
        <Card>
          <p className="eyebrow">{"// Classes"}</p>
          <p className="text-6xl md:text-7xl font-bold mt-3 font-mono tracking-tight">{classes.length}</p>
          <Link href="/classes" className="inline-block mt-3 text-sm underline underline-offset-4">View my classes →</Link>
        </Card>
        <Card>
          <p className="eyebrow">{"// Students"}</p>
          <p className="text-6xl md:text-7xl font-bold mt-3 font-mono tracking-tight">{totalStudents ?? "…"}</p>
          <Link href="/teacher/students" className="inline-block mt-3 text-sm underline underline-offset-4">View all students →</Link>
        </Card>
      </div>

      <CreateClassPanel onCreated={load} />

      <section>
        <h2 className="font-bold text-lg">My classes</h2>
        <ClassList classes={classes} role="teacher" />
      </section>
    </div>
  );
}

function DashboardInner() {
  const user = useAppUser();
  if (!user) return null;
  return user.role === "teacher" ? <TeacherOverview /> : <StudentOverview />;
}

export default function DashboardPage() {
  return (
    <AppShell>
      <DashboardInner />
    </AppShell>
  );
}
