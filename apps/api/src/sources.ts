/** Phase 2 public-data source adapters + interim TS scoring.
 *
 * Locked model: NEVER student passwords/cookies, never log in as the
 * student. GitHub = public REST API by username for now (OAuth-token sync
 * later); LeetCode/HackerRank = public username only. Ownership is proven
 * with a bio code in the public profile. Failed sync keeps last-good
 * evidence; unavailable is labelled, never scored zero.
 *
 * Scoring here is an interim TS port so the web app can show a real
 * partial score; services/analyzer (Python) stays canonical in Phase 3.
 * Rubric /1000: github 300, dsa 250, consistency 150, certificates 150,
 * linkedin 100, growth 50. Missing component = excluded + renormalised.
 */

export type SyncSource = "github" | "leetcode" | "hackerrank";
export const SYNC_SOURCES: SyncSource[] = ["github", "leetcode", "hackerrank"];

export interface SourceSnapshot {
  source: SyncSource | "linkedin";
  username: string;
  fetchedAt: string;
  provenance: string; // public URL the data came from
  bio: string | null; // public bio/about text (for bio-code verify)
  stats: Record<string, unknown>;
}

export class SourceError extends Error {
  code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36";
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Accept a plain username OR a pasted profile URL and return the username.
 *  e.g. https://leetcode.com/u/virat/ -> virat,
 *  https://www.hackerrank.com/profile/virat -> virat,
 *  https://github.com/virat991v -> virat991v,
 *  https://www.linkedin.com/in/aryan-virat -> aryan-virat. */
export function parseProfileUsername(source: string, input: string): string {
  let v = (input ?? "").trim();
  if (!v) return "";
  v = v.replace(/^@/, "");
  if (/^(https?:\/\/)?(www\.)?(leetcode\.com|hackerrank\.com|github\.com|linkedin\.com)\//i.test(v) || v.includes("://")) {
    try {
      const url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
      const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
      if (!parts.length) return "";
      // /u/<name>, /profile/<name>, /in/<name> -> second segment; else first.
      v = ["u", "profile", "in"].includes(parts[0].toLowerCase()) && parts[1] ? parts[1] : parts[0];
    } catch { /* fall through with raw value; validation will reject it */ }
  }
  return v.replace(/^@/, "").split(/[?#]/)[0].replace(/\/$/, "");
}

/** Soft warning only: true when two display names share no meaningful word.
 *  Different emails/usernames across platforms are fine and never checked. */
export function namesClearlyDiffer(a?: string | null, b?: string | null): boolean {
  const tokens = (x?: string | null) => new Set(
    (x ?? "").toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter((t) => t.length >= 3));
  const ta = tokens(a), tb = tokens(b);
  if (!ta.size || !tb.size) return false;
  return ![...ta].some((t) => tb.has(t));
}

// ---------------- LeetCode (public GraphQL) ----------------
export async function fetchLeetCode(username: string): Promise<SourceSnapshot> {
  const query = `query($u:String!){matchedUser(username:$u){
    username profile{ranking reputation aboutMe}
    submitStatsGlobal{acSubmissionNum{difficulty count submissions}}
    languageProblemCount{languageName problemsSolved}
    tagProblemCounts{advanced{tagName problemsSolved} intermediate{tagName problemsSolved} fundamental{tagName problemsSolved}}
    userCalendar{streak totalActiveDays}}}`;
  // Referer header is required — without it LeetCode returns 403 CSRF
  // (verified live 2026-12-25).
  const res = await fetch("https://leetcode.com/graphql", {
    method: "POST",
    headers: { "content-type": "application/json", "user-agent": UA, referer: `https://leetcode.com/${username}/` },
    body: JSON.stringify({ query, variables: { u: username } }),
  });
  if (!res.ok) throw new SourceError("source_unavailable", `LeetCode returned HTTP ${res.status}. Try again later.`);
  const data = await res.json() as any;
  const u = data?.data?.matchedUser;
  if (!u) throw new SourceError("profile_not_found", `No public LeetCode profile found for "${username}". Check the username and that the profile is public.`);
  const byDiff: Record<string, number> = {};
  for (const row of u.submitStatsGlobal?.acSubmissionNum ?? []) byDiff[row.difficulty] = num(row.count);
  const tags = [...(u.tagProblemCounts?.advanced ?? []), ...(u.tagProblemCounts?.intermediate ?? []), ...(u.tagProblemCounts?.fundamental ?? [])]
    .map((t: any) => ({ tag: t.tagName, solved: num(t.problemsSolved) }))
    .sort((a, b) => b.solved - a.solved).slice(0, 12);
  return {
    source: "leetcode", username: u.username, fetchedAt: new Date().toISOString(),
    provenance: `https://leetcode.com/${u.username}/`,
    bio: u.profile?.aboutMe ?? null,
    stats: {
      solvedTotal: byDiff.All ?? 0, solvedEasy: byDiff.Easy ?? 0,
      solvedMedium: byDiff.Medium ?? 0, solvedHard: byDiff.Hard ?? 0,
      ranking: u.profile?.ranking ?? null, reputation: u.profile?.reputation ?? null,
      streak: u.userCalendar?.streak ?? null, totalActiveDays: u.userCalendar?.totalActiveDays ?? null,
      languages: (u.languageProblemCount ?? []).map((l: any) => ({ language: l.languageName, solved: num(l.problemsSolved) }))
        .sort((a: any, b: any) => b.solved - a.solved),
      topTags: tags,
    },
  };
}

// ---------------- HackerRank (public REST) ----------------
// Verified live 2026-12-25: /rest/hackers/{u}/badges,
// /rest/hackers/{u}/scores_elo, /rest/contests/master/hackers/{u}/profile
// (short_bio + jobs_headline carry the public bio text).
export async function fetchHackerRank(username: string): Promise<SourceSnapshot> {
  const base = "https://www.hackerrank.com";
  const headers = { "user-agent": UA, accept: "application/json" };
  const [badgesRes, scoresRes, profileRes] = await Promise.all([
    fetch(`${base}/rest/hackers/${encodeURIComponent(username)}/badges`, { headers }),
    fetch(`${base}/rest/hackers/${encodeURIComponent(username)}/scores_elo`, { headers }),
    fetch(`${base}/rest/contests/master/hackers/${encodeURIComponent(username)}/profile`, { headers }),
  ]);
  if (badgesRes.status === 404 && profileRes.status === 404)
    throw new SourceError("profile_not_found", `No public HackerRank profile found for "${username}". Check the username; profiles with no activity/badges are not public.`);
  if (!badgesRes.ok && !profileRes.ok)
    throw new SourceError("source_unavailable", `HackerRank returned HTTP ${badgesRes.status}. Try again later.`);
  const badges = badgesRes.ok ? ((await badgesRes.json()) as any)?.models ?? [] : [];
  const scores = scoresRes.ok ? await scoresRes.json() as any[] : [];
  const profile = profileRes.ok ? ((await profileRes.json()) as any)?.model ?? {} : {};
  const badgeList = (Array.isArray(badges) ? badges : []).map((b: any) => ({
    name: b.badge_name, stars: num(b.stars), solved: num(b.solved),
    totalChallenges: num(b.total_challenges), currentPoints: num(b.current_points),
    rank: b.hacker_rank ?? null,
  })).sort((a: any, b: any) => b.stars - a.stars || b.solved - a.solved);
  const tracks = (Array.isArray(scores) ? scores : [])
    .filter((t: any) => num(t?.practice?.score) > 0 || num(t?.contest?.score) > 0)
    .map((t: any) => ({
      name: t.name, practiceScore: num(t.practice?.score), practiceRank: t.practice?.rank ?? null,
      contestScore: num(t.contest?.score), contestRank: t.contest?.rank ?? null,
    })).sort((a: any, b: any) => b.practiceScore - a.practiceScore).slice(0, 10);
  const ps = badgeList.find((b: any) => /problem solving/i.test(b.name ?? ""));
  return {
    source: "hackerrank", username, fetchedAt: new Date().toISOString(),
    provenance: `https://www.hackerrank.com/profile/${username}`,
    bio: [profile.short_bio, profile.jobs_headline].filter(Boolean).join("\n") || null,
    stats: {
      badges: badgeList,
      totalStars: badgeList.reduce((s: number, b: any) => s + b.stars, 0),
      problemSolvingSolved: ps?.solved ?? null,
      totalSolvedAcrossBadges: badgeList.reduce((s: number, b: any) => s + b.solved, 0),
      tracks, name: profile.name ?? null, country: profile.country ?? null,
      githubUrl: profile.github_url || null,
    },
  };
}

// ---------------- GitHub (public REST by username) ----------------
// Unauthenticated limit is 60 req/hr per IP; set optional GITHUB_TOKEN
// secret (server-side, app-owned) to raise it. OAuth-token sync later.
export async function fetchGitHub(username: string, token?: string): Promise<SourceSnapshot> {
  const headers: Record<string, string> = {
    accept: "application/vnd.github+json", "user-agent": "devscope-api",
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  };
  const userRes = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers });
  if (userRes.status === 404) throw new SourceError("profile_not_found", `No GitHub user found for "${username}".`);
  if (userRes.status === 403) throw new SourceError("rate_limited", "GitHub public API rate limit hit. Try again in a few minutes.");
  if (!userRes.ok) throw new SourceError("source_unavailable", `GitHub returned HTTP ${userRes.status}. Try again later.`);
  const user = await userRes.json() as any;
  const reposRes = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`, { headers });
  const repos = reposRes.ok ? await reposRes.json() as any[] : [];
  const own = (Array.isArray(repos) ? repos : []).filter((r) => !r.fork);
  const languages: Record<string, number> = {};
  for (const r of own) if (r.language) languages[r.language] = (languages[r.language] ?? 0) + 1;
  const cutoff = Date.now() - 90 * 24 * 3600 * 1000;
  const recent = own.filter((r) => r.pushed_at && Date.parse(r.pushed_at) > cutoff);
  return {
    source: "github", username: user.login, fetchedAt: new Date().toISOString(),
    provenance: `https://github.com/${user.login}`,
    bio: user.bio ?? null,
    stats: {
      name: user.name ?? null, publicRepos: num(user.public_repos),
      followers: num(user.followers), following: num(user.following),
      ownReposSampled: own.length,
      totalStars: own.reduce((s, r) => s + num(r.stargazers_count), 0),
      totalForks: own.reduce((s, r) => s + num(r.forks_count), 0),
      languages: Object.entries(languages).map(([language, repos]) => ({ language, repos })).sort((a, b) => b.repos - a.repos),
      recentRepos90d: recent.length,
      describedRepos: own.filter((r) => r.description).length,
      topRepos: [...own].sort((a, b) => num(b.stargazers_count) - num(a.stargazers_count) || Date.parse(b.pushed_at ?? 0) - Date.parse(a.pushed_at ?? 0))
        .slice(0, 8).map((r) => ({
          name: r.name, description: r.description ?? null, language: r.language ?? null,
          stars: num(r.stargazers_count), forks: num(r.forks_count),
          pushedAt: r.pushed_at ?? null, url: r.html_url,
        })),
    },
  };
}

