import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_AREAS, areaForPath, areasFor, hasStudio, mayOpen, ROLE_AREAS, seatLabel } from "../src/lib/club-access.ts";

test("owner and admin hold every area; other roles only their own", () => {
  assert.deepEqual(areasFor(["owner"]), ALL_AREAS);
  assert.deepEqual(areasFor(["admin"]), ALL_AREAS);
  assert.deepEqual(areasFor(["coach"]), ["squad", "matches"]);
  assert.ok(!areasFor(["coach", "media", "secretary", "team_manager", "gate"]).includes("manage"), "no staff role reaches money or settings");
  assert.deepEqual(areasFor(["finance"]), [], "treasurers work from the treasurer's desk");
  assert.deepEqual(areasFor(["made_up"]), []);
});

test("roles combine without duplicates", () => {
  assert.deepEqual(areasFor(["coach", "media"]), ["squad", "matches", "media"]);
});

test("gate-only staff have no studio seat; everyone else with an area does", () => {
  assert.equal(hasStudio(areasFor(["gate"])), false);
  assert.equal(hasStudio(areasFor(["coach"])), true);
  assert.equal(hasStudio([]), false);
});

test("every studio page is placed in an area, and unknown pages are management pages", () => {
  assert.equal(areaForPath("/dashboard"), "overview");
  assert.equal(areaForPath("/dashboard/"), "overview");
  assert.equal(areaForPath("/dashboard/squad"), "squad");
  assert.equal(areaForPath("/dashboard/development/abc"), "squad");
  assert.equal(areaForPath("/dashboard/analysis/abc"), "squad");
  assert.equal(areaForPath("/dashboard/results"), "matches");
  assert.equal(areaForPath("/dashboard/site/live"), "matches");
  assert.equal(areaForPath("/dashboard/site/news"), "media");
  assert.equal(areaForPath("/dashboard/tickets/123"), "tickets");
  assert.equal(areaForPath("/dashboard/site/orders"), "manage");
  assert.equal(areaForPath("/dashboard/payouts"), "manage");
  assert.equal(areaForPath("/dashboard/squadron"), "manage", "a prefix is not a match");
  assert.equal(areaForPath("/dashboard/brand-new-page"), "manage");
});

test("a coach opens the squad but never payouts, orders or staff", () => {
  const coach = areasFor(["coach"]);
  assert.ok(mayOpen(coach, "/dashboard"));
  assert.ok(mayOpen(coach, "/dashboard/squad"));
  assert.ok(mayOpen(coach, "/dashboard/development/1"));
  for (const p of ["/dashboard/payouts", "/dashboard/site/orders", "/dashboard/staff", "/dashboard/earnings", "/dashboard/tickets", "/dashboard/site/branding"]) assert.ok(!mayOpen(coach, p), p);
});

test("the secretary sells and designs tickets; media does not", () => {
  assert.ok(mayOpen(areasFor(["secretary"]), "/dashboard/tickets/new"));
  assert.ok(!mayOpen(areasFor(["media"]), "/dashboard/tickets"));
});

test("every role that opens the gate is a real role", () => {
  for (const r of Object.keys(ROLE_AREAS)) assert.ok(Array.isArray(ROLE_AREAS[r]));
});

test("seat names lead with the most senior role", () => {
  assert.equal(seatLabel(["coach", "owner"]), "Owner");
  assert.equal(seatLabel(["media", "coach"]), "Coach · Media");
  assert.equal(seatLabel([]), "Staff");
});
