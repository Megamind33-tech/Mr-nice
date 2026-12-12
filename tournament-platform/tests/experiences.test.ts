import { test } from "node:test";
import assert from "node:assert/strict";
import { moveBooking, offerSchema, splitPreview } from "../src/lib/experiences.ts";

test("bookings: the player accepts, the fan pays through the provider, the player marks it done", () => {
  assert.equal(moveBooking("requested", "accepted", "player"), null);
  assert.equal(moveBooking("accepted", "paid", "payment"), null);
  assert.equal(moveBooking("paid", "completed", "player"), null);
  assert.notEqual(moveBooking("accepted", "paid", "fan"), null, "a fan cannot mark their own booking paid");
  assert.notEqual(moveBooking("accepted", "paid", "player"), null, "neither can the player");
  assert.match(moveBooking("paid", "cancelled", "fan")!, /refund/);
  assert.equal(moveBooking("requested", "cancelled", "fan"), null);
});

test("80/20: the player gets 80% of the price at 2000 basis points, in whole minor units", () => {
  assert.deepEqual(splitPreview(15000, 2000), { playerMinor: 12000, gsnMinor: 3000 });
  const s = splitPreview(999, 2000);
  assert.equal(s.playerMinor + s.gsnMinor, 999);
});

test("timed experiences need a length and a public place; signed items do not", () => {
  const base = { title: "Meet Ada", description: "Photos and a chat after training on Saturday.", price: "150" };
  assert.equal(offerSchema.safeParse({ ...base, kind: "meet_greet", duration: "30", place: "Club ground" }).success, true);
  assert.equal(offerSchema.safeParse({ ...base, kind: "meet_greet", duration: "", place: "" }).success, false);
  assert.equal(offerSchema.safeParse({ ...base, kind: "signed_item" }).success, true);
});
