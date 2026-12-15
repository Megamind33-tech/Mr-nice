import { test } from "node:test";
import assert from "node:assert/strict";
import { extractMetrics, groupOf, playerProfile, rateMatch, type Line, type Metrics } from "../src/lib/player-rating.ts";

const base: Metrics = { seconds: 3600, distanceM: 6300, avgKmh: 6.3, topKmh: 28, sprints: 8, highIntensityM: 540, accelerations: 30, decelerations: 28, powerWkg: 11, passes: 30, forwardPct: 40, won: 2, lost: 4, lostOwnThird: 0, shots: 0, goals: 0, keyPasses: 0 };
const peers = (n = 8): Metrics[] => Array.from({ length: n }, (_, i) => ({ ...base, distanceM: 5600 + i * 150, highIntensityM: 400 + i * 30, topKmh: 26 + i * 0.4, passes: 20 + i * 2 }));

test("a player who runs more than the team and creates chances rates above one who does not", () => {
  const busy = rateMatch({ ...base, distanceM: 7600, highIntensityM: 800, topKmh: 31, goals: 1, shots: 3, keyPasses: 2, won: 4 }, peers(), "Midfielder");
  const quiet = rateMatch({ ...base, distanceM: 5000, highIntensityM: 250, topKmh: 25, lost: 9, lostOwnThird: 3 }, peers(), "Midfielder");
  assert.ok(busy.rating! > quiet.rating!, `${busy.rating} vs ${quiet.rating}`);
  assert.ok(busy.rating! > 60 && quiet.rating! < 60);
  assert.equal(busy.basis, "team");
});
test("every rating can be explained: the parts add up to the rating", () => {
  const r = rateMatch({ ...base, goals: 1, shots: 2, keyPasses: 1 }, peers(), "Forward");
  const sum = 6 + r.parts.reduce((a, p) => a + p.points, 0);
  assert.ok(Math.abs(r.rating! - Math.round(sum * 10)) <= 1);
  assert.ok(r.parts.every((p) => p.evidence.length > 3));
});
test("goalkeepers are rated on shot stopping, not running, and need the ball tracked", () => {
  const good = rateMatch({ ...base, seconds: 5400, distanceM: 3000, faced: 7, conceded: 0, won: 2, lost: 0 }, peers(), "Goalkeeper");
  const poor = rateMatch({ ...base, seconds: 5400, distanceM: 3000, faced: 7, conceded: 4, lost: 4, lostOwnThird: 2 }, peers(), "Goalkeeper");
  assert.ok(good.rating! > 70 && poor.rating! < 55 && good.rating! > poor.rating!);
  assert.deepEqual(good.parts.map((p) => p.key).sort(), ["clean", "distribution", "saves", "won"]);
  assert.ok(!good.parts.some((p) => p.key === "work" || p.key === "speed"), "running does not count for a keeper");
  const none = rateMatch({ ...base, faced: 3, conceded: 1 }, peers(), "Goalkeeper", false);
  assert.equal(none.rating, null);
  assert.match(none.reason!, /ball is tracked/);
});
test("short appearances are not rated, with the reason said", () => {
  const short = rateMatch({ ...base, seconds: 120 }, peers(), "Midfielder");
  assert.equal(short.rating, null);
  assert.match(short.reason!, /under five minutes/);
});
test("with too few teammates it falls back to a general benchmark and says so", () => {
  assert.equal(rateMatch(base, peers(2), "Midfielder").basis, "benchmark");
});
test("defenders are credited more for winning the ball than forwards", () => {
  const m = { ...base, won: 5 };
  const d = rateMatch(m, peers(), "Defender").parts.find((p) => p.key === "won")!.points;
  const f = rateMatch(m, peers(), "Forward").parts.find((p) => p.key === "won")!.points;
  assert.ok(d > f);
  assert.equal(groupOf("Centre back"), "defender");
  assert.equal(groupOf("Striker"), "forward");
});
test("a player's profile compares matches and words the evidence", () => {
  const mk = (i: number, d: number, top: number): Line => ({ matchId: `m${i}`, playedOn: `2026-0${i}-01`, opponent: `Club ${i}`, metrics: { ...base, distanceM: d, topKmh: top }, rating: 60 + i });
  const p = playerProfile([mk(1, 5400, 27), mk(2, 5500, 27.5), mk(3, 6600, 30), mk(4, 6800, 30.5)], 90)!;
  assert.equal(p.matches, 4);
  assert.ok(p.trend.mPerMin! > 5 && p.trend.topKmh! > 4);
  assert.equal(p.best.topKmh?.matchId, "m4");
  assert.ok(p.evidence.some((e) => /Work rate is up/.test(e)) && p.evidence.some((e) => /above the club/.test(e)) && p.evidence.some((e) => /Quickest recorded: 30.5 km\/h against Club 4/.test(e)));
  assert.equal(playerProfile([{ ...mk(1, 100, 10), metrics: { ...base, seconds: 60 } }]), null);
  assert.equal(playerProfile([mk(1, 5400, 27), mk(2, 5500, 27.5)])!.trend.mPerMin, null, "two matches are too few for a trend");
});
test("metrics are read from an analysis, skipping referees", () => {
  const doc = {
    schema: 1, video: { fps: 1, width: 1, height: 1, frames: 5, stride: 1 },
    tracks: { 1: { role: "player", team: 0, frames: 1 }, 2: { role: "referee", team: null, frames: 1 }, 3: { role: "goalkeeper", team: 1, frames: 1 } },
    frames: [0, 1, 2, 3, 4].map((i) => ({ f: i, t: i, tracks: [], ball: null })),
    pitch: { length: 120, width: 70, grid: [24, 14], teams: { 1: 0, 3: 1 }, frames: [0, 1, 2, 3, 4].map((i) => ({ p: [], b: null, c: i < 3 ? 1 : 3, pr: 0, sp: null })), events: [], possession: [0.5, 0.5], keyframes: 1,
      stats: { 1: { distance_m: 3000, top_speed_kmh: 29.3, sprints: 5, seconds: 1800, avg: [50, 35], heat: [] }, 2: { distance_m: 100, top_speed_kmh: 10, sprints: 0, seconds: 100, avg: [0, 0], heat: [] }, 3: { distance_m: 800, top_speed_kmh: 15, sprints: 0, seconds: 1800, avg: [0, 0], heat: [] } },
      physical: { players: { 1: { bands_m: {}, high_intensity_m: 210.4, accelerations: 12, decelerations: 11, avg_power_wkg: 9.84 } }, teams: {} } },
  } as never;
  const out = extractMetrics(doc);
  assert.deepEqual(out.map((o) => o.track).sort(), [1, 3]);
  const p = out.find((o) => o.track === 1)!;
  assert.equal(p.metrics.avgKmh, 6);
  assert.equal(p.metrics.topKmh, 29.3);
  assert.equal(p.metrics.highIntensityM, 210);
  assert.equal(out.find((o) => o.track === 3)!.goalkeeper, true);
});

