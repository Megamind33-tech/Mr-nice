import { test } from "node:test";
import assert from "node:assert/strict";
import { countEvents, detectEvents, setUpPass } from "../src/lib/analysis-events.ts";


// Team 0 attacks towards +x (its players average further left). Builds a match from ball samples and a player layout.
type B = [number, number] | null;
function build(ball: B[], layout: (i: number) => [number, number][] = () => []) {
  const frames = ball.map((_, i) => ({ f: i, t: i, tracks: [], ball: null }));
  const teams: Record<string, number> = {}, tracks: Record<string, unknown> = {}, stats: Record<string, unknown> = {};
  for (let k = 1; k <= 20; k++) { teams[k] = k <= 10 ? 0 : 1; tracks[k] = { role: "player", team: k <= 10 ? 0 : 1, frames: 1 }; stats[k] = { avg: [k <= 10 ? 40 : 80, 35], seconds: 100, distance_m: 0, top_speed_kmh: 0, sprints: 0, heat: [] }; }
  const pf = ball.map((b, i) => {
    const extra = layout(i);
    const p = Array.from({ length: 20 }, (_, k) => (extra[k] ? [k + 1, extra[k][0], extra[k][1], 0] : [k + 1, k < 10 ? 30 + k * 2 : 70 + (k - 10) * 2, 10 + k * 2.5, 0]));
    return { p, b, c: null, pr: 0, sp: null };
  });
  return { schema: 1, video: { fps: 25, width: 1, height: 1, frames: 1, stride: 25 }, tracks, frames, pitch: { length: 120, width: 70, grid: [24, 14], teams, frames: pf, stats, events: [], possession: [0.5, 0.5], keyframes: 1 } } as never;
}
const still = (x: number, y: number, n = 4): B[] => Array.from({ length: n }, () => [x, y] as B);
const kinds = (b: B[], layout?: (i: number) => [number, number][]) => detectEvents(build(b, layout)).map((e) => e.kind);

test("a corner is a ball held in the corner with players in the box", () => {
  const box = () => Array.from({ length: 20 }, (_, k) => (k < 10 ? [112 + (k % 4), 28 + k] : [110, 30 + (k - 10)])) as [number, number][];
  const ev = detectEvents(build([...still(60, 35, 2), ...still(119.2, 0.8, 4)], box)).find((e) => e.kind === "corner");
  assert.ok(ev && ev.team === 0, "the team attacking +x takes it");
});
test("a throw-in is the ball on the touchline", () => assert.ok(kinds([[60, 35], ...still(50, 0.4, 3)]).includes("throw_in")));
test("a penalty is the ball on the spot with few players near", () => {
  const far = () => Array.from({ length: 20 }, (_, k) => [70 + (k % 5) * 3, 20 + k]) as [number, number][];
  assert.ok(kinds(still(109, 35, 4), far).includes("penalty"));
});
test("a kick-off is the ball at the centre with teams in their own halves", () => {
  const own = () => Array.from({ length: 20 }, (_, k) => (k < 10 ? [20 + k * 3, 10 + k * 5] : [70 + (k - 10) * 4, 10 + (k - 10) * 5])) as [number, number][];
  assert.ok(kinds(still(60, 35, 4), own).includes("kick_off"));
});
test("a hard strike at goal is a shot and the ball reaching the goal makes it a goal", () => {
  const ball: B[] = [[60, 35], [80, 35], [105, 35], [119.5, 35], [119.5, 35], [119.5, 35]];
  const ev = detectEvents(build(ball));
  assert.ok(ev.some((e) => e.kind === "shot" && e.team === 0));
  assert.ok(ev.some((e) => e.kind === "goal" && e.team === 0));
  assert.equal(countEvents(ev, 0).shots >= 1, true);
});
test("a slow pass towards goal is not a shot", () => assert.ok(!kinds([[60, 35], [66, 35], [72, 35], [78, 35]]).includes("shot")));
test("no ball, no events", () => assert.deepEqual(detectEvents(build([null, null, null])), []));

test("a goal shows up in the read of the game for both sides", async () => {
  const { readGame } = await import("../src/lib/analysis-insights.ts");
  const doc = build([[60, 35], [80, 35], [105, 35], [119.5, 35], [119.5, 35], [119.5, 35]]);
  const r = readGame(doc);
  assert.ok(r);
  assert.ok(r.findings.some((f) => f.team === 0 && f.kind === "strength" && /Scored/.test(f.title)));
  assert.ok(r.findings.some((f) => f.team === 1 && f.kind === "weakness" && /Conceded/.test(f.title)));
});

