import { test } from "node:test";
import assert from "node:assert/strict";
import {
  agencySchema, improvement, listingSchema, parseRating, representationReady, seasonTotals, testProblem, transferProblem, transferTermsSchema, weeklyCumulative, weeklySums,
  type OfferState,
} from "../src/lib/talent.ts";

const now = new Date("2026-06-01T12:00:00Z");
const open = (o: Partial<OfferState> = {}): OfferState => ({ status: "negotiating", turn: "seller", expiresAt: new Date("2026-06-10"), playerConsentAt: null, guardianConsentAt: null, ...o });

test("clubs take turns while negotiating; the player never negotiates the fee", () => {
  assert.equal(transferProblem(open(), "accept", "seller", false, now), null);
  assert.equal(transferProblem(open(), "counter", "seller", false, now), null);
  assert.match(transferProblem(open(), "accept", "buyer", false, now)!, /other club's turn/);
  assert.match(transferProblem(open(), "accept", "player", false, now)!, /Only the clubs/);
  assert.equal(transferProblem(open({ turn: "buyer" }), "decline", "buyer", false, now), null);
});

test("expired offers cannot move, except the buyer withdrawing", () => {
  const old = open({ expiresAt: new Date("2026-05-01") });
  assert.match(transferProblem(old, "accept", "seller", false, now)!, /expired/);
  assert.equal(transferProblem(old, "withdraw", "buyer", false, now), null);
  assert.match(transferProblem(open(), "withdraw", "seller", false, now)!, /buying club/);
});

test("completion needs the player's consent, and a guardian's for a minor", () => {
  const agreed = open({ status: "agreed" });
  assert.match(transferProblem(agreed, "complete", "buyer", false, now)!, /player has not agreed/);
  assert.match(transferProblem(agreed, "complete", "seller", false, now)!, /buying club completes/);
  const consented = { ...agreed, playerConsentAt: now };
  assert.equal(transferProblem(consented, "complete", "buyer", false, now), null);
  assert.match(transferProblem(consented, "complete", "buyer", true, now)!, /guardian/);
  assert.equal(transferProblem({ ...consented, guardianConsentAt: now }, "complete", "buyer", true, now), null);
  assert.match(transferProblem(agreed, "guardian", "seller", false, now)!, /only needed/);
  assert.match(transferProblem(agreed, "guardian", "buyer", true, now)!, /player's club records/);
  assert.match(transferProblem(open(), "consent", "player", false, now)!, /once the clubs have agreed/);
  assert.match(transferProblem(open({ status: "completed" }), "complete", "buyer", false, now)!, /closed/);
});

test("transfer terms: loans need an end date, sell-on is capped", () => {
  assert.equal(transferTermsSchema.safeParse({ kind: "loan", fee: "0", loanEndsOn: "", sellOnPercent: "0", terms: "" }).success, false);
  assert.equal(transferTermsSchema.safeParse({ kind: "permanent", fee: "5000", loanEndsOn: "", sellOnPercent: "60", terms: "" }).success, false);
  assert.equal(transferTermsSchema.safeParse({ kind: "permanent", fee: "5000", loanEndsOn: "", sellOnPercent: "10", terms: "" }).success, true);
});

test("agents must give a licence; scouts need not", () => {
  const base = { name: "Ace Sports", contactEmail: "a@b.co", licenceNumber: "", licenceAuthority: "", country: "", about: "" };
  assert.equal(agencySchema.safeParse({ ...base, kind: "agent" }).success, false);
  assert.equal(agencySchema.safeParse({ ...base, kind: "scout" }).success, true);
  assert.equal(agencySchema.safeParse({ ...base, kind: "both", licenceNumber: "FIFA-123", licenceAuthority: "FIFA" }).success, true);
});

test("representation is ready only with consent, plus a guardian's for a minor", () => {
  assert.equal(representationReady({ playerConsentAt: now, guardianConsentAt: null }, false), true);
  assert.equal(representationReady({ playerConsentAt: now, guardianConsentAt: null }, true), false);
  assert.equal(representationReady({ playerConsentAt: null, guardianConsentAt: now }, true), false);
});

test("physical tests: bounds catch typos, improvement is signed so up is better", () => {
  assert.equal(testProblem("sprint_10m", 1.82), null);
  assert.match(testProblem("sprint_10m", 18.2)!, /between/);
  assert.match(testProblem("nope", 1)!, /Choose a test/);
  assert.ok(Math.abs(improvement("sprint_10m", [1.9, 1.85, 1.8])! - 0.1) < 1e-9);
  assert.equal(improvement("cmj", [40, 44]), 4);
  assert.equal(improvement("cmj", [40]), null);
});

test("season totals: apps, rating average in tenths, goal involvements per 90", () => {
  const t = seasonTotals([
    { playedOn: "2025-03-01", goals: 1, assists: 0, minutes: 90, rating: 75 },
    { playedOn: "2025-04-01", goals: 0, assists: 1, minutes: 90, rating: 65 },
    { playedOn: "2026-02-01", goals: 2, assists: 0, minutes: null, rating: null },
  ]);
  assert.deepEqual(t[0], { season: "2025", apps: 2, goals: 1, assists: 1, minutes: 180, rating: 7, per90: 1 });
  assert.equal(t[1].rating, null);
  assert.equal(t[1].per90, null);
  assert.equal(parseRating("7.5"), 75);
  assert.equal(parseRating(""), null);
  assert.equal(parseRating("11"), undefined);
  assert.equal(parseRating("0.5"), undefined);
});

test("audience: weekly running totals and weekly sums", () => {
  const d = (s: string) => new Date(s);
  const w = weeklyCumulative([d("2026-01-01"), d("2026-05-28"), d("2026-05-30")], 2, now);
  assert.deepEqual(w.map((x) => x.value), [1, 3]);
  const s = weeklySums([{ day: "2026-05-20", n: 4 }, { day: "2026-05-29", n: 6 }, { day: "2025-01-01", n: 99 }], 2, now);
  assert.deepEqual(s.map((x) => x.value), [4, 6]);
});

test("marketplace: adults only, gear needs a condition and a fixed or on-request price", () => {
  const gear = { kind: "gear", title: "Size 9 boots", description: "Worn twice, studs like new, original box.", category: "boots", price: "300", currency: "ZMW", priceUnit: "fixed", condition: "like_new", size: "9", city: "", country: "", contactEmail: "s@x.co", adult: "on" };
  assert.equal(listingSchema.safeParse(gear).success, true);
  assert.equal(listingSchema.safeParse({ ...gear, adult: undefined }).success, false);
  assert.equal(listingSchema.safeParse({ ...gear, condition: "" }).success, false);
  assert.equal(listingSchema.safeParse({ ...gear, priceUnit: "hour" }).success, false);
  assert.equal(listingSchema.safeParse({ ...gear, price: "" }).success, false);
  assert.equal(listingSchema.safeParse({ ...gear, kind: "service", category: "coaching", condition: "", priceUnit: "session" }).success, true);
});
