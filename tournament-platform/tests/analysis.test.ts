import { test } from "node:test";
import assert from "node:assert/strict";
import { PITCH_POINTS, checkCalibration, frameAt, hasTracking, tagSchema } from "../src/lib/analysis.ts";

test("the pitch model has the 32 landmarks of the worker's pitch, inside 120 x 70 m", () => {
  assert.equal(PITCH_POINTS.length, 32);
  assert.deepEqual(PITCH_POINTS.map((p) => p.v), Array.from({ length: 32 }, (_, i) => i + 1));
  for (const p of PITCH_POINTS) { assert.ok(p.x >= 0 && p.x <= 120 && p.y >= 0 && p.y <= 70, p.label); }
  assert.deepEqual([PITCH_POINTS[0].x, PITCH_POINTS[0].y], [0, 0]);
  assert.deepEqual([PITCH_POINTS[29].x, PITCH_POINTS[29].y], [120, 70]);
  assert.deepEqual([PITCH_POINTS[8].x, PITCH_POINTS[8].y], [11, 35]);
});

const pt = (v: number) => ({ v, x: 100 + v * 10, y: 200 + v * 7 });

test("calibration needs 4 distinct landmarks that are not in a line", () => {
  assert.equal(checkCalibration({ keyframes: [{ frame: 0, points: [pt(1), pt(6), pt(14)] }] }).ok, false);
  assert.equal(checkCalibration({ keyframes: [{ frame: 0, points: [pt(1), pt(1), pt(6), pt(14)] }] }).ok, false);
  const collinear = checkCalibration({ keyframes: [{ frame: 0, points: [pt(1), pt(2), pt(3), pt(4), pt(5), pt(6)] }] });
  assert.equal(collinear.ok, false); // all on the left goal line
  const good = checkCalibration({ keyframes: [{ frame: 50, points: [pt(14), pt(1), pt(6), pt(17)] }, { frame: 0, points: [pt(1), pt(6), pt(14), pt(9)] }] });
  assert.ok(good.ok);
  if (good.ok) assert.deepEqual(good.value.keyframes.map((k) => k.frame), [0, 50]); // sorted
  assert.equal(checkCalibration({ keyframes: [{ frame: 0, points: [pt(1), pt(6), pt(14), pt(17)] }, { frame: 0, points: [pt(1), pt(6), pt(14), pt(17)] }] }).ok, false);
});

test("tags: clip bounds and length", () => {
  assert.ok(tagSchema.safeParse({ startSec: 10, endSec: 18, label: "Press won" }).success);
  assert.ok(!tagSchema.safeParse({ startSec: 10, endSec: 5, label: "x" }).success);
  assert.ok(!tagSchema.safeParse({ startSec: 0, endSec: 400, label: "x" }).success);
  assert.ok(!tagSchema.safeParse({ startSec: 0, endSec: 4, label: "  " }).success);
});

test("frameAt finds the latest frame at or before a time", () => {
  const t = [0, 0.2, 0.4, 0.6];
  assert.equal(frameAt(t, 0.45), 2);
  assert.equal(frameAt(t, -1), 0);
  assert.equal(frameAt(t, 99), 3);
  assert.equal(frameAt([], 1), -1);
});

test("statuses that have tracking to show", () => {
  assert.ok(hasTracking("tracked") && hasTracking("ready"));
  assert.ok(!hasTracking("queued") && !hasTracking("failed"));
});
