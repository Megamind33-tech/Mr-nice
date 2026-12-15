import { test } from "node:test";
import assert from "node:assert/strict";
import { alphaAt, autoMoment, drawingsSchema, playerAt, suggest, type Draw } from "../src/lib/analysis-draw.ts";

// Frame 0: team 0 carrier (1) on the left, a free teammate (2) ahead, a marked teammate (3), team 1 players near 3.
const doc = {
  schema: 1, video: { fps: 25, width: 1920, height: 1080, frames: 25, stride: 25 },
  tracks: { 1: { role: "player", team: 0, frames: 1 }, 2: { role: "player", team: 0, frames: 1 }, 3: { role: "player", team: 0, frames: 1 }, 4: { role: "player", team: 1, frames: 1 }, 5: { role: "player", team: 1, frames: 1 }, 6: { role: "player", team: 1, frames: 1 } },
  frames: [{ f: 0, t: 0, ball: null, tracks: [[1, 3, 100, 100, 140, 200, 1], [2, 3, 700, 100, 740, 200, 1], [3, 3, 400, 100, 440, 200, 1], [4, 3, 410, 100, 450, 200, 1]] }],
  pitch: { length: 120, width: 70, grid: [24, 14], teams: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 1, 6: 1 }, possession: [1, 0], keyframes: 1, stats: { 1: { avg: [20, 30] }, 2: { avg: [60, 30] }, 3: { avg: [40, 30] }, 4: { avg: [90, 30] }, 5: { avg: [95, 20] }, 6: { avg: [95, 40] } }, events: [],
    frames: [{ p: [[1, 20, 30, 0], [2, 60, 30, 0], [3, 40, 30, 0], [4, 41, 31, 0], [5, 95, 20, 0], [6, 95, 40, 0]], b: null, c: 1, pr: 0, sp: null }] },
} as never;

test("drawings show from the start, fade out and vanish outside their life", () => {
  const d = { id: "a", kind: "arrow", t: 10, dur: 4, color: "#ffffff", pts: [[0, 0], [1, 1]] } as Draw;
  assert.equal(alphaAt(d, 9), 0); assert.equal(alphaAt(d, 15), 0);
  assert.equal(alphaAt(d, 10), 1); assert.equal(alphaAt(d, 12), 1); assert.ok(alphaAt(d, 13.9) < 1);
});
test("the schema accepts good drawings and rejects bad ones", () => {
  assert.ok(drawingsSchema.safeParse([{ id: "a", kind: "arrow", t: 1, dur: 5, color: "#c9f53b", pts: [[1, 2], [3, 4]] }]).success);
  assert.ok(!drawingsSchema.safeParse([{ id: "a", kind: "nuke", t: 1, dur: 5, color: "#c9f53b", pts: [] }]).success);
  assert.ok(!drawingsSchema.safeParse([{ id: "a", kind: "arrow", t: 1, dur: 5, color: "red", pts: [] }]).success);
  assert.ok(!drawingsSchema.safeParse(Array.from({ length: 301 }, (_, i) => ({ id: `${i}`, kind: "line", t: 0, dur: 1, color: "#000000", pts: [] }))).success);
});
test("assistant offers passing options only to teammates with space", () => {
  const s = suggest(doc, 0, 0), opt = s.find((x) => x.id === "options")!;
  assert.ok(opt);
  const links = opt.make(0).filter((d) => d.kind === "link");
  assert.deepEqual(links.map((d) => d.ids![1]), [2], "player 3 is marked by 4, player 2 is free");
  assert.ok(autoMoment(doc, 0, 0, 3).some((d) => d.kind === "backline"));
});
test("a click finds the player under it", () => {
  assert.equal(playerAt(doc, 0, 120, 150), 1);
  assert.equal(playerAt(doc, 0, 1500, 900), null);
});
