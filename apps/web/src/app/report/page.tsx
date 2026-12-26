"use client";
import AppShell from "@/components/AppShell";
import { PageHeader, Card, EmptyState } from "@/components/AppUI";

export default function ReportPage() {
  return (
    <AppShell role="student">
      <div className="space-y-6">
        <PageHeader index="03" eyebrow="Progress report" title="Your progress, over time"
          sub="Platform breakdown, solved history, strengths, gaps and trends — built from stored snapshots of your real evidence." />
        <Card>
          <EmptyState
            title="No report yet"
            body="Your first progress report is generated after the Analyzer processes your connected sources (Phase 3–4). Connect GitHub, a coding platform and LinkedIn first — until then there is no history to report, and nothing is shown as zero."
            ctaHref="/connections" ctaLabel="Connect sources" />
        </Card>
        <Card>
          <h2 className="font-semibold text-[15px]">What your report will contain</h2>
          <ul className="mt-4 space-y-3 text-sm text-muted">
            {[
              ["01 / Platform breakdown", "GitHub, LeetCode/HackerRank, LinkedIn and certificates — platform scores shown separately from your DEVSCOPE score."],
              ["02 / Solved history & trends", "Problems solved over time, streaks and topic growth from stored snapshots."],
              ["03 / Strengths & gaps", "Evidence-backed strengths and the topics to work on next."],
              ["04 / Score history", "How your DEVSCOPE score /1000 changes as new evidence arrives."],
            ].map(([t, b]) => (
              <li key={t} className="border-b border-white/5 pb-3">
                <p className="eyebrow">{t}</p>
                <p className="mt-1">{b}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </AppShell>
  );
}