import { buildPublication, mayShow } from "../src/lib/analysis-publish.ts";
const pubDoc = () => ({
  schema: 1, video: { fps: 1, width: 1, height: 1, frames: 5, stride: 1 },
  tracks: { 1: { role: "player", team: 0, frames: 1 }, 2: { role: "player", team: 0, frames: 1 }, 3: { role: "player", team: 1, frames: 1 }, 4: { role: "goalkeeper", team: 0, frames: 1 } },
  frames: [0, 1, 2, 3, 4].map((i) => ({ f: i, t: i, tracks: [], ball: null })),
  pitch: { length: 120, width: 70, grid: [24, 14], teams: { 1: 0, 2: 0, 3: 1, 4: 0 }, frames: [0, 1, 2, 3, 4].map((i) => ({ p: [], b: null, c: i < 3 ? 1 : 3, pr: 0, sp: null })), events: [], possession: [0.6, 0.4], keyframes: 1,
    stats: Object.fromEntries([1, 2, 3, 4].map((i) => [i, { distance_m: 4000 + i * 300, top_speed_kmh: 27 + i, sprints: i, seconds: 1800, avg: [50, 35], heat: [] }])) },
}) as never;

test("only our linked players are sent, once each, with the team numbers from our side", () => {
  const squad = [{ id: "p1", position: "Midfielder" }, { id: "p2", position: "Defender" }, { id: "gk", position: "Goalkeeper" }];
  const pub = buildPublication({ doc: pubDoc(), ownTeam: 0, halftimeSec: null, dismissed: [], mapping: { 1: "p1", 2: "p1", 3: "p2", 4: "gk" }, squad })!;
  assert.deepEqual(pub.rows.map((r) => r.playerId).sort(), ["gk", "p1"], "figure 3 is the opponent, figure 2 repeats p1");
  assert.equal(pub.rows.find((r) => r.playerId === "gk")!.rating, null, "goalkeepers are not rated from running");
  assert.equal(pub.us.possession, 60);
  assert.equal(buildPublication({ doc: pubDoc(), ownTeam: 1, halftimeSec: null, dismissed: [], mapping: { 3: "p2" }, squad })!.us.possession, 40);
});
test("training stays private: public sees none, the player sees all of theirs, a club only its own sessions", () => {
  const t = { matchId: null, matchStatus: null, jobClub: "old" };
  assert.equal(mayShow(t, "none"), false);
  assert.equal(mayShow(t, { all: true }), true, "the player sees their own training from any club");
  assert.equal(mayShow(t, { clubId: "old" }), true);
  assert.equal(mayShow(t, { clubId: "new" }), false, "after a transfer the new club cannot read the old club's training");
  assert.equal(mayShow({ matchId: "m", matchStatus: "unverified" }, "none"), true, "friendlies and exhibitions are shared");
  assert.equal(mayShow({ matchId: "m", matchStatus: "disputed" }, { all: true }), false);
});

