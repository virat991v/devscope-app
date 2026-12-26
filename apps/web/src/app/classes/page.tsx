"use client";
import { useCallback, useEffect, useState } from "react";
import AppShell, { useAppUser } from "@/components/AppShell";
import { PageHeader } from "@/components/AppUI";
import { CreateClassPanel, JoinClassPanel, ClassList } from "@/components/ClassPanels";
import { api, type ApiClass } from "@/lib/api";

function ClassesInner() {
  const user = useAppUser()!;
  const [classes, setClasses] = useState<ApiClass[]>([]);
  const load = useCallback(async () => {
    const res = await api<{ classes: ApiClass[] }>("/classes");
    setClasses(res.classes);
  }, []);
  useEffect(() => { load().catch(() => {}); }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader index={user.role === "teacher" ? "02" : "06"} eyebrow="My classes" title={user.role === "teacher" ? "Classes you teach" : "Classes you joined"}
        sub={user.role === "teacher"
          ? "Create a class, share its invite link, and open a class to see its members."
          : "Open a class to see your membership. Join a new one with your teacher's invite link."} />
      {user.role === "teacher"
        ? <CreateClassPanel onCreated={load} />
        : <JoinClassPanel onJoined={load} />}
      <section>
        <h2 className="font-semibold text-base">Your classes ({classes.length})</h2>
        <ClassList classes={classes} role={user.role} />
      </section>
    </div>
  );
}

export default function ClassesPage() {
  return (
    <AppShell>
      <ClassesInner />
    </AppShell>
  );
}
