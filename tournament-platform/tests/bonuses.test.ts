import { test } from "node:test";
import assert from "node:assert/strict";
import { bonusLabel, bonusRunProblem, bonusTotals, MAX_PLAYERS_PER_RUN } from "../src/lib/bonuses.ts";

const ok = { playerIds: ["a", "b"], amountMinor: 25000, reason: "win", note: "" };

test("a bonus run needs players, a positive amount and a reason", () => {
  assert.equal(bonusRunProblem(ok), null);
  assert.match(bonusRunProblem({ ...ok, playerIds: [] })!, /at least one/);
  assert.match(bonusRunProblem({ ...ok, playerIds: ["a", "a"] })!, /twice/);
  assert.match(bonusRunProblem({ ...ok, playerIds: Array.from({ length: MAX_PLAYERS_PER_RUN + 1 }, (_, i) => String(i)) })!, /at most/);
  assert.match(bonusRunProblem({ ...ok, amountMinor: 0 })!, /Enter the bonus/);
  assert.match(bonusRunProblem({ ...ok, amountMinor: null })!, /Enter the bonus/);
  assert.match(bonusRunProblem({ ...ok, reason: "bribe" })!, /Choose/);
  assert.match(bonusRunProblem({ ...ok, reason: "other", note: "" })!, /Say what/);
});

test("labels and totals", () => {
  assert.equal(bonusLabel("win", "3-1 v City"), "Win bonus: 3-1 v City");
  assert.equal(bonusLabel("goal", ""), "Goal");
  assert.equal(bonusLabel("other", "Fair play award"), "Fair play award");
  assert.deepEqual(bonusTotals([
    { status: "paid", currency: "ZMW", amountMinor: 100 }, { status: "awaiting_payment", currency: "ZMW", amountMinor: 50 },
    { status: "cancelled", currency: "ZMW", amountMinor: 999 }, { status: "paid", currency: "USD", amountMinor: 7 },
  ]), { ZMW: { paid: 100, waiting: 50 }, USD: { paid: 7, waiting: 0 } });
});
