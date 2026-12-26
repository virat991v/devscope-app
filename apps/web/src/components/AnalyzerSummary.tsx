"use client";
import type { AnalyzerData, SourceSnapshot } from "@/lib/api";
import { sourceMeta } from "@/lib/sources";

/** Real synced stats per source + partial score breakdown.
 *  Shared by student Analyzer/dashboard and teacher student profile.
 *  Unavailable is labelled — missing is never shown as zero. */

export function ScoreBreakdown({ data }: { data: AnalyzerData }) {
  const { score } = data;
  return (
    <div>
      <div className="flex items-end gap-4 flex-wrap">
        <p className="font-mono text-5xl md:text-6xl font-bold leading-none tracking-tight">
          {score.total != null ? score.total : "—"}
          <span className="text-xl text-muted"> / 1000</span>
        </p>
        <p className="text-muted text-sm pb-1.5">
          {score.total != null
            ? <>based on {score.availableWeight}/1000 available weight<br />missing sources excluded, never zero</>
            : "no synced evidence yet — connect + sync a source"}
        </p>
      </div>
      <div aria-hidden className="h-2 rounded-full bg-white/10 mt-5 overflow-hidden">
        <div className="ds-bar h-full rounded-full bg-electric" style={{ width: `${score.total != null ? Math.min(100, score.total / 10) : 0}%` }} />
      </div>
      <ul className="mt-5 space-y-3 text-sm">
        {score.components.map((c) => (
          <li key={c.component} className="border-b border-white/5 pb-3">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <span>{c.label}</span>
              <span className="font-mono text-muted">
                {c.status === "scored" ? `${c.points} / ${c.weight} pts` : `${c.weight} pts · unavailable`}
              </span>
            </div>
            <div aria-hidden className="h-1.5 rounded-full bg-white/10 mt-2.5 overflow-hidden">
              <div className="ds-bar h-full rounded-full bg-electric" style={{ width: `${c.status === "scored" && c.points != null ? Math.min(100, (c.points / c.weight) * 100) : 0}%` }} />
            </div>
            <p className="text-muted text-xs mt-2">{c.detail}</p>
          </li>
        ))}
      </ul>
      <p className="text-muted text-xs mt-4">{score.note}</p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="bg-ink/70 border border-white/10 rounded-xl px-4 py-3">
      <p className="eyebrow">{`// ${label}`}</p>
      <p className="font-mono text-xl font-bold mt-1">{value}</p>
    </div>
  );
}

export function SourceStats({ snapshot }: { snapshot: SourceSnapshot }) {
  const s = snapshot.stats;
  return (
    <div className="mt-4 space-y-4">
      <p className="text-muted text-xs">
        Source: <a href={snapshot.provenance} target="_blank" rel="noreferrer" className="underline underline-offset-4">{snapshot.provenance}</a>
        {" "}· fetched {new Date(snapshot.fetchedAt).toLocaleString()}
      </p>
      {snapshot.source === "leetcode" && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat label="Solved" value={s.solvedTotal} />
            <Stat label="Easy / Med / Hard" value={`${s.solvedEasy} / ${s.solvedMedium} / ${s.solvedHard}`} />
            <Stat label="Streak" value={s.streak != null ? `${s.streak}d` : "unavailable"} />
            <Stat label="Active days" value={s.totalActiveDays ?? "unavailable"} />
          </div>
          {!!s.languages?.length && <p className="text-sm"><span className="text-muted">Languages:</span> {s.languages.map((l: any) => `${l.language} (${l.solved})`).join(" · ")}</p>}
          {!!s.topTags?.length && <p className="text-sm"><span className="text-muted">Top topics:</span> {s.topTags.slice(0, 8).map((t: any) => `${t.tag} (${t.solved})`).join(" · ")}</p>}
          {s.ranking != null && <p className="text-sm text-muted">LeetCode ranking #{s.ranking} (platform score, shown separately from DEVSCOPE score)</p>}
        </>
      )}
      {snapshot.source === "hackerrank" && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat label="Problem-solving solved" value={s.problemSolvingSolved ?? "unavailable"} />
            <Stat label="Total stars" value={s.totalStars} />
            <Stat label="Badges" value={s.badges?.length ?? 0} />
            <Stat label="Solved (all badges)" value={s.totalSolvedAcrossBadges} />
          </div>
          {!!s.badges?.length && (
            <ul className="text-sm space-y-1">
              {s.badges.slice(0, 8).map((b: any) => (
                <li key={b.name} className="flex justify-between gap-4 flex-wrap">
                  <span>{b.name}</span>
                  <span className="font-mono text-muted">{b.stars}★ · {b.solved} solved{b.rank ? ` · rank ${b.rank}` : ""}</span>
                </li>
              ))}
            </ul>
          )}
          {!!s.tracks?.length && <p className="text-sm"><span className="text-muted">Tracks:</span> {s.tracks.slice(0, 5).map((t: any) => `${t.name} ${Math.round(t.practiceScore)}`).join(" · ")}</p>}
        </>
      )}
      {snapshot.source === "github" && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat label="Public repos" value={s.publicRepos} />
            <Stat label="Stars" value={s.totalStars} />
            <Stat label="Pushed (90d)" value={s.recentRepos90d} />
            <Stat label="Followers" value={s.followers} />
          </div>
          {!!s.languages?.length && <p className="text-sm"><span className="text-muted">Languages:</span> {s.languages.map((l: any) => `${l.language} (${l.repos} repos)`).join(" · ")}</p>}
          {!!s.topRepos?.length && (
            <ul className="text-sm space-y-2">
              {s.topRepos.map((r: any) => (
                <li key={r.name}>
                  <a href={r.url} target="_blank" rel="noreferrer" className="font-medium hover:text-electric">{r.name}</a>
                  <span className="font-mono text-muted"> · {r.language ?? "—"} · {r.stars}★</span>
                  {r.description && <span className="text-muted"> — {r.description}</span>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {snapshot.source === "linkedin" && (
        <div className="text-sm space-y-2">
          <p><span className="text-muted">Identity verified:</span> {s.name ?? snapshot.username}
            {s.email && <span className="text-muted"> · {s.email}</span>}</p>
          <p className="text-muted">
            Headline: unavailable from Sign In with LinkedIn — upload the profile PDF
            (Phase 2b) for richer data. LinkedIn score stays unavailable, not zero, until then.
          </p>
        </div>
      )}
    </div>
  );
}

export function SourceSummaryList({ data }: { data: AnalyzerData }) {
  return (
    <div className="space-y-5">
      {data.sources.map(({ source, status, snapshot }) => (
        <div key={source} className="border-b border-white/5 pb-5 last:border-0 last:pb-0">
          <h3 className="font-semibold text-[15px]">
            <span className="font-mono text-muted mr-2">{sourceMeta(source).marker}</span>
            {sourceMeta(source).label}
            <span className="font-mono text-xs text-muted ml-3 uppercase tracking-wider">
              {status === "synced" ? "synced" : "unavailable"}
            </span>
          </h3>
          {snapshot ? <SourceStats snapshot={snapshot} />
            : <p className="text-muted text-sm mt-2">No synced evidence yet — labelled unavailable, not zero.</p>}
        </div>
      ))}
    </div>
  );
}
