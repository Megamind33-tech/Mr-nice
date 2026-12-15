import { test } from "node:test";
import assert from "node:assert/strict";
import { attackDirection, controlGrid, convexHull, pressers, speedColor, teamShape, trail, type AnalysisDoc } from "../src/lib/analysis-lenses.ts";

test("space control: each cell goes to the nearest player's team", () => {
  const g = controlGrid([{ id: 1, x: 10, y: 35, team: 0 }, { id: 2, x: 110, y: 35, team: 1 }], [12, 7], 120, 70);
  assert.equal(g[3 * 12 + 0], 0); // far left, middle row
  assert.equal(g[3 * 12 + 11], 1); // far right
  assert.equal(controlGrid([{ id: 1, x: 10, y: 35, team: 0 }], [12, 7], 120, 70).every((v) => v === -1), true); // one team: nothing to compare
});

test("convex hull drops interior points", () => {
  const h = convexHull([[0, 0], [10, 0], [10, 10], [0, 10], [5, 5], [5, 2]]);
  assert.equal(h.length, 4);
});

test("team shape: back line, depth and width exclude the goalkeeper", () => {
  const team0 = [[5, 35], [30, 10], [30, 30], [30, 40], [30, 60], [50, 20], [50, 50]].map(([x, y], i) => ({ id: i, x, y, team: 0 }));
  const s = teamShape(team0, 0, 1)!; // attacking toward +x: the deepest (x=5) is the goalkeeper
  assert.equal(s.line, 30);
  assert.equal(s.width, 50);
  assert.equal(s.depth, 20);
  assert.equal(teamShape(team0.slice(0, 3), 0, 1), null);
});

test("pressing: only opponents within the radius are counted", () => {
  const ps = [{ id: 1, x: 50, y: 35, team: 0 }, { id: 2, x: 53, y: 35, team: 1 }, { id: 3, x: 80, y: 35, team: 1 }, { id: 4, x: 51, y: 36, team: 0 }];
  assert.deepEqual(pressers(ps, 1).map((p) => p.id), [2]);
  assert.deepEqual(pressers(ps, null), []);
});

test("attack direction: a side that sits near x=0 attacks toward the far end", () => {
  const doc = { tracks: { "1": { role: "player", team: 0, frames: 9 }, "2": { role: "player", team: 1, frames: 9 } }, pitch: { length: 120, teams: { "1": 0, "2": 1 }, stats: { "1": { avg: [30, 35] }, "2": { avg: [90, 35] } } } } as unknown as AnalysisDoc;
  assert.equal(attackDirection(doc, 0), 1);
  assert.equal(attackDirection(doc, 1), -1);
});

test("trail follows one track over the last seconds", () => {
  const frames = [0, 1, 2, 3].map((i) => ({ p: [[7, i, i * 2, 0]] as [number, number, number, number][] }));
  assert.deepEqual(trail(frames, 7, 3, 1, 0.2).length, 4); // 5 frames wanted, only 4 exist
  assert.deepEqual(trail(frames, 99, 3, 1, 0.2), []);
});

test("speed colour runs from blue (still) to red (sprint)", () => {
  assert.match(speedColor(0), /^hsl\(210/);
  assert.match(speedColor(40), /^hsl\(0 /);
});
