"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { PageHeader, Card, StatusPill } from "@/components/AppUI";
import { api, type ApiClass, type ApiConnection } from "@/lib/api";
import { SOURCES } from "@/lib/sources";

function SetupInner() {
  const [connections, setConnections] = useState<ApiConnection[]>([]);
  const [classes, setClasses] = useState<ApiClass[]>([]);
  useEffect(() => {
    Promise.all([
      api<{ connections: ApiConnection[] }>("/connections").catch(() => ({ connections: [] })),
      api<{ classes: ApiClass[] }>("/classes").catch(() => ({ classes: [] })),
    ]).then(([conn, cls]) => { setConnections(conn.connections); setClasses(cls.classes); });
  }, []);
  const bySource = new Map(connections.map((c) => [c.source, c]));
  const codingDone = bySource.has("leetcode") || bySource.has("hackerrank");
  const requiredDone = bySource.has("github") && bySource.has("linkedin") && codingDone;

  const steps = [
    { n: "01", title: "Join your teacher's class", done: classes.length > 0, href: "/classes",
      body: classes.length > 0 ? `You are in ${classes.length} class${classes.length > 1 ? "es" : ""}.` : "Paste the invite link your teacher shared." },
    { n: "02", title: "Connect GitHub", done: bySource.has("github"), href: "/connections",
      body: "Official OAuth — projects, languages and contribution evidence." },
    { n: "03", title: "Connect LinkedIn", done: bySource.has("linkedin"), href: "/connections",
      body: "Sign-in identity now; profile PDF in Phase 2." },
    { n: "04", title: "Add LeetCode or HackerRank", done: codingDone, href: "/connections",
      body: "Public username only. One is required, both is better." },
    { n: "05", title: "Add certificates", done: bySource.has("certificates"), href: "/connections",
      body: "Optional but scored — certificate details now, file upload in Phase 2." },
    { n: "06", title: "Initial sync + Analyzer", done: false, href: "/analyzer",
      body: "Starts in Phase 2–3 after ownership verification. Missing data stays labelled unavailable, never zero." },
  ];

  return (
    <div className="space-y-6">
      <PageHeader index="07" eyebrow="Guided setup" title="Set up your DEVSCOPE profile"
        sub="Required: GitHub + LinkedIn + LeetCode or HackerRank. Certificates if you have them." />
      <Card className={requiredDone ? "bg-electric border-electric" : ""}>
        <h2 className="font-semibold text-base">
          {requiredDone ? "Required sources saved ✅" : "Setup in progress"}
        </h2>
        <p className={`text-sm mt-1 ${requiredDone ? "text-white/80" : "text-muted"}`}>
          {requiredDone
            ? "All required sources are saved as pending verification. Verification and the first Analyzer run arrive in Phase 2–3."
            : `${connections.length} of ${SOURCES.length} sources saved. Finish the required ones below.`}
        </p>
      </Card>
      <ol className="space-y-2">
        {steps.map((step) => (
          <li key={step.n} className="border border-white/10 bg-charcoal/50 rounded-xl px-4 py-3.5 flex gap-3.5 items-start">
            <span aria-hidden className={`font-mono ${step.done ? "text-success" : "text-muted"}`}>
              {step.done ? "✓" : step.n}
            </span>
            <div className="min-w-0">
              <Link href={step.href} className="font-medium hover:underline underline-offset-4">{step.title} →</Link>
              <p className="text-muted text-sm mt-1">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <Card>
        <h2 className="font-semibold text-[15px]">Connection status</h2>
        <ul className="mt-4 space-y-3 text-sm">
          {SOURCES.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3">
              <span>{s.label}{s.required && <span className="text-muted"> · required</span>}</span>
              <StatusPill connection={bySource.get(s.id)} />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

export default function SetupPage() {
  return (
    <AppShell role="student">
      <SetupInner />
    </AppShell>
  );
}
