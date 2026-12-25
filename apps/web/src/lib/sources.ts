import type { SourceId } from "./api";

export interface SourceMeta {
  id: SourceId;
  label: string;
  marker: string; // small source marker text
  blurb: string;
  analyzerEmpty: string;
  required: boolean;
}

export const SOURCES: SourceMeta[] = [
  { id: "github", label: "GitHub", marker: "GH", required: true,
    blurb: "One click: log in on GitHub and you are connected and verified. Different email than DEVSCOPE? No problem.",
    analyzerEmpty: "No GitHub evidence yet. Connect GitHub so the Analyzer can read your repositories, languages and contributions." },
  { id: "leetcode", label: "LeetCode", marker: "LC", required: false,
    blurb: "Paste your profile link. We read only public stats — never your password.",
    analyzerEmpty: "No LeetCode evidence yet. Add your public username; ownership is verified with a code in your public profile." },
  { id: "hackerrank", label: "HackerRank", marker: "HR", required: false,
    blurb: "Paste your profile link. We read only public badges and scores — never your password.",
    analyzerEmpty: "No HackerRank evidence yet. Add your public username; ownership is verified with a code in your public profile." },
  { id: "linkedin", label: "LinkedIn", marker: "in", required: true,
    blurb: "One click: log in on LinkedIn and you are connected and verified. Different email? No problem. Add your profile PDF for richer data.",
    analyzerEmpty: "No LinkedIn evidence yet. Sign in with LinkedIn and upload your profile PDF so the Analyzer can use it." },
  { id: "certificates", label: "Certificates", marker: "CT", required: false,
    blurb: "Upload certificates; DEVSCOPE extracts and classifies them. Extraction shows what a certificate says — it is not proof of authenticity.",
    analyzerEmpty: "No certificates yet. Add certificate details so the Analyzer can classify them and assess relevance." },
];

export const sourceMeta = (id: SourceId): SourceMeta => SOURCES.find((s) => s.id === id)!;

/** Balanced rubric /1000 (PLAN.md decision 7). Missing source = excluded
 *  and renormalised, labelled unavailable — never scored zero. */
export const RUBRIC = [
  { label: "GitHub projects & code", points: 300, source: "github" as SourceId },
  { label: "DSA — LeetCode / HackerRank", points: 250, source: "leetcode" as SourceId },
  { label: "Consistency & activity", points: 150, source: null },
  { label: "Certificates", points: 150, source: "certificates" as SourceId },
  { label: "LinkedIn / profile", points: 100, source: "linkedin" as SourceId },
  { label: "Growth trend", points: 50, source: null },
];

/** Accept a plain username OR a pasted profile URL (mirrors API parser). */
export function parseProfileUsername(source: SourceId, input: string): string {
  let v = (input ?? "").trim().replace(/^@/, "");
  if (!v) return "";
  if (/^(https?:\/\/)?(www\.)?(leetcode\.com|hackerrank\.com|github\.com|linkedin\.com)\//i.test(v) || v.includes("://")) {
    try {
      const url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
      const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
      if (!parts.length) return "";
      v = ["u", "profile", "in"].includes(parts[0].toLowerCase()) && parts[1] ? parts[1] : parts[0];
    } catch { /* validation will reject */ }
  }
  return v.replace(/^@/, "").split(/[?#]/)[0].replace(/\/$/, "");
}

/** Where the student pastes the bio code (opens in a new tab on Connect). */
export const PROFILE_EDIT_URL: Partial<Record<SourceId, string>> = {
  leetcode: "https://leetcode.com/profile/",
  hackerrank: "https://www.hackerrank.com/settings/profile",
};
