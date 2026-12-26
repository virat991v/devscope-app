"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import { PageHeader, Card, EmptyState, StatusPill } from "@/components/AppUI";
import { api, ApiError, type AnalyzerData, type ApiConnection, type ApiUser } from "@/lib/api";
import { ScoreBreakdown, SourceSummaryList } from "@/components/AnalyzerSummary";
import { SOURCES } from "@/lib/sources";

interface StudentDetail {
  student: ApiUser & { createdAt?: string };
  classes: { id: string; name: string; joined_at: string }[];
  connections: ApiConnection[];
  analyzer?: AnalyzerData;
}

function StudentInner() {
  const params = useParams<{ id: string }>();
  const [detail, setDetail] = useState<StudentDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<StudentDetail>(`/teacher/students/${encodeURIComponent(params.id)}`)
      .then(setDetail)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load this student."));
  }, [params.id]);

  if (error) {
    return (
      <div>
        <PageHeader eyebrow="Student" title="Could not open this student" />
        <p role="alert" className="text-error mt-6">{error}</p>
        <p className="text-muted text-sm mt-2">Teachers can only view students who joined their own classes.</p>
        <Link href="/teacher/students" className="mt-6 inline-flex h-10 items-center rounded-lg border border-white/20 px-4 text-sm transition-colors hover:border-white/50">
          ← Back to students
        </Link>
      </div>
    );
  }
  if (!detail) return <p className="eyebrow">{"// Loading student…"}</p>;

  const { student, classes, connections, analyzer } = detail;
  const bySource = new Map(connections.map((c) => [c.source, c]));

  return (
    <div className="space-y-6">
      <Link href="/teacher/students" className="text-muted text-sm hover:text-white">← Back to students</Link>
      <PageHeader eyebrow="Student profile" title={student.displayName}
        sub={`${student.email} · Student${student.createdAt ? ` · Joined DEVSCOPE ${student.createdAt}` : ""}`} />

      <Card>
        <h2 className="font-semibold text-[15px]">Your classes with this student</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {classes.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 flex-wrap">
              <Link href={`/classes/${c.id}`} className="font-medium hover:text-electric">{c.name} →</Link>
              <span className="text-muted">Joined {c.joined_at}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="font-semibold text-[15px]">Connections</h2>
        <ul className="mt-4 space-y-3 text-sm">
          {SOURCES.map((s) => {
            const conn = bySource.get(s.id);
            return (
              <li key={s.id} className="flex items-center justify-between gap-3 flex-wrap">
                <span>{s.label}{conn?.external_username && <span className="font-mono text-muted"> · {conn.external_username}</span>}</span>
                <StatusPill connection={conn} />
              </li>
            );
          })}
        </ul>
      </Card>

      <Card>
        <p className="eyebrow">{"// Analyzer — real synced evidence"}</p>
        <div className="mt-4">
          {analyzer ? <><ScoreBreakdown data={analyzer} /><div className="mt-8"><SourceSummaryList data={analyzer} /></div></>
            : <EmptyState title="No score yet" body="This student's score appears after they connect and sync sources. Missing sources are labelled unavailable, never zero." />}
        </div>
      </Card>

      <div className="grid md:grid-cols-2 gap-4 md:gap-6">
        <Card>
          <p className="eyebrow">{"// Progress report"}</p>
          <div className="mt-3">
            <EmptyState title="No report yet"
              body="Platform breakdown, solved history and trends appear after the first Analyzer run (Phase 3–4)." />
          </div>
        </Card>
        <Card>
          <p className="eyebrow">{"// Resume"}</p>
          <div className="mt-3">
            <EmptyState title="No resume yet"
              body="The evidence-only AI resume is generated after analysis (Phase 4). No invented facts." />
          </div>
          <button disabled className="border border-white/20 rounded-lg px-4 h-10 mt-4 text-sm opacity-50 cursor-not-allowed"
            title="Available after the student's first Analyzer run">
            Download resume — after first analysis
          </button>
        </Card>
      </div>
    </div>
  );
}

export default function TeacherStudentPage() {
  return (
    <AppShell role="teacher">
      <StudentInner />
    </AppShell>
  );
}
