"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { PageHeader, Card } from "@/components/AppUI";
import { api, ApiError, type TeacherStudent } from "@/lib/api";

function StudentsInner() {
  const [students, setStudents] = useState<TeacherStudent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    api<{ students: TeacherStudent[] }>("/teacher/students")
      .then((r) => setStudents(r.students))
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load students."));
  }, []);

  const visible = (students ?? []).filter((s) =>
    `${s.display_name} ${s.email} ${s.classes.map((c) => c.name).join(" ")}`
      .toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6">
      <PageHeader index="03" eyebrow="Students" title="Students in your classes"
        sub="Only students who joined your classes appear here. Students in other teachers' classes are never visible to you." />
      {error && <p role="alert" className="text-error text-sm">{error}</p>}
      <Card>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h2 className="font-semibold text-[15px]">All students ({students?.length ?? "…"})</h2>
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email or class" aria-label="Search students"
            className="h-10 w-full sm:w-64 rounded-lg border border-white/15 bg-ink px-3.5 text-sm outline-none transition-colors focus:border-electric" />
        </div>
        {students === null ? (
          <p className="eyebrow mt-4">{"// Loading students…"}</p>
        ) : students.length === 0 ? (
          <p className="text-muted text-sm mt-4">
            No students yet. <Link href="/classes" className="underline underline-offset-4 text-white">Create a class</Link> and
            share its invite link — students appear here when they join.
          </p>
        ) : visible.length === 0 ? (
          <p className="text-muted text-sm mt-4">No students match “{search}”.</p>
        ) : (
          <div className="overflow-x-auto mt-4">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wider text-muted border-b border-white/10">
                  <th className="py-2 pr-4 font-medium">Student</th>
                  <th className="py-2 pr-4 font-medium">Email</th>
                  <th className="py-2 font-medium">Classes</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((s) => (
                  <tr key={s.id} className="border-b border-white/5 transition-colors hover:bg-white/[0.03]">
                    <td className="py-3 pr-4">
                      <Link href={`/teacher/students/${s.id}`} className="font-medium hover:text-electric">
                        {s.display_name} <span aria-hidden="true">→</span>
                      </Link>
                    </td>
                    <td className="py-3 pr-4 text-muted">{s.email}</td>
                    <td className="py-3 text-muted">
                      {s.classes.map((c) => (
                        <Link key={c.id} href={`/classes/${c.id}`} className="hover:text-white underline-offset-4 hover:underline mr-2">
                          {c.name}
                        </Link>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export default function TeacherStudentsPage() {
  return (
    <AppShell role="teacher">
      <StudentsInner />
    </AppShell>
  );
}
