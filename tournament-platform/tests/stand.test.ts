import { test } from "node:test";
import assert from "node:assert/strict";
import { isActive, isFounder, memberLabel, nextPaidUntil, pollProblem, pollResults } from "../src/lib/stand.ts";

const now = new Date("2026-12-13T00:00:00Z");
test("membership is active when free or paid ahead", () => {
  assert.equal(isActive({ status: "active", memberNo: 1, paidUntil: null }, now), true);
  assert.equal(isActive({ status: "active", memberNo: 1, paidUntil: new Date("2027-01-01") }, now), true);
  assert.equal(isActive({ status: "active", memberNo: 1, paidUntil: new Date("2026-12-01") }, now), false);
  assert.equal(isActive({ status: "pending", memberNo: null, paidUntil: null }, now), false);
  assert.equal(isActive(null, now), false);
});
test("founders and labels", () => {
  assert.equal(isFounder(100, 100), true);
  assert.equal(isFounder(101, 100), false);
  assert.equal(isFounder(null, 100), false);
  assert.equal(memberLabel(412), "#00412");
});
test("renewing early adds a year to the current end", () => {
  assert.equal(nextPaidUntil(null, now).toISOString().slice(0, 10), "2027-12-13");
  assert.equal(nextPaidUntil(new Date("2027-03-01T00:00:00Z"), now).toISOString().slice(0, 10), "2028-03-01");
  assert.equal(nextPaidUntil(new Date("2026-01-01T00:00:00Z"), now).toISOString().slice(0, 10), "2027-12-13");
});
test("polls on players' careers are refused", () => {
  assert.equal(pollProblem("Which third kit should we wear?", ["Green", "Gold"]), null);
  assert.match(pollProblem("Who should start in the line-up on Saturday?", ["A", "B"])!, /team selection/);
  assert.match(pollProblem("Should we offer him a new contract?", ["Yes", "No"])!, /contracts/);
  assert.match(pollProblem("Pick the song", ["One"])!, /2 and 6/);
  assert.match(pollProblem("Pick the matchday song", ["One", "one"])!, /different/);
});
test("results add up to 100 and mark the leader", () => {
  const r = pollResults([{ id: "a", label: "A" }, { id: "b", label: "B" }, { id: "c", label: "C" }], { a: 1, b: 1, c: 1 });
  assert.equal(r.total, 3);
  assert.equal(r.rows.reduce((s, x) => s + x.pct, 0), 100);
  const r2 = pollResults([{ id: "a", label: "A" }, { id: "b", label: "B" }], { a: 3, b: 1 });
  assert.deepEqual(r2.rows.map((x) => [x.pct, x.leading]), [[75, true], [25, false]]);
  assert.equal(pollResults([{ id: "a", label: "A" }], {}).total, 0);
});
