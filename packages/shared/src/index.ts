export type Role = "student" | "teacher";
export type Source = "github" | "leetcode" | "hackerrank" | "linkedin" | "certificates";

export interface User {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  createdAt: string;
}

export interface ClassRoom {
  id: string;
  name: string;
  createdBy: string; // teacher user id
  createdAt: string;
}

export interface Evidence {
  id: string;
  studentId: string;
  source: Source;
  kind: string; // e.g. "repository", "solved_snapshot", "certificate"
  payload: Record<string, unknown>;
  provenance: string; // how/where this was captured
  capturedAt: string; // ISO date
}

/** Balanced rubric v1 (PLAN.md). Weights sum to 1000. */
export const RUBRIC_WEIGHTS = {
  github: 300,
  dsa: 250,
  consistency: 150,
  certificates: 150,
  linkedin: 100,
  growth: 50,
} as const;
export type RubricComponent = keyof typeof RUBRIC_WEIGHTS;

export interface ScoreComponent {
  component: RubricComponent;
  weight: number;
  /** 0..1 fraction earned, or null when source unavailable (never zero). */
  fraction: number | null;
  points: number | null;
  status: "scored" | "unavailable";
}

export interface ScoreBreakdown {
  rubricVersion: string;
  /** Renormalised over available components only. */
  total: number;
  maxPossible: 1000;
  availableWeight: number;
  components: ScoreComponent[];
}
