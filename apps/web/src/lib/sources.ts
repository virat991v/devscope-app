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
    blurb: "Projects, languages, code-quality evidence and your actual contribution. Connected with official GitHub OAuth — never your password.",
    analyzerEmpty: "No GitHub evidence yet. Connect GitHub so the Analyzer can read your repositories, languages and contributions." },
  { id: "leetcode", label: "LeetCode", marker: "LC", required: false,
    blurb: "Solved problems, streaks, topics and languages from your public profile. Public username only — never your password.",
    analyzerEmpty: "No LeetCode evidence yet. Add your public username; ownership is verified with a code in your public profile." },
  { id: "hackerrank", label: "HackerRank", marker: "HR", required: false,
    blurb: "Tasks, languages, imported scores and progress from your public profile. Public username only — never your password.",
    analyzerEmpty: "No HackerRank evidence yet. Add your public username; ownership is verified with a code in your public profile." },
  { id: "linkedin", label: "LinkedIn", marker: "in", required: true,
    blurb: "Sign In with LinkedIn for identity, plus your uploaded profile PDF for richer data. No scraping, never your password.",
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
