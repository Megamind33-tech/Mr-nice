import { test } from "node:test";
import assert from "node:assert/strict";
import { currentRound, formGuide, inkFor, untilText } from "../src/lib/form-guide.ts";

const f = (round: number, h: string, a: string, hs: number, as: number, w: string | null = null) => ({ round, homeTeamId: h, awayTeamId: a, homeScore: hs, awayScore: as, winnerTeamId: w });

test("form guide reads results from the team's side, oldest first, last five", () => {
  const fx = [f(3, "a", "b", 0, 2), f(1, "a", "b", 2, 1), f(2, "c", "a", 1, 1), f(4, "a", "c", 1, 1, "a"), f(5, "b", "a", 0, 3), f(6, "a", "c", 0, 1)];
  assert.deepEqual(formGuide("a", fx), ["D", "L", "W", "W", "L"]);
  assert.deepEqual(formGuide("z", fx), []);
});

test("the current round is the first with a game to play", () => {
  assert.equal(currentRound([{ round: 1, confirmedAt: "x" }, { round: 2, confirmedAt: null }, { round: 3, confirmedAt: null }]), 2);
  assert.equal(currentRound([{ round: 1, confirmedAt: "x" }, { round: 2, confirmedAt: "y" }]), 2);
  assert.equal(currentRound([]), null);
});

test("countdown text", () => {
  const now = new Date("2026-12-12T10:00:00Z");
  assert.equal(untilText(new Date("2026-12-12T18:00:00Z"), now), "Today");
  assert.equal(untilText(new Date("2026-12-13T09:00:00Z"), now), "Tomorrow");
  assert.equal(untilText(new Date("2026-12-17T09:00:00Z"), now), "In 5 days");
});

test("text on club colours stays readable", () => {
  assert.equal(inkFor("#c9f53b"), "#000");
  assert.equal(inkFor("#0b3d91"), "#fff");
  assert.equal(inkFor("not a colour"), "#fff");
});
