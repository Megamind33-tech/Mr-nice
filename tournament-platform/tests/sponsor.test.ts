import { test } from "node:test";
import assert from "node:assert/strict";
import { brandSchema, canMoveOffer, compact, nextOfferMoves, offerSchema, placementsFit, sponsorCanSeePlayer } from "../src/lib/sponsor.ts";

test("offer moves: recipient decides a sent offer, brand can only withdraw", () => {
  assert.equal(canMoveOffer("sent", "accepted", "recipient"), true);
  assert.equal(canMoveOffer("sent", "accepted", "brand"), false);
  assert.equal(canMoveOffer("sent", "withdrawn", "brand"), true);
  assert.equal(canMoveOffer("sent", "withdrawn", "recipient"), false);
  assert.deepEqual(nextOfferMoves("sent", "recipient"), ["accepted", "declined"]);
});

test("offer moves: the first decision stands", () => {
  for (const to of ["accepted", "sent", "withdrawn"] as const) {
    assert.equal(canMoveOffer("declined", to, "recipient"), false);
    assert.equal(canMoveOffer("withdrawn", to, "brand"), false);
  }
  assert.deepEqual(nextOfferMoves("accepted", "brand"), ["completed", "cancelled"]);
  assert.deepEqual(nextOfferMoves("accepted", "recipient"), ["cancelled"]);
  assert.deepEqual(nextOfferMoves("completed", "brand"), []);
});

test("sponsors never see under-18 players, hidden players or suspended clubs", () => {
  const today = new Date("2026-06-15T12:00:00Z");
  assert.equal(sponsorCanSeePlayer({ dateOfBirth: "2008-06-15", hidden: false, clubSuspended: false }, today), true);
  assert.equal(sponsorCanSeePlayer({ dateOfBirth: "2008-06-16", hidden: false, clubSuspended: false }, today), false);
  assert.equal(sponsorCanSeePlayer({ dateOfBirth: "1999-01-01", hidden: true, clubSuspended: false }, today), false);
  assert.equal(sponsorCanSeePlayer({ dateOfBirth: "1999-01-01", hidden: false, clubSuspended: true }, today), false);
});

test("player offers cannot ask for club-only placements", () => {
  assert.equal(placementsFit(["shirt_front"], "club"), true);
  assert.equal(placementsFit(["shirt_front"], "player"), false);
  assert.equal(placementsFit(["social_posts", "appearance"], "player"), true);
});

test("offer form validation", () => {
  const ok = { title: "Season kit deal", placements: ["shirt_front"], brief: "Logo on the shirt front for all home and away matches.", amount: "2500", currency: "USD", startsOn: "2027-01-01", endsOn: "2027-06-30" };
  assert.equal(offerSchema.safeParse(ok).success, true);
  assert.match(offerSchema.safeParse({ ...ok, endsOn: "2026-12-01" }).error!.issues[0].message, /end on or after/);
  assert.match(offerSchema.safeParse({ ...ok, amount: "0" }).error!.issues[0].message, /more than zero/);
  assert.match(offerSchema.safeParse({ ...ok, amount: "lots" }).error!.issues[0].message, /as a number/);
  assert.match(offerSchema.safeParse({ ...ok, placements: [] }).error!.issues[0].message, /at least one/);
});

test("brand form validation", () => {
  const ok = { name: "Copper Cola", industry: "Drinks", contactEmail: "deals@coppercola.test", website: "", country: "Zambia", about: "" };
  assert.equal(brandSchema.safeParse(ok).success, true);
  assert.equal(brandSchema.safeParse({ ...ok, website: "coppercola" }).success, false);
  assert.equal(brandSchema.safeParse({ ...ok, industry: "Tobacco" }).success, false);
});

test("compact numbers", () => {
  assert.deepEqual([0, 999, 1200, 15400, 2_350_000, 12_000_000].map(compact), ["0", "999", "1.2K", "15K", "2.4M", "12M"]);
});
