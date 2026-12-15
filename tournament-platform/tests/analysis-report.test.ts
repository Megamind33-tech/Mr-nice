import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReport, talkingPoints } from "../src/lib/analysis-report.ts";

// 20 s of play at 1 sample/s. Figure 1 (team 0) runs 5 m/s in the first half, 2 m/s in the second. Team 0 has the ball first, team 1 later.
const frames = Array.from({ length: 20 }, (_, i) => ({ t: i }));
const pf = frames.map((f, i) => ({ p: [[1, i < 10 ? i * 5 : 45 + (i - 10) * 2, 30], [2, 100, 30]] as [number, number, number][], b: null, c: i < 10 ? 1 : 2, pr: [], sp: 0.6 }));
const doc = { frames, pitch: { frames: pf, teams: { "1": 0, "2": 1 }, events: [{ t: 3, kind: "recovery", team: 0, track: 1, x: 0, y: 0 }, { t: 15, kind: "recovery", team: 1, track: 2, x: 0, y: 0 }], possession: [0.5, 0.5], stats: {}, grid: [24, 14], keyframes: 1 } } as never;

test("halves are measured separately", () => {
  const r = buildReport(doc, 10)!;
  assert.deepEqual(r.first.possession, [1, 0]); assert.deepEqual(r.second!.possession, [0, 1]);
  assert.deepEqual(r.first.won, [1, 0]); assert.deepEqual(r.second!.won, [0, 1]);
  const p = r.players.find((x) => x.id === 1)!;
  assert.ok(p.a.distance > p.b!.distance && Math.abs(p.a.top - 18) < 0.1);
});
test("no split means a single report", () => {
  const r = buildReport(doc, null)!;
  assert.equal(r.second, null); assert.equal(r.split, null);
});
test("talking points say plain things", () => {
  const pts = talkingPoints(buildReport(doc, 10)!, 0, (i) => `#${i}`);
  assert.ok(pts.length >= 3 && pts.some((x) => /ball/.test(x)));
});
