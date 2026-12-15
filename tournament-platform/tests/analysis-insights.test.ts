import { test } from "node:test";
import assert from "node:assert/strict";
import { readGame, formationOf } from "../src/lib/analysis-insights.ts";

// Team 0 attacks towards +x. Players 1-5 are team 0, 6-10 team 1 (6 is the carrier later). One sample per second.
function build() {
  const frames: { t: number; f: number; tracks: never[]; ball: null }[] = [];
  const pf: { p: [number, number, number, number][]; b: [number, number] | null; c: number | null; pr: number; sp: number | null }[] = [];
  const carriers = [1, 2, 3, 3, 6, 6, 7, 7, 7, 7]; // 1->2->3 (two passes), then team 1 wins it (6), passes 6->7, then drives it forward
  const bx = [20, 35, 50, 52, 55, 60, 40, 30, 20, 10];
  for (let i = 0; i < 10; i++) {
    frames.push({ t: i, f: i, tracks: [], ball: null });
    const ps: [number, number, number, number][] = [];
    for (let k = 1; k <= 5; k++) ps.push([k, 10 + k * 12 + i, 20 + k * 6, 0]);
    for (let k = 6; k <= 10; k++) ps.push([k, 60 + (k - 6) * 8 - i * 2, 20 + (k - 6) * 6, 0]);
    pf.push({ p: ps, b: [bx[i], 35], c: carriers[i], pr: 0, sp: null });
  }
  const teams: Record<string, number> = {}; const tracks: Record<string, unknown> = {}; const stats: Record<string, unknown> = {};
  for (let k = 1; k <= 10; k++) { teams[k] = k <= 5 ? 0 : 1; tracks[k] = { role: "player", team: k <= 5 ? 0 : 1, frames: 10 }; stats[k] = { distance_m: 100, top_speed_kmh: 20, sprints: 1, seconds: 60, avg: [k <= 5 ? 30 + k * 5 : 80 - (k - 6) * 5, 30], heat: [] }; }
  return { schema: 1, video: { fps: 25, width: 1, height: 1, frames: 250, stride: 25 }, tracks, frames, pitch: { length: 120, width: 70, grid: [24, 14], teams, frames: pf, stats, events: [], possession: [0.5, 0.5], keyframes: 1 } } as never;
}

test("passes, turnovers and possession are read from the carrier", () => {
  const r = readGame(build())!;
  assert.ok(r.teams[0].passes >= 2, "team 0 passes 1->2->3");
  assert.equal(r.turnovers.filter((o) => o.loser === 0).length, 1);
  assert.ok(r.teams[1].regained >= 1);
  assert.ok(r.teams[0].possession! > 0 && r.teams[1].possession! > 0);
});
test("half filter limits the window", () => {
  const all = readGame(build())!, early = readGame(build(), 0, 3)!;
  assert.ok(early.teams[0].passes < all.teams[0].passes + 1 && early.teams[1].regained === 0);
});
test("formation is read from lines of players", () => {
  assert.equal(formationOf([25, 28, 27, 26, 50, 52, 49, 51, 80, 82]), "4-4-2");
  assert.equal(formationOf([25, 28, 27, 26, 50, 52, 49, 80, 82, 78]), "4-3-3");
  assert.equal(formationOf([1, 2, 3]), null);
});
test("findings carry the moments that show them", () => {
  const r = readGame(build())!;
  for (const f of r.findings) { assert.ok(f.title && f.detail); assert.ok(Array.isArray(f.evidence)); }
});
