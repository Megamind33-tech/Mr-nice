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

import { brandFit, feeMinor, interestsSchema, packageSchema, parseCountries, percentLabel, proofSchema } from "../src/lib/sponsor.ts";

test("an application is answered by the brand and withdrawn by the club or player", () => {
  assert.equal(canMoveOffer("sent", "accepted", "brand", "recipient"), true);
  assert.equal(canMoveOffer("sent", "accepted", "recipient", "recipient"), false);
  assert.equal(canMoveOffer("sent", "withdrawn", "recipient", "recipient"), true);
  assert.equal(canMoveOffer("sent", "withdrawn", "brand", "recipient"), false);
  assert.deepEqual(nextOfferMoves("sent", "brand", "recipient"), ["accepted", "declined"]);
  // once live, both kinds of deal follow the same rules
  assert.deepEqual(nextOfferMoves("accepted", "brand", "recipient"), ["completed", "cancelled"]);
  assert.deepEqual(nextOfferMoves("accepted", "recipient", "recipient"), ["cancelled"]);
});

test("fees are whole minor units, rounded half up, never floats", () => {
  assert.equal(feeMinor(250000, 1000), 25000);
  assert.equal(feeMinor(5, 1000), 1); // 0.5 rounds up
  assert.equal(feeMinor(4, 1000), 0);
  assert.equal(feeMinor(999, 750), 75); // 74.925
  assert.throws(() => feeMinor(10.5, 1000));
  assert.throws(() => feeMinor(-1, 1000));
  assert.equal(percentLabel(1000), "10%");
  assert.equal(percentLabel(750), "7.5%");
  assert.equal(percentLabel(1525), "15.25%");
});

test("packages: price is optional (on request) and placements are required", () => {
  const ok = { title: "Shirt front", placements: ["shirt_front"], description: "Our logo on the front of every home and away shirt.", price: "", currency: "ZMW", period: "season", slots: "1" };
  assert.equal(packageSchema.safeParse(ok).success, true);
  assert.equal(packageSchema.safeParse({ ...ok, price: "12.345" }).success, false);
  assert.equal(packageSchema.safeParse({ ...ok, placements: [] }).success, false);
  assert.equal(packageSchema.safeParse({ ...ok, slots: "0" }).success, false);
});

test("brand interests: budget needs a currency and a sane range", () => {
  const base = { budgetMin: "", budgetMax: "", budgetCurrency: "", targetCountries: "", wantedPlacements: [], objectives: [], openToApplications: true };
  assert.equal(interestsSchema.safeParse(base).success, true);
  assert.equal(interestsSchema.safeParse({ ...base, budgetMin: "500" }).success, false);
  assert.equal(interestsSchema.safeParse({ ...base, budgetMin: "900", budgetMax: "500", budgetCurrency: "USD" }).success, false);
  assert.deepEqual(parseCountries("zambia, South africa ,zm, Zambia"), ["Zambia", "South Africa", "ZM"]);
});

test("proof needs a link or a note", () => {
  assert.equal(proofSchema.safeParse({ proofUrl: "", proofNote: "" }).success, false);
  assert.equal(proofSchema.safeParse({ proofUrl: "https://gsn.example/watch/1", proofNote: "" }).success, true);
  assert.equal(proofSchema.safeParse({ proofUrl: "not a link", proofNote: "x" }).success, false);
});

test("brand fit gives checkable reasons only", () => {
  const brand = { targetCountries: ["Zambia"], wantedPlacements: ["shirt_front", "social_posts"], budgetMinMinor: 100000, budgetMaxMinor: 500000, budgetCurrency: "ZMW", country: "South Africa" };
  const r = brandFit(brand, { country: "Zambia", placements: ["shirt_front"], prices: [{ minor: 300000, currency: "ZMW" }] });
  assert.equal(r.length, 3);
  assert.deepEqual(brandFit(brand, { country: "Kenya", placements: ["appearance"], prices: [{ minor: 300000, currency: "USD" }] }), []);
});

test("tournament and competition placements: what an organiser controls, never the teams' shirts", async () => {
  const { placementsFit, placementsFor, isEvent, EVENT_PLACEMENTS } = await import("../src/lib/sponsor.ts");
  assert.ok(placementsFit(["naming_rights", "stadium_board"], "tournament"));
  assert.ok(placementsFit(["social_posts", "video_ads"], "competition"));
  assert.ok(!placementsFit(["shirt_front"], "tournament"));
  assert.ok(!placementsFit(["ambassador"], "competition"));
  assert.ok(!placementsFit(["naming_rights"], "club"));
  assert.ok(!placementsFit(["naming_rights"], "player"));
  assert.ok(placementsFit(["shirt_front", "stadium_board"], "club"));
  assert.deepEqual(placementsFor("tournament"), EVENT_PLACEMENTS);
  assert.ok(isEvent("competition") && !isEvent("club"));
});