export async function fetchSource(source: SyncSource, username: string, githubToken?: string): Promise<SourceSnapshot> {
  try {
    return source === "leetcode" ? await fetchLeetCode(username)
      : source === "hackerrank" ? await fetchHackerRank(username)
      : await fetchGitHub(username, githubToken);
  } catch (e) {
    if (e instanceof SourceError) throw e;
    throw new SourceError("source_unavailable", `Could not reach ${source} right now. Your previous data is kept — try again in a few minutes.`);
  }
}

// ---------------- Interim scoring (TS port; Python canonical later) ----------------
export interface ScoreComponent {
  component: string; label: string; weight: number;
  fraction: number | null; points: number | null;
  status: "scored" | "unavailable"; detail: string;
}
export interface ScoreResult {
  rubricVersion: string; total: number | null; availableWeight: number;
  components: ScoreComponent[]; note: string;
}

/** Fractions per component from latest snapshots; null = unavailable.
 *  Formulas (v1, deliberately simple + documented):
 *  - github: 0.40*min(ownRepos/10,1) + 0.20*min(languages/5,1)
 *            + 0.15*min(stars/50,1) + 0.15*min(recent90d/5,1)
 *            + 0.10*describedRatio
 *  - dsa: LeetCode 0.7*min((easy+2*med+4*hard)/400,1)+0.3*min(total/300,1);
 *         HackerRank 0.7*min(psSolved/200,1)+0.3*min(totalStars/25,1);
 *         both present -> average of the two fractions.
 *  - consistency: weighted mean of available signals only —
 *         LC streak min(streak/30,1) w0.4, LC activeDays min(days/100,1) w0.3,
 *         GitHub recent min(recent90d/5,1) w0.3.
 *  - certificates/linkedin/growth: unavailable until those pipelines land
 *    (growth needs snapshot history) — excluded, never zero. */
