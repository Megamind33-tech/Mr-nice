import { test } from "node:test";
import assert from "node:assert/strict";
import { canAnswer, canEnd, defaultAccess, memberProblem, professionalProblem } from "../src/lib/player-team.ts";

test("default access: only the social media manager edits the channel, only the finance manager sees money", () => {
  assert.deepEqual(defaultAccess("social_media"), { canChannel: true, canMoney: false });
  assert.deepEqual(defaultAccess("finance"), { canChannel: false, canMoney: true });
  assert.deepEqual(defaultAccess("nutritionist"), { canChannel: false, canMoney: false });
  assert.deepEqual(defaultAccess("driver"), { canChannel: false, canMoney: false });
});

test("member and professional checks", () => {
  const m = { name: "Mary Banda", email: "mary@example.test", role: "nutritionist", relation: "hired", note: "" };
  assert.equal(memberProblem(m), null);
  assert.match(memberProblem({ ...m, email: "mary" })!, /email/);
  assert.match(memberProblem({ ...m, role: "boss" })!, /Choose/);
  assert.match(memberProblem({ ...m, relation: "cousin" })!, /family/);
  const p = { name: "Mary Banda", role: "nutritionist", headline: "Sports nutrition for footballers", about: "", qualifications: "BSc Nutrition", rateUnit: "month", rateMinor: 150000, currency: "ZMW" };
  assert.equal(professionalProblem(p), null);
  assert.equal(professionalProblem({ ...p, rateUnit: "ask", rateMinor: null, currency: "" }), null);
  assert.match(professionalProblem({ ...p, role: "other" })!, /Choose/);
  assert.match(professionalProblem({ ...p, rateMinor: null })!, /rate/);
  assert.match(professionalProblem({ ...p, headline: "Hi" })!, /one line/);
  assert.ok(canAnswer("invited") && !canAnswer("active"));
  assert.ok(canEnd("active") && canEnd("invited") && !canEnd("ended"));
});
