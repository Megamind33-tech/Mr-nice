import { test } from "node:test";
import assert from "node:assert/strict";
import { clipRangeProblem, feedScore, formatTime, parseTime } from "../src/lib/clip-rules.ts";

test("times parse in seconds, m:ss and h:mm:ss", () => {
  assert.equal(parseTime("65"), 65);
  assert.equal(parseTime("1:05"), 65);
  assert.equal(parseTime("1:02:03"), 3723);
  assert.equal(parseTime("1:75"), null);
  assert.equal(parseTime("abc"), null);
  assert.equal(formatTime(65), "1:05");
});

test("clip ranges must be 5 to 60 seconds inside the video", () => {
  assert.equal(clipRangeProblem(10, 20, 100), null);
  assert.match(clipRangeProblem(10, 12, 100)!, /at least/);
  assert.match(clipRangeProblem(0, 61, 100)!, /at most/);
  assert.match(clipRangeProblem(90, 110, 100)!, /only 1:40/);
  assert.match(clipRangeProblem(null, 10, 100)!, /minutes:seconds/);
  assert.equal(clipRangeProblem(500, 530, null), null);
});

test("ranking favours engagement, freshness and follows", () => {
  const base = { likes: 10, completions: 10, views: 100, ageHours: 5, followed: false };
  assert.ok(feedScore({ ...base, likes: 50 }) > feedScore(base));
  assert.ok(feedScore(base) > feedScore({ ...base, ageHours: 48 }));
  assert.ok(feedScore({ ...base, followed: true }) > feedScore(base));
  assert.ok(feedScore({ likes: 0, completions: 0, views: 0, ageHours: 0, followed: false }) > 0);
});