import { implausible, roleMismatch } from "../src/lib/player-rating.ts";
test("numbers no footballer reaches are held back, never published, and not averaged in", () => {
  assert.match(implausible({ ...base, topKmh: 46 })!, /faster than any footballer/);
  assert.match(implausible({ ...base, distanceM: 19000, seconds: 20000 })!, /beyond a normal match/);
  assert.equal(implausible({ ...base }), null);
  assert.equal(implausible({ ...base, seconds: 100, topKmh: 60 }), null, "too short to judge");
  const squad = [{ id: "p1", position: "Midfielder" }, { id: "p2", position: "Midfielder" }];
  const doc = pubDoc() as { pitch: { stats: Record<string, { top_speed_kmh: number }> } };
  doc.pitch.stats["1"].top_speed_kmh = 52;
  const pub = buildPublication({ doc: doc as never, ownTeam: 0, halftimeSec: null, dismissed: [], mapping: { 1: "p1", 2: "p2" }, squad })!;
  const bad = pub.rows.find((r) => r.playerId === "p1")!;
  assert.equal(bad.needsReview, true);
  assert.equal(bad.rating, null);
  assert.equal(pub.rows.find((r) => r.playerId === "p2")!.needsReview, false);
  assert.equal(mayShow({ matchId: "m", matchStatus: null, needsReview: true }, "none"), false, "never on a public page");
  assert.equal(mayShow({ matchId: "m", matchStatus: null, needsReview: true, jobClub: "c" }, { clubId: "c" }), true, "the club and the player can see it to fix it");
});
test("a goalkeeper figure linked to an outfield player, or the reverse, is held back", () => {
  assert.match(roleMismatch(true, "Forward")!, /goalkeeper figure is linked to a Forward/);
  assert.match(roleMismatch(false, "Goalkeeper")!, /outfield figure/);
  assert.equal(roleMismatch(true, "Goalkeeper"), null);
  assert.equal(roleMismatch(false, "Defender"), null);
});
test("a ball that is mostly lost is said so beside the rating, and counts for nothing", () => {
  const r = rateMatch(base, peers(), "Midfielder", true, 0.4);
  const q = r.parts.find((p) => p.key === "quality")!;
  assert.equal(q.points, 0);
  assert.match(q.evidence, /seen in 40% of the video/);
  assert.equal(rateMatch(base, peers(), "Midfielder", true, 0.9).parts.some((p) => p.key === "quality"), false);
});

