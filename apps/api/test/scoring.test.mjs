import test from "node:test";
import assert from "node:assert/strict";
import { computeScore, parseProfileUsername, namesClearlyDiffer } from "../src/sources.ts";

const snap = (source, stats) => ({ source, username: "x", fetchedAt: "2026-12-25T00:00:00Z", provenance: "https://example.com", bio: null, stats });

test("no evidence -> total null, all unavailable, never zero-scored", () => {
  const r = computeScore({});
  assert.equal(r.total, null);
  assert.equal(r.availableWeight, 0);
  assert.ok(r.components.every((c) => c.status === "unavailable" && c.points === null));
});

test("github only -> renormalised over github+consistency weight", () => {
  const r = computeScore({ github: snap("github", {
    ownReposSampled: 10, languages: [{}, {}, {}, {}, {}], totalStars: 50,
    recentRepos90d: 5, describedRepos: 10 }) });
  const gh = r.components.find((c) => c.component === "github");
  assert.equal(gh.fraction, 1);
  assert.equal(r.availableWeight, 450); // 300 github + 150 consistency
  assert.equal(r.total, 1000);
  assert.equal(r.components.find((c) => c.component === "dsa").status, "unavailable");
});

test("leetcode dsa + consistency fractions", () => {
  const r = computeScore({ leetcode: snap("leetcode", {
    solvedTotal: 150, solvedEasy: 50, solvedMedium: 50, solvedHard: 25,
    streak: 15, totalActiveDays: 50 }) });
  const dsa = r.components.find((c) => c.component === "dsa");
  // 0.7*min((50+100+100)/400,1)+0.3*min(150/300,1)=0.7*0.625+0.15=0.5875
  assert.ok(Math.abs(dsa.fraction - 0.588) < 0.001);
  const cons = r.components.find((c) => c.component === "consistency");
  assert.equal(cons.fraction, 0.5); // streak 15/30, active 50/100
  assert.equal(r.availableWeight, 400);
});

test("both DSA sources average; certificates/linkedin/growth unavailable", () => {
  const r = computeScore({
    leetcode: snap("leetcode", { solvedTotal: 300, solvedEasy: 100, solvedMedium: 100, solvedHard: 50, streak: null, totalActiveDays: null }),
    hackerrank: snap("hackerrank", { problemSolvingSolved: 0, totalStars: 0 }),
  });
  const dsa = r.components.find((c) => c.component === "dsa");
  assert.ok(dsa.fraction > 0 && dsa.fraction < 1);
  for (const c of ["certificates", "linkedin", "growth"])
    assert.equal(r.components.find((x) => x.component === c).points, null);
});

test("profile URL or username parsing (all platforms)", () => {
  assert.equal(parseProfileUsername("leetcode", "https://leetcode.com/u/virat_99/"), "virat_99");
  assert.equal(parseProfileUsername("leetcode", "leetcode.com/virat_99"), "virat_99");
  assert.equal(parseProfileUsername("hackerrank", "https://www.hackerrank.com/profile/aryanvirat"), "aryanvirat");
  assert.equal(parseProfileUsername("github", "https://github.com/virat991v?tab=repositories"), "virat991v");
  assert.equal(parseProfileUsername("linkedin", "https://www.linkedin.com/in/aryan-virat-123/"), "aryan-virat-123");
  assert.equal(parseProfileUsername("leetcode", "@virat_99"), "virat_99");
  assert.equal(parseProfileUsername("leetcode", "  virat_99  "), "virat_99");
});

test("name mismatch is a soft warning only when names clearly differ", () => {
  assert.equal(namesClearlyDiffer("Aryan Virat", "Aryan Virat"), false);
  assert.equal(namesClearlyDiffer("Aryan Virat", "Virat A."), false);
  assert.equal(namesClearlyDiffer("Aryan Virat", "Rahul Sharma"), true);
  assert.equal(namesClearlyDiffer("Aryan Virat", null), false);
  assert.equal(namesClearlyDiffer(null, "Rahul Sharma"), false);
});
