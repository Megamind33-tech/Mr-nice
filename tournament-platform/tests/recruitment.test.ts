import { test } from "node:test";
import assert from "node:assert/strict";
import { canMove, eligibility, guaranteeClaim, isOpenStatus, mayViewAvailability, nextFor, opportunityProblem, paymentRequest, registrationCheck } from "../src/lib/recruitment.ts";

test("interest is never a transfer: the ladder only moves forward, step by step", () => {
  assert.equal(canMove("team", "interest", "registered"), false, "a team cannot register a player");
  assert.equal(canMove("team", "agreed", "registered"), false, "only the player completes registration");
  assert.equal(canMove("player", "agreed", "registered"), true);
  assert.equal(canMove("team", "shortlisted", "trial_invited"), true);
  assert.equal(canMove("player", "trial_invited", "trial_confirmed"), true);
  assert.equal(canMove("player", "submitted", "trial_confirmed"), false, "cannot confirm a trial nobody invited them to");
  assert.equal(canMove("team", "discussion", "agreed"), true);
  assert.deepEqual(nextFor("team", "registered"), [], "a finished record stays finished");
  assert.equal(isOpenStatus("rejected"), false);
});
test("eligibility: age, women's football, position and deadline are checked and explained", () => {
  const o = { status: "open", ageMin: 16, ageMax: 20, gender: "women", positions: "Forward,Midfielder", deadline: "2026-07-01" };
  const today = new Date("2026-06-01");
  assert.equal(eligibility(o, { age: 18, gender: "women", position: "Forward", altPositions: null }, today).ok, true);
  const bad = eligibility(o, { age: 24, gender: "men", position: "Goalkeeper", altPositions: "Defender" }, today);
  assert.equal(bad.ok, false); assert.equal(bad.reasons.length, 3);
  assert.equal(eligibility(o, { age: 18, gender: "women", position: "Defender", altPositions: "Midfielder" }, today).ok, true, "an alternative position counts");
  assert.equal(eligibility({ ...o, deadline: "2026-05-01" }, { age: 18, gender: null, position: "Forward", altPositions: null }, today).ok, false);
  assert.equal(eligibility({ ...o, status: "closed" }, { age: 18, gender: null, position: "Forward", altPositions: null }, today).ok, false);
});
test("anything asking a player to pay is refused, and so are guaranteed-contract promises", () => {
  for (const t of ["Trial fee $20 payable on the day", "Send money by mobile money to confirm your place", "A deposit of K500 is needed", "registration fee applies", "pay to trial"]) assert.equal(paymentRequest(t), true, t);
  for (const t of ["Open trial for strikers, bring boots", "Training Tuesday and Thursday", "We pay travel costs for trialists"]) assert.equal(paymentRequest(t), false, t);
  assert.equal(guaranteeClaim("Guaranteed contract for the best players"), true);
  assert.equal(guaranteeClaim("We will assess everyone fairly"), false);
});
test("publishing rules: no payment, unverified teams cannot recruit under-18s, dates make sense", () => {
  const ok = { kind: "trial", title: "Open trial", description: "Come and play", requirements: "Bring boots", ageMin: 18, ageMax: 30, deadline: "2026-07-01", eventDate: "2026-07-10" };
  const today = new Date("2026-06-01");
  assert.equal(opportunityProblem(ok, { verified: false }, today), null);
  assert.match(opportunityProblem({ ...ok, requirements: "Trial fee $10" }, { verified: true }, today)!, /pay anything/);
  assert.match(opportunityProblem({ ...ok, ageMin: 14 }, { verified: false }, today)!, /not verified/);
  assert.equal(opportunityProblem({ ...ok, ageMin: 14 }, { verified: true }, today), null);
  assert.match(opportunityProblem({ ...ok, ageMin: null }, { verified: false }, today)!, /not verified/, "no minimum age could include minors");
  assert.match(opportunityProblem({ ...ok, deadline: "2026-05-01" }, { verified: true }, today)!, /past/);
  assert.match(opportunityProblem({ ...ok, deadline: "2026-07-20" }, { verified: true }, today)!, /on or before/);
});
test("a player registered at another club cannot be registered through an application", () => {
  assert.equal(registrationCheck({ clubId: null }, "t1").ok, true);
  assert.equal(registrationCheck({ clubId: "t1" }, "t1").ok, true);
  assert.equal(registrationCheck({ clubId: "other" }, "t1").ok, false);
});
test("availability: private stays private, minors are never public, and unconfirmed minors show nothing", () => {
  const adult = { minor: false, guardianConfirmed: false }, kid = { minor: true, guardianConfirmed: true }, kidWaiting = { minor: true, guardianConfirmed: false };
  assert.equal(mayViewAvailability("private", { kind: "verified_team" }, adult), false);
  assert.equal(mayViewAvailability("private", { kind: "owner" }, adult), true);
  assert.equal(mayViewAvailability("public", { kind: "anonymous" }, adult), true);
  assert.equal(mayViewAvailability("public", { kind: "anonymous" }, kid), false);
  assert.equal(mayViewAvailability("verified", { kind: "verified_team" }, kid), true);
  assert.equal(mayViewAvailability("verified", { kind: "team" }, adult), false, "an unverified team does not count");
  assert.equal(mayViewAvailability("public", { kind: "verified_team" }, kidWaiting), false);
});