import { momentsFrom } from "../src/lib/analysis-moments.ts";
test("moments are found by the system, each on the figure that did it, and unlinked or opposing ones are skipped", () => {
  const ev = (kind: string, t: number, team: number, by: number | null) => ({ id: `${kind}-${t}`, kind, t, team, by, x: 0, y: 0, confidence: 0.8, note: "" }) as never;
  const events = [ev("shot", 100, 0, 2), ev("goal", 100, 0, 2), ev("shot", 300, 0, 2), ev("shot", 500, 1, 9), ev("shot", 700, 0, 5)];
  const passes = [{ t: 97, team: 0, by: 1, rcv: 2 }, { t: 297, team: 0, by: 1, rcv: 2 }];
  const m = momentsFrom({ events, passes, ownTeam: 0, mapping: { 1: "p1", 2: "p2" } });
  const by = (id: string) => m.filter((x) => x.playerId === id).map((x) => x.label).sort();
  assert.deepEqual(by("p2"), ["Goal", "Shot"], "the scorer gets the goal, the other shooter a shot");
  assert.deepEqual(by("p1"), ["Assist", "Key pass"], "the passer is credited, not the shooter");
  assert.equal(m.some((x) => x.trackId === 9 || x.trackId === 5), false, "an opponent, and a figure nobody is linked to, get nothing");
  const goal = m.find((x) => x.label === "Goal")!;
  assert.ok(goal.startSec === 94 && goal.endSec === 104);
  const assist = m.find((x) => x.label === "Assist")!;
  assert.ok(assist.startSec === 94 && assist.endSec === 105, "from just before the pass to just after the finish");
});

import { figuresOf, readiness, readinessText } from "../src/lib/analysis-readiness.ts";
test("the coach is told who will be left out: no team, unlinked players, and one player linked twice", () => {
  const f = (track: number, team: number, seconds: number, goalkeeper = false) => ({ track, team, seconds, goalkeeper });
  const figs = [f(1, 0, 3000), f(2, 0, 3000), f(3, 0, 3000, true), f(4, 0, 100), f(5, 1, 3000), f(6, 0, 2000)];
  const squad = new Set(["p1", "p2", "gk"]);
  const none = readiness(figs, null, {}, squad);
  assert.equal(readinessText(none).level, "blocked");
  assert.match(readinessText(none).lines[0], /which team/);
  const some = readiness(figs, 0, { 1: "p1", 2: "p2" }, squad);
  assert.equal(some.total, 4, "the 100 second figure and the other team do not count");
  assert.equal(some.linked, 2);
  assert.deepEqual(some.unlinked.map((u) => u.track), [3, 6], "longest first");
  assert.equal(readinessText(some).short, "2 of 4 not linked");
  assert.match(readinessText(some).lines[0], /2 of 4 players on your team are not linked/);
  const dbl = readiness(figs, 0, { 1: "p1", 2: "p1", 3: "gk", 6: "p2" }, squad);
  assert.equal(dbl.doubled, 1);
  assert.match(readinessText(dbl).lines.join(" "), /linked to two figures/);
  const all = readiness(figs, 0, { 1: "p1", 2: "p2", 3: "gk", 6: "p2" }, squad);
  assert.equal(all.unlinked.length, 0);
  const gone = readiness(figs, 0, { 1: "removed-player", 2: "p2", 3: "gk", 6: "p1" }, squad);
  assert.equal(gone.unlinked.length, 1, "a link to a player no longer in the squad counts as not linked");
  assert.equal(figuresOf(null).length, 0);
});

