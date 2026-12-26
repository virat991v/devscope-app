"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { PageHeader, Card, EmptyState, StatusPill } from "@/components/AppUI";
import { api, type AnalyzerData, type ApiConnection, type SourceId } from "@/lib/api";
import { ScoreBreakdown, SourceStats } from "@/components/AnalyzerSummary";
import { SOURCES, sourceMeta } from "@/lib/sources";

function AnalyzerInner() {
  const [tab, setTab] = useState<SourceId>("github");
  const [connections, setConnections] = useState<ApiConnection[]>([]);
  const [analyzer, setAnalyzer] = useState<AnalyzerData | null>(null);
  useEffect(() => {
    api<{ connections: ApiConnection[] }>("/connections")
      .then((r) => setConnections(r.connections))
      .catch(() => {});
    api<AnalyzerData>("/analyzer/me").then(setAnalyzer).catch(() => {});
  }, []);
  const bySource = new Map(connections.map((c) => [c.source, c]));
  const meta = sourceMeta(tab);
  const conn = bySource.get(tab);

  return (
    <div className="space-y-6">
      <PageHeader index="02" eyebrow="Analyzer" title="Evidence, source by source"
        sub="Every claim traces to source evidence with a date. Unavailable data is labelled unavailable — missing is never scored as zero." />

      <Card>
        <h2 className="font-semibold text-[15px]">DEVSCOPE score rubric — /1000</h2>
        <p className="text-muted text-sm mt-1">
          Partial score from your synced sources. A missing source is excluded
          and the rest renormalised — it never counts as 0.
        </p>
        <div className="mt-5">
          {analyzer ? <ScoreBreakdown data={analyzer} />
            : <p className="text-muted text-sm">Loading score… (connect + sync a source to get your first partial score)</p>}
        </div>
      </Card>

      <div>
        <div role="tablist" aria-label="Sources" className="inline-flex max-w-full flex-wrap gap-1 rounded-lg border border-white/10 bg-white/5 p-1">
          {SOURCES.map((s) => (
            <button key={s.id} role="tab" aria-selected={tab === s.id} onClick={() => setTab(s.id)}
              className={`h-9 rounded-md px-3.5 text-sm transition-colors ${
                tab === s.id ? "bg-electric text-white font-medium" : "text-muted hover:bg-white/5 hover:text-white"}`}>
              {s.label}
            </button>
          ))}
        </div>

        <Card className="mt-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 className="font-semibold text-base">
              <span className="font-mono text-muted mr-2">{meta.marker}</span>{meta.label}
            </h2>
            <StatusPill connection={conn} />
          </div>
          {(() => {
            const snap = analyzer?.sources.find((x) => x.source === tab)?.snapshot;
            return snap ? (
              <div>
                <p className="text-sm mt-3">Connected as <span className="font-mono">{snap.username}</span></p>
                <SourceStats snapshot={snap} />
                <Link href="/connections" className="inline-block mt-4 text-sm underline underline-offset-4">Sync again / manage →</Link>
              </div>
            ) : null;
          })()}
          {conn && !analyzer?.sources.find((x) => x.source === tab)?.snapshot ? (
            <div className="mt-3">
              <p className="text-sm">
                Connected as <span className="font-mono">{conn.external_username}</span>
                <span className="text-muted"> — not synced yet, so this source is labelled unavailable, not zero. Go to Connections and click Sync now.</span>
              </p>
              <Link href="/connections" className="inline-block mt-4 text-sm underline underline-offset-4">Sync this source →</Link>
            </div>
          ) : !conn ? (
            <div className="mt-3">
              <EmptyState title={`${meta.label}: unavailable`} body={meta.analyzerEmpty}
                ctaHref="/connections" ctaLabel={`Connect ${meta.label}`} />
            </div>
          ) : null}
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
