import test from "node:test";
import assert from "node:assert/strict";
import { SPEEDS, normaliseSpeed, estimateSeconds, formatEstimate } from "../src/lib/analysis-speed.ts";

test("unknown speeds fall back to standard", () => {
  assert.equal(normaliseSpeed("draft"), "draft");
  assert.equal(normaliseSpeed("turbo"), "standard");
  assert.equal(normaliseSpeed(undefined), "standard");
});
test("quicker modes analyse fewer frames and take less time", () => {
  const d = 90 * 60;
  assert.ok(estimateSeconds(d, "draft") < estimateSeconds(d, "standard"));
  assert.ok(estimateSeconds(d, "standard") < estimateSeconds(d, "detailed"));
  assert.equal(SPEEDS.standard.stride, 5);
});
test("a 90 minute match at standard is in the hours range, and bad input gives no estimate", () => {
  const s = estimateSeconds(5400, "standard");
  assert.equal(s, 10800);
  assert.equal(formatEstimate(s), "about 3 hours");
  assert.equal(formatEstimate(estimateSeconds(NaN, "standard")), "");
  assert.equal(formatEstimate(600), "about 10 minutes");
});