test("a removed goal drops out of the read of the game", async () => {
  const { readGame } = await import("../src/lib/analysis-insights.ts");
  const doc = build([[60, 35], [80, 35], [105, 35], [119.5, 35], [119.5, 35], [119.5, 35]]);
  const ids = detectEvents(doc).map((e) => e.id);
  const r = readGame(doc, 0, Infinity, ids);
  assert.ok(r && !r.findings.some((f) => /Scored|Conceded/.test(f.title)));
});

test("a shot and goal are credited to the player who had the ball", () => {
  const doc = build([[60, 35], [80, 35], [105, 35], [119.5, 35], [119.5, 35], [119.5, 35]]) as { pitch: { frames: { c: number | null }[] } };
  doc.pitch.frames[1].c = 4;
  const ev = detectEvents(doc as never);
  assert.equal(ev.find((e) => e.kind === "shot")?.by, 4);
  assert.equal(ev.find((e) => e.kind === "goal")?.by, 4);
});

test("the pass before a shot is found in the passes list", async () => {
  const { readGame } = await import("../src/lib/analysis-insights.ts");
  const doc = build([[60, 35], [80, 35], [105, 35], [119.5, 35], [119.5, 35], [119.5, 35]]) as { pitch: { frames: { c: number | null }[] } };
  [3, 3, 4, 4, 4, 4].forEach((c, i) => { doc.pitch.frames[i].c = c; });
  const r = readGame(doc as never);
  const shot = detectEvents(doc as never).find((e) => e.kind === "shot");
  assert.ok(r && shot && shot.by === 4);
  assert.equal(setUpPass(shot, r.passes)?.by, 3);
});

function threeShots(withPass: boolean) {
  const block: B[] = [[60, 35], [80, 35], [105, 35], [119.5, 35], [60, 35], [60, 35]];
  const doc = build([...block, ...block, ...block]) as { pitch: { frames: { c: number | null }[] } };
  doc.pitch.frames.forEach((f, i) => { const k = i % 6; f.c = k === 0 ? (withPass ? 3 : 4) : k <= 3 ? 4 : null; });
  return doc;
}
test("three shots that each follow a pass are a strength, and shots with no pass before them are a weakness", async () => {
  const { readGame } = await import("../src/lib/analysis-insights.ts");
  const good = readGame(threeShots(true) as never);
  assert.ok(good?.findings.some((f) => f.team === 0 && /Creates chances with its passing/.test(f.title)));
  const bad = readGame(threeShots(false) as never);
  assert.ok(bad?.findings.some((f) => f.team === 0 && /without a build-up pass/.test(f.title)));
});

test("the halftime report counts key passes per half", async () => {
  const { buildReport } = await import("../src/lib/analysis-report.ts");
  const doc = threeShots(true) as never;
  const r = buildReport(doc, 9);
  assert.ok(r && r.second);
  assert.equal(r.first.keyPasses[0] + r.second.keyPasses[0], 3);
  assert.ok(r.first.keyPasses[0] >= 1 && r.second.keyPasses[0] >= 1);
  const none = buildReport(doc, 9, detectEvents(doc).map((e) => e.id));
  assert.equal(none!.first.keyPasses[0] + none!.second!.keyPasses[0], 0);
});

test("the full-time report adds up both halves and says so in plain words", async () => {
  const { buildReport, fullTimePoints } = await import("../src/lib/analysis-report.ts");
  const doc = threeShots(true) as never;
  const r = buildReport(doc, 9)!;
  assert.ok(r.whole);
  assert.equal(r.whole.keyPasses[0], r.first.keyPasses[0] + r.second!.keyPasses[0]);
  assert.equal(r.whole.shots[0], 3);
  assert.equal(r.whole.goals[0], 3);
  const pts = fullTimePoints(r, 0, (id) => `Player ${id}`);
  assert.ok(pts.some((p) => /Player 4 scored 3 times/.test(p)));
  assert.ok(pts.some((p) => /We scored 3 to their 0/.test(p)) && pts.some((p) => /3 of our passes set up a shot/.test(p)));
  assert.equal(buildReport(doc, null)!.whole, null);
});

test("the report names who scored and who set shots up", async () => {
  const { buildReport, talkingPoints } = await import("../src/lib/analysis-report.ts");
  const r = buildReport(threeShots(true) as never, null)!;
  const c4 = r.credits.find((c) => c.id === 4), c3 = r.credits.find((c) => c.id === 3);
  assert.equal(c4?.goals, 3);
  assert.equal(c4?.shots, 3);
  assert.equal(c3?.keyPasses, 3);
  const pts = talkingPoints(r, 0, (id) => `Player ${id}`);
  assert.ok(pts.some((p) => /Player 4 scored 3 times/.test(p)) && pts.some((p) => /Player 3 set up 3 shots/.test(p)));
});
