"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { PageHeader, Card, EmptyState, StatusPill } from "@/components/AppUI";
import { api, type ApiConnection, type SourceId } from "@/lib/api";
import { SOURCES, RUBRIC, sourceMeta } from "@/lib/sources";

function AnalyzerInner() {
  const [tab, setTab] = useState<SourceId>("github");
  const [connections, setConnections] = useState<ApiConnection[]>([]);
  useEffect(() => {
    api<{ connections: ApiConnection[] }>("/connections")
      .then((r) => setConnections(r.connections))
      .catch(() => {});
  }, []);
  const bySource = new Map(connections.map((c) => [c.source, c]));
  const meta = sourceMeta(tab);
  const conn = bySource.get(tab);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Analyzer" title="Evidence, source by source"
        sub="Every claim traces to source evidence with a date. Unavailable data is labelled unavailable — missing is never scored as zero." />

      <Card>
        <h2 className="font-bold">DEVSCOPE score rubric — /1000</h2>
        <p className="text-muted text-sm mt-1">
          No score yet: the Analyzer runs in Phase 3 once your sources are
          connected and verified. A missing source is excluded and the rest
          renormalised — it never counts as 0.
        </p>
        <ul className="mt-5 space-y-3 text-sm">
          {RUBRIC.map((r) => (
            <li key={r.label} className="flex items-center justify-between gap-4 border-b border-white/5 pb-3">
              <span>{r.label}</span>
              <span className="font-mono text-muted">{r.points} pts · unavailable</span>
            </li>
          ))}
        </ul>
        <p className="font-mono text-sm mt-4">Total: — / 1000 <span className="text-muted">(no evidence yet)</span></p>
      </Card>

      <div>
        <div role="tablist" aria-label="Sources" className="flex gap-2 flex-wrap">
          {SOURCES.map((s) => (
            <button key={s.id} role="tab" aria-selected={tab === s.id} onClick={() => setTab(s.id)}
              className={`rounded-full px-5 py-2.5 min-h-[40px] border text-sm transition-colors ${
                tab === s.id ? "bg-electric border-electric text-white" : "border-white/10 bg-charcoal text-muted hover:text-white"}`}>
              {s.label}
            </button>
          ))}
        </div>

        <Card className="mt-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 className="font-bold text-lg">
              <span className="font-mono text-muted mr-2">{meta.marker}</span>{meta.label}
            </h2>
            <StatusPill connection={conn} />
          </div>
          {conn ? (
            <div className="mt-3">
              <p className="text-sm">
                Connected as <span className="font-mono">{conn.external_username}</span>
                {conn.verification_status === "pending" && (
                  <span className="text-muted"> — waiting for verification. Analysis starts after verification (Phase 2–3); no evidence has been captured yet, so this source is labelled unavailable, not zero.</span>
                )}
              </p>
              <Link href="/connections" className="inline-block mt-4 text-sm underline underline-offset-4">Manage this connection →</Link>
            </div>
          ) : (
            <div className="mt-3">
              <EmptyState title={`${meta.label}: unavailable`} body={meta.analyzerEmpty}
                ctaHref="/connections" ctaLabel={`Connect ${meta.label}`} />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function AnalyzerPage() {
  return (
    <AppShell role="student">
      <AnalyzerInner />
    </AppShell>
  );
}