import { mergeMetrics } from "../src/lib/player-rating.ts";
import { publicOk } from "../src/lib/analysis-publish.ts";
test("T6: a player linked to two figures gets their time and counts added, not dropped", () => {
  const squad = [{ id: "p1", position: "Midfielder" }];
  const one = buildPublication({ doc: pubDoc(), ownTeam: 0, halftimeSec: null, dismissed: [], mapping: { 1: "p1" }, squad })!.rows[0].metrics;
  const both = buildPublication({ doc: pubDoc(), ownTeam: 0, halftimeSec: null, dismissed: [], mapping: { 1: "p1", 2: "p1" }, squad })!;
  assert.equal(both.rows.length, 1);
  const m = both.rows[0].metrics;
  assert.equal(m.seconds, 3600);
  assert.equal(m.distanceM, one.distanceM + 4600, "figure 1 (4300 m) plus figure 2 (4600 m)");
  assert.equal(m.topKmh, 29, "best top speed, not the sum");
  const a = { ...one, seconds: 600, avgKmh: 6, powerWkg: null, forwardPct: null, faced: 2 }, b = { ...one, seconds: 300, avgKmh: 9, powerWkg: 10, forwardPct: 50 };
  const x = mergeMetrics(a, b);
  assert.equal(x.avgKmh, 7, "average speed is weighted by time seen");
  assert.equal(x.powerWkg, 10);
  assert.equal(x.faced, 2);
});
test("T4: the one public rule: hidden, switched off, or under 18 without consent means no public numbers", () => {
  const today = new Date("2026-06-01"), adult = "1990-01-01", kid = "2012-01-01";
  const ok = { hidden: false, analysisPublic: true, dateOfBirth: adult, guardianConsent: false };
  assert.equal(publicOk(ok, today), true);
  assert.equal(publicOk({ ...ok, hidden: true }, today), false);
  assert.equal(publicOk({ ...ok, analysisPublic: false }, today), false, "the player turned the public block off");
  assert.equal(publicOk({ ...ok, dateOfBirth: kid }, today), false);
  assert.equal(publicOk({ ...ok, dateOfBirth: kid, guardianConsent: true }, today), true);
  assert.equal(publicOk({ ...ok, dateOfBirth: kid, guardianConsent: true, hidden: true }, today), false, "consent withdrawn is a live check, never cached");
});
test("C7: youth and women's players are not rated against the adult men's benchmark when teammates are too few", () => {
  const m = { seconds: 4000, distanceM: 9000, avgKmh: 8, topKmh: 28, sprints: 5, highIntensityM: 600, accelerations: 10, decelerations: 10, powerWkg: null, passes: 30, forwardPct: 40, won: 3, lost: 3, lostOwnThird: 0, shots: 0, goals: 0, keyPasses: 0 };
  const squad = [{ id: "p1", position: "Midfielder", benchmarkOk: false }];
  const r = buildPublication({ doc: pubDoc(), ownTeam: 0, halftimeSec: null, dismissed: [], mapping: { 1: "p1" }, squad })!.rows[0];
  assert.equal(r.rating, null);
  assert.match(r.reason ?? "", /adult men/);
  assert.notEqual(rateMatch(m, [], "Midfielder", true, null, true).rating, null, "adults still get the benchmark");
});

import { calibration, MIN_PAIRS } from "../src/lib/rating-calibration.ts";
test("D8: calibration says when there is too little data, when the system tracks coaches, and when it is biased or weak", () => {
  assert.equal(calibration([]).verdict.level, "need-more");
  const mk = (n: number, f: (i: number) => [number, number]) => Array.from({ length: n }, (_, i) => { const [system, coach] = f(i); return { system, coach, position: i % 2 ? "Defender" : "Midfielder" }; });
  assert.equal(calibration(mk(10, (i) => [60 + i, 60 + i])).verdict.level, "need-more", "agreement on 10 is still too few");
  const good = calibration(mk(MIN_PAIRS, (i) => [50 + i, 50 + i + (i % 3 === 0 ? 3 : -3)]));
  assert.equal(good.verdict.level, "good"); assert.ok(good.correlation! > 0.9); assert.equal(good.within1, 100);
  const biased = calibration(mk(MIN_PAIRS, (i) => [70 + i, 55 + i]));
  assert.equal(biased.verdict.level, "biased"); assert.equal(biased.meanDiff, 1.5);
  const weak = calibration(mk(MIN_PAIRS, (i) => [50 + ((i * 7) % 40), 50 + ((i * 13) % 40)]));
  assert.equal(weak.verdict.level, "weak");
  assert.deepEqual(good.byGroup.map((g) => g.group).sort(), ["Defenders", "Midfielders"]);
});