export function computeScore(snaps: Partial<Record<SyncSource, SourceSnapshot>>, linkedin?: SourceSnapshot | null): ScoreResult {
  const gh = snaps.github?.stats, lc = snaps.leetcode?.stats, hr = snaps.hackerrank?.stats;
  const fractions: Record<string, { fraction: number | null; detail: string }> = {};

  fractions.github = gh ? {
    fraction: clamp01(
      0.4 * Math.min(num(gh.ownReposSampled) / 10, 1) +
      0.2 * Math.min(((gh.languages as unknown[]) ?? []).length / 5, 1) +
      0.15 * Math.min(num(gh.totalStars) / 50, 1) +
      0.15 * Math.min(num(gh.recentRepos90d) / 5, 1) +
      0.1 * (num(gh.ownReposSampled) ? num(gh.describedRepos) / num(gh.ownReposSampled) : 0)),
    detail: `${num(gh.ownReposSampled)} own repos, ${((gh.languages as unknown[]) ?? []).length} languages, ${num(gh.totalStars)} stars`,
  } : { fraction: null, detail: "GitHub not synced yet" };

  const dsaParts: number[] = [];
  if (lc) dsaParts.push(clamp01(0.7 * Math.min((num(lc.solvedEasy) + 2 * num(lc.solvedMedium) + 4 * num(lc.solvedHard)) / 400, 1) + 0.3 * Math.min(num(lc.solvedTotal) / 300, 1)));
  if (hr) dsaParts.push(clamp01(0.7 * Math.min(num(hr.problemSolvingSolved ?? hr.totalSolvedAcrossBadges) / 200, 1) + 0.3 * Math.min(num(hr.totalStars) / 25, 1)));
  fractions.dsa = dsaParts.length ? {
    fraction: dsaParts.reduce((a, b) => a + b, 0) / dsaParts.length,
    detail: [lc && `LeetCode ${num(lc.solvedTotal)} solved`, hr && `HackerRank ${num(hr.problemSolvingSolved ?? hr.totalSolvedAcrossBadges)} problem-solving solved, ${num(hr.totalStars)} stars`].filter(Boolean).join(" · "),
  } : { fraction: null, detail: "LeetCode/HackerRank not synced yet" };

  const signals: { v: number; w: number }[] = [];
  if (lc && lc.streak != null) signals.push({ v: Math.min(num(lc.streak) / 30, 1), w: 0.4 });
  if (lc && lc.totalActiveDays != null) signals.push({ v: Math.min(num(lc.totalActiveDays) / 100, 1), w: 0.3 });
  if (gh) signals.push({ v: Math.min(num(gh.recentRepos90d) / 5, 1), w: 0.3 });
  fractions.consistency = signals.length ? {
    fraction: clamp01(signals.reduce((s, x) => s + x.v * x.w, 0) / signals.reduce((s, x) => s + x.w, 0)),
    detail: [lc?.streak != null && `LeetCode streak ${num(lc.streak)}d`, lc?.totalActiveDays != null && `${num(lc.totalActiveDays)} active days`, gh && `${num(gh.recentRepos90d)} repos pushed in 90d`].filter(Boolean).join(" · "),
  } : { fraction: null, detail: "No activity signals synced yet" };

  fractions.certificates = { fraction: null, detail: "Certificate upload/analysis not live yet (R2 pending)" };
  fractions.linkedin = { fraction: null, detail: linkedin
    ? "LinkedIn identity verified — score needs your profile PDF (Phase 2b), so this stays unavailable, not zero"
    : "LinkedIn not connected yet" };
  fractions.growth = { fraction: null, detail: "Needs sync history over time" };

  const weights: [string, string, number][] = [
    ["github", "GitHub projects & code", 300], ["dsa", "DSA — LeetCode / HackerRank", 250],
    ["consistency", "Consistency & activity", 150], ["certificates", "Certificates", 150],
    ["linkedin", "LinkedIn / profile", 100], ["growth", "Growth trend", 50],
  ];
  let availableWeight = 0, earned = 0;
  const components = weights.map(([component, label, weight]) => {
    const f = fractions[component];
    if (f.fraction == null)
      return { component, label, weight, fraction: null, points: null, status: "unavailable" as const, detail: f.detail };
    availableWeight += weight; earned += weight * f.fraction;
    return { component, label, weight, fraction: Math.round(f.fraction * 1000) / 1000, points: Math.round(weight * f.fraction * 10) / 10, status: "scored" as const, detail: f.detail };
  });
  return {
    rubricVersion: "v1-balanced-ts-interim",
    total: availableWeight ? Math.round((earned / availableWeight) * 1000) : null,
    availableWeight, components,
    note: "Partial score: only synced sources count. Unavailable components are excluded and the rest renormalised — missing is never scored as zero.",
  };
}
