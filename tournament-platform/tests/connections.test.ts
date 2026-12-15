import { test } from "node:test";
import assert from "node:assert/strict";
import { CODE, connectionProblem } from "../src/lib/connections.ts";
const p = (id: string, age: number, clubId: string | null = null, hidden = false) => ({ id, age, clubId, hidden });
test("connection rules protect under-18s", () => {
  assert.equal(connectionProblem(p("a", 25), p("b", 30)), null);
  assert.equal(connectionProblem(p("a", 16), p("b", 17)), null);
  assert.match(connectionProblem(p("a", 16), p("b", 30))!, /under 18/);
  assert.match(connectionProblem(p("a", 30), p("b", 16))!, /under 18/);
  assert.equal(connectionProblem(p("a", 16, "c1"), p("b", 30, "c1")), null, "teammates are fine");
  assert.ok(connectionProblem(p("a", 20), p("a", 20)));
  assert.ok(connectionProblem(p("a", 20), p("b", 20, null, true)));
});
test("player code format", () => { assert.ok(CODE.test("GSN-ABC123")); assert.ok(!CODE.test("gsn-abc123")); assert.ok(!CODE.test("GSN-AB")); });
