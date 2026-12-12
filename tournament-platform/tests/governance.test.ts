import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SPORT_PROFILES, ageOn, canTransition, computeStandings, defaultRules, fitsAgeGroup, orgAllows,
  promotionRelegation, teamFitsCompetition, validateRules, wouldCreateCycle, type StandingFixture,
} from "../src/lib/governance.ts";

const rules = defaultRules(SPORT_PROFILES.football.profile);
const g = (h: string, a: string, hs: number, as: number): StandingFixture => ({ homeTeamId: h, awayTeamId: a, homeScore: hs, awayScore: as, status: "played" });

test("every seeded sport has valid default rules", () => {
  for (const [slug, s] of Object.entries(SPORT_PROFILES)) assert.deepEqual(validateRules(defaultRules(s.profile)), [], slug);
});

test("validateRules catches bad points and tiebreakers", () => {
  const errs = validateRules({ ...rules, points: { ...rules.points, win: 0, draw: 1 }, tiebreakers: ["goals_for", "goals_for"] });
  assert.equal(errs.length, 3);
});

test("status workflows allow only listed moves", () => {
  assert.ok(canTransition("season", "planning", "registration"));
  assert.ok(!canTransition("season", "completed", "active"));
  assert.ok(canTransition("registration", "approved", "ended"));
  assert.ok(!canTransition("registration", "ended", "approved"));
  assert.ok(!canTransition("fixture", "played", "scheduled"));
});

test("age on a date counts birthdays exactly", () => {
  assert.equal(ageOn("2010-01-01", "2026-01-01"), 16);
  assert.equal(ageOn("2010-01-02", "2026-01-01"), 15);
  assert.equal(ageOn("2008-02-29", "2026-02-28"), 17);
});

test("age groups use the season cutoff", () => {
  assert.ok(fitsAgeGroup("U17", "2010-01-02", "2026-01-01"));
  assert.ok(!fitsAgeGroup("U17", "2008-06-01", "2026-01-01"));
  assert.ok(fitsAgeGroup("open", "1980-01-01", "2026-01-01"));
  assert.throws(() => fitsAgeGroup("Under17", "2010-01-01", "2026-01-01"));
});

test("team eligibility checks sport, gender and age", () => {
  const comp = { sportId: "f", gender: "women" as const, ageGroup: "U20" };
  assert.equal(teamFitsCompetition({ sportId: "f", gender: "women", ageGroup: "U17" }, comp), null);
  assert.match(teamFitsCompetition({ sportId: "f", gender: "women", ageGroup: "open" }, comp)!, /older/);
  assert.match(teamFitsCompetition({ sportId: "f", gender: "men", ageGroup: "U17" }, comp)!, /gender/);
  assert.match(teamFitsCompetition({ sportId: "n", gender: "women", ageGroup: "U17" }, comp)!, /sport/);
  assert.equal(teamFitsCompetition({ sportId: "f", gender: "men", ageGroup: "open" }, { ...comp, gender: "mixed", ageGroup: "open" }), null);
});

test("roles in a parent organization reach its children", () => {
  const roles = new Map([["fa", ["registrar"] as const], ["region", ["viewer"] as const]]);
  assert.ok(orgAllows(roles, ["region", "fa"], "approve_registrations"));
  assert.ok(!orgAllows(roles, ["region", "fa"], "manage_competitions"));
  assert.ok(!orgAllows(roles, ["other"], "view"));
});

test("organization cycles are detected", () => {
  const parents = new Map<string, string | null>([["fed", null], ["assoc", "fed"], ["region", "assoc"]]);
  assert.ok(wouldCreateCycle(parents, "fed", "region"));
  assert.ok(wouldCreateCycle(parents, "assoc", "assoc"));
  assert.ok(!wouldCreateCycle(parents, "region", "fed"));
  assert.ok(!wouldCreateCycle(parents, "fed", null));
});

test("standings: points, difference, goals for", () => {
  const t = computeStandings(["A", "B", "C"], [g("A", "B", 2, 0), g("B", "C", 3, 1), g("C", "A", 1, 1)], rules);
  assert.deepEqual(t.map((r) => [r.teamId, r.points, r.difference]), [["A", 4, 2], ["B", 3, 0], ["C", 1, -2]]);
  assert.equal(t[0].awayScoreFor, 1);
});

test("standings: head to head separates level teams", () => {
  // A and B finish level on points, difference and goals for; A beat B.
  const fx = [g("A", "B", 2, 1), g("A", "C", 0, 1), g("B", "C", 1, 0)];
  const t = computeStandings(["A", "B", "C"], fx, rules);
  const a = t.find((r) => r.teamId === "A")!, b = t.find((r) => r.teamId === "B")!;
  assert.deepEqual([a.points, a.difference, a.scoreFor], [b.points, b.difference, b.scoreFor]);
  assert.ok(a.position < b.position);
});

test("standings: deductions and forfeits", () => {
  const fx: StandingFixture[] = [{ homeTeamId: "A", awayTeamId: "B", homeScore: 0, awayScore: 0, status: "forfeit", winnerTeamId: "B" }];
  const t = computeStandings(["A", "B"], fx, rules, new Map([["B", 3]]));
  const b = t.find((r) => r.teamId === "B")!;
  assert.deepEqual([b.points, b.scoreFor, b.deducted], [0, 3, 3]);
});

test("standings ignore teams outside the edition and break full ties by id", () => {
  const t = computeStandings(["B", "A"], [g("A", "X", 5, 0)], rules);
  assert.deepEqual(t.map((r) => r.teamId), ["A", "B"]);
  assert.equal(t[0].played, 0);
});

test("promotion and relegation take the ends of the table", () => {
  const t = computeStandings(["A", "B", "C", "D"], [g("A", "B", 1, 0), g("B", "C", 1, 0), g("C", "D", 1, 0)], rules);
  assert.deepEqual(promotionRelegation(t, { ...rules, promotionPlaces: 1, relegationPlaces: 1 }), { promoted: ["A"], relegated: ["D"] });
  assert.deepEqual(promotionRelegation(t, rules), { promoted: [], relegated: [] });
});
