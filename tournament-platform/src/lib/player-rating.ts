/**
 * Data-based player numbers: per-match metrics worked out from the analysis, a rating built from them with every
 * part listed, and a profile that compares a player across matches. Pure functions, so they are tested here.
 *
 * The running part (distance, speed, sprints, accelerations) is the same for every sport. The football part (passes,
 * shots, ball won and lost) only applies when the analysis has a ball. Nothing here is a verdict: it is evidence the
 * coach can check against the clips, and the UI says so.
 */
import { readGame } from "./analysis-insights.ts";
import { detectEvents, setUpPass } from "./analysis-events.ts";
import type { AnalysisDoc } from "./analysis-lenses.ts";

export type Metrics = {
  seconds: number; distanceM: number; avgKmh: number; topKmh: number; sprints: number;
  highIntensityM: number; accelerations: number; decelerations: number; powerWkg: number | null;
  passes: number; forwardPct: number | null; won: number; lost: number; lostOwnThird: number;
  shots: number; goals: number; keyPasses: number;
  /** Goalkeepers only: shots the other side took and goals they scored while this keeper was on. Absent in older stored rows. */
  faced?: number; conceded?: number;
};
export type Extracted = { track: number; team: number; goalkeeper: boolean; metrics: Metrics };

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Two figures that are the same player (they left the frame and were tracked again): add their time and counts, keep the best top speed. */
export function mergeMetrics(a: Metrics, b: Metrics): Metrics {
  const sec = a.seconds + b.seconds, w = (x: number | null, y: number | null, wa: number, wb: number) =>
    x == null ? y : y == null ? x : wa + wb > 0 ? r1((x * wa + y * wb) / (wa + wb)) : x;
  const faced = a.faced == null && b.faced == null ? undefined : (a.faced ?? 0) + (b.faced ?? 0);
  const conceded = a.conceded == null && b.conceded == null ? undefined : (a.conceded ?? 0) + (b.conceded ?? 0);
  return {
    seconds: sec, distanceM: a.distanceM + b.distanceM, avgKmh: r1(sec > 0 ? (a.avgKmh * a.seconds + b.avgKmh * b.seconds) / sec : a.avgKmh),
    topKmh: Math.max(a.topKmh, b.topKmh), sprints: a.sprints + b.sprints, highIntensityM: a.highIntensityM + b.highIntensityM,
    accelerations: a.accelerations + b.accelerations, decelerations: a.decelerations + b.decelerations,
    powerWkg: w(a.powerWkg, b.powerWkg, a.seconds, b.seconds),
    passes: a.passes + b.passes, forwardPct: w(a.forwardPct, b.forwardPct, a.passes, b.passes), won: a.won + b.won, lost: a.lost + b.lost,
    lostOwnThird: a.lostOwnThird + b.lostOwnThird, shots: a.shots + b.shots, goals: a.goals + b.goals, keyPasses: a.keyPasses + b.keyPasses,
    ...(faced === undefined ? {} : { faced }), ...(conceded === undefined ? {} : { conceded }),
  };
}

/** Every tracked player's numbers for one analysed video. `dismissed` are moments the coach removed. */
export function extractMetrics(doc: AnalysisDoc, dismissed: readonly string[] = []): Extracted[] {
  const pitch = doc.pitch;
  if (!pitch) return [];
  let passes: ReturnType<typeof readGame> extends infer R ? (R extends { passes: infer P } ? P : never) : never = [] as never;
  let turnovers: NonNullable<ReturnType<typeof readGame>>["turnovers"] = [];
  let evs: ReturnType<typeof detectEvents> = [];
  try { const g = readGame(doc, 0, Infinity, dismissed); passes = (g?.passes ?? []) as never; turnovers = g?.turnovers ?? []; evs = detectEvents(doc).filter((e) => !dismissed.includes(e.id)); } catch { /* ball numbers stay empty */ }
  const out: Extracted[] = [];
  for (const [id, s] of Object.entries(pitch.stats)) {
    const tr = doc.tracks[id], team = pitch.teams[id];
    if (!tr || tr.role === "referee" || (team !== 0 && team !== 1)) continue;
    const n = Number(id), phys = pitch.physical?.players?.[id];
    const made = passes.filter((p: { by: number }) => p.by === n) as { kind: string }[];
    const shots = evs.filter((e) => e.kind === "shot" && e.by === n);
    out.push({
      track: n, team, goalkeeper: tr.role === "goalkeeper",
      metrics: {
        seconds: s.seconds, distanceM: s.distance_m, avgKmh: s.seconds > 0 ? r1((s.distance_m / s.seconds) * 3.6) : 0, topKmh: r1(s.top_speed_kmh), sprints: s.sprints,
        highIntensityM: Math.round(phys?.high_intensity_m ?? 0), accelerations: phys?.accelerations ?? 0, decelerations: phys?.decelerations ?? 0, powerWkg: phys ? r1(phys.avg_power_wkg) : null,
        passes: made.length, forwardPct: made.length >= 5 ? Math.round((made.filter((p) => p.kind === "forward").length / made.length) * 100) : null,
        won: turnovers.filter((o) => o.won === n).length, lost: turnovers.filter((o) => o.by === n).length, lostOwnThird: turnovers.filter((o) => o.by === n && o.third === 0).length,
        shots: shots.length, goals: evs.filter((e) => e.kind === "goal" && e.by === n).length,
        keyPasses: evs.filter((e) => e.kind === "shot" && setUpPass(e, passes as never)?.by === n).length,
        ...(tr.role === "goalkeeper" ? { faced: evs.filter((e) => e.kind === "shot" && e.team === 1 - team).length, conceded: evs.filter((e) => e.kind === "goal" && e.team === 1 - team).length } : {}),
      },
    });
  }
  return out;
}

export type Part = { key: string; label: string; points: number; evidence: string };
export type Rated = { rating: number | null; reason: string | null; parts: Part[]; basis: "team" | "benchmark" | null };

const MIN_SECONDS = 300; // less than five tracked minutes says too little
type Group = "defender" | "midfielder" | "forward" | "other";
export const groupOf = (position: string | null | undefined): Group => {
  const p = (position ?? "").toLowerCase();
  if (/back|defen|cb\b|lb\b|rb\b|sweeper/.test(p)) return "defender";
  if (/mid|\bcm\b|\bdm\b|\bam\b|winger|wing/.test(p) && !/forward/.test(p)) return "midfielder";
  if (/forward|striker|attack|\bst\b|\bcf\b/.test(p)) return "forward";
  return "other";
};
// How much each kind of contribution counts for a role. 1 is the standard weight.
const WEIGHT: Record<Group, { run: number; ball: number; win: number; attack: number }> = {
  defender: { run: 1, ball: 1, win: 1.4, attack: 0.7 },
  midfielder: { run: 1.1, ball: 1.2, win: 1.1, attack: 1 },
  forward: { run: 0.9, ball: 0.8, win: 0.8, attack: 1.2 },
  other: { run: 1, ball: 1, win: 1, attack: 1 },
};
const BENCH = { mPerMin: [105, 12], hiPerMin: [9, 5], top: [28, 3], passPer10: [4, 3] } as const; // [mean, spread] for adult outfield players

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const sd = (v: number[]) => { const m = mean(v); return Math.sqrt(mean(v.map((x) => (x - m) ** 2))); };
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** How far above or below the others this value is, in spreads. Uses the team when there are enough, else a general benchmark. */
function z(value: number, peers: number[], bench: readonly [number, number]): { z: number; basis: "team" | "benchmark" } {
  if (peers.length >= 4) { const s = sd(peers); if (s > 1e-9) return { z: clamp((value - mean(peers)) / s, -2.5, 2.5), basis: "team" }; }
  return { z: clamp((value - bench[0]) / bench[1], -2.5, 2.5), basis: "benchmark" };
}

/** Why these numbers cannot be right, or null. A tracking slip (two people swapped, a jump across the pitch) shows up as a speed or distance no footballer reaches. */
export function implausible(m: Metrics): string | null {
  if (m.seconds < MIN_SECONDS) return null;
  if (m.topKmh > 38) return `a top speed of ${m.topKmh} km/h is faster than any footballer has been timed`;
  const mpm = m.distanceM / (m.seconds / 60);
  if (mpm > 190) return `${Math.round(mpm)} metres a minute is more than a player can sustain`;
  if (m.distanceM > 16000) return `${(m.distanceM / 1000).toFixed(1)} km in one match is beyond a normal match`;
  return null;
}

/** Whether a figure's role matches the position of the player it is linked to: a keeper's figure must be linked to a keeper. */
export function roleMismatch(figureIsKeeper: boolean, position: string | null): string | null {
  const keeper = isKeeperPos(position);
  if (figureIsKeeper && !keeper) return `the goalkeeper figure is linked to a ${position ?? "player"}`;
  if (!figureIsKeeper && keeper) return "an outfield figure is linked to a goalkeeper";
  return null;
}
/** When the ball is lost from view for much of the video, say so beside the rating: ball actions are undercounted. Worth zero points; it is a warning, not a score. */
function ballNote(seen: number | null): Part | null {
  if (seen === null || seen >= 0.7) return null;
  return { key: "quality", label: "Ball tracking", points: 0, evidence: `The ball was seen in ${Math.round(seen * 100)}% of the video, so passes, shots and balls won are undercounted` };
}
const isKeeperPos = (position: string | null) => { const p = (position ?? "").toLowerCase(); return p.includes("keeper") || p === "gk"; };
const isKeeper = (position: string | null) => { const p = (position ?? "").toLowerCase(); return p.includes("keeper") || p === "gk"; };

/**
 * Goalkeepers are judged on what a keeper is for, not on running: shots faced and goals let in, a clean sheet,
 * winning the ball and not giving it away in their own third, and how they use it. Running is left out on purpose,
 * because a keeper who covers little ground is usually doing the job well. It needs the ball to be tracked.
 */
function rateKeeper(m: Metrics, hasBall: boolean, ballSeen: number | null): Rated {
  if (!hasBall) return { rating: null, reason: "A goalkeeper can only be rated when the ball is tracked in the video.", parts: [], basis: null };
  const parts: Part[] = [], min = m.seconds / 60;
  const add = (key: string, label: string, points: number, evidence: string) => { if (Math.abs(points) >= 0.05) parts.push({ key, label, points: Math.round(points * 100) / 100, evidence }); };
  const faced = m.faced ?? 0, conceded = m.conceded ?? 0, saved = Math.max(0, faced - conceded);
  if (m.faced !== undefined) {
    add("saves", "Shot stopping", clamp(saved * 0.25, 0, 1.0), `${faced} shot${faced === 1 ? "" : "s"} faced, ${saved} kept out`);
    add("conceded", "Goals let in", -clamp(conceded * 0.55, 0, 2.2), `${conceded} goal${conceded === 1 ? "" : "s"} conceded`);
    if (conceded === 0 && m.seconds >= 1800) add("clean", "Clean sheet", 0.4, `No goal conceded in ${Math.round(min)} minutes`);
  }
  add("won", "Claiming and intercepting", clamp(m.won * 0.12, 0, 0.5), `${m.won} ball${m.won === 1 ? "" : "s"} won back`);
  add("lost", "Giving the ball away", -clamp(m.lost * 0.08 + m.lostOwnThird * 0.2, 0, 1.0), `${m.lost} lost${m.lostOwnThird ? `, ${m.lostOwnThird} in its own third` : ""}`);
  if (m.passes >= 5) add("distribution", "Distribution", (m.forwardPct !== null && m.forwardPct >= 40 ? 0.15 : 0) + clamp((m.passes / min) * 10 > 3 ? 0.1 : 0, 0, 0.1), `${m.passes} passes${m.forwardPct !== null ? `, ${m.forwardPct}% forward` : ""}`);
  const q = ballNote(ballSeen); if (q) parts.push(q);
  const total = 6 + parts.reduce((a, p) => a + p.points, 0);
  return { rating: Math.round(clamp(total, 3, 9.9) * 10), reason: null, parts, basis: "benchmark" };
}

/**
 * A match rating from 3.0 to 9.9 for one player, from the analysis alone. It starts at 6.0 and every part adds or removes
 * points, so the result can always be explained. `peers` are the team's other outfield players in the same match.
 */
export function rateMatch(m: Metrics, peers: Metrics[], position: string | null, hasBall = true, ballSeen: number | null = null, benchmarkOk = true): Rated {
  if (m.seconds < MIN_SECONDS) return { rating: null, reason: "Seen for under five minutes, which is too little to rate.", parts: [], basis: null };
  if (isKeeper(position)) return rateKeeper(m, hasBall, ballSeen);
  const w = WEIGHT[groupOf(position)], ok = peers.filter((p) => p.seconds >= MIN_SECONDS);
  // The fixed benchmark is for adult men. Without enough teammates to compare with, a youth or women's player gets no rating rather than an unfair one.
  if (!benchmarkOk && ok.length < 4) return { rating: null, reason: "Too few teammates were measured to compare fairly. The built-in benchmark is for adult men, so it is not used for this player.", parts: [], basis: null };
  const min = m.seconds / 60, parts: Part[] = [];
  let basis: "team" | "benchmark" = "benchmark";
  const add = (key: string, label: string, points: number, evidence: string) => { if (Math.abs(points) >= 0.05) parts.push({ key, label, points: Math.round(points * 100) / 100, evidence }); };

  const mpm = m.distanceM / min, work = z(mpm, ok.map((p) => p.distanceM / (p.seconds / 60)), BENCH.mPerMin);
  basis = work.basis;
  add("work", "Work rate", clamp(work.z * 0.3, -0.7, 0.7) * w.run, `${Math.round(mpm)} m per minute, ${(m.distanceM / 1000).toFixed(2)} km in ${Math.round(min)} min`);
  const hpm = m.highIntensityM / min, hi = z(hpm, ok.map((p) => p.highIntensityM / (p.seconds / 60)), BENCH.hiPerMin);
  add("intensity", "High-speed running", clamp(hi.z * 0.25, -0.5, 0.5) * w.run, `${m.highIntensityM} m at high speed, ${m.sprints} sprint${m.sprints === 1 ? "" : "s"}`);
  const top = z(m.topKmh, ok.map((p) => p.topKmh), BENCH.top);
  add("speed", "Top speed", clamp(top.z * 0.15, -0.3, 0.3) * w.run, `${m.topKmh} km/h at the quickest`);

  if (hasBall) {
    const pp10 = (m.passes / min) * 10, pass = z(pp10, ok.map((p) => (p.passes / (p.seconds / 60)) * 10), BENCH.passPer10);
    if (m.passes >= 5) add("passing", "Involvement in passing", clamp(pass.z * 0.2, -0.4, 0.4) * w.ball + (m.forwardPct !== null && m.forwardPct >= 45 ? 0.1 : 0), `${m.passes} passes${m.forwardPct !== null ? `, ${m.forwardPct}% forward` : ""}`);
    add("won", "Winning the ball", clamp(m.won * 0.12, 0, 0.6) * w.win, `${m.won} ball${m.won === 1 ? "" : "s"} won back`);
    add("lost", "Losing the ball", -clamp(m.lost * 0.06 + m.lostOwnThird * 0.12, 0, 0.8), `${m.lost} lost${m.lostOwnThird ? `, ${m.lostOwnThird} in its own third` : ""}`);
    add("goals", "Goals", clamp(m.goals * 0.9, 0, 2.7) * w.attack, `${m.goals} goal${m.goals === 1 ? "" : "s"}`);
    add("shots", "Shots", clamp(Math.max(0, m.shots - m.goals) * 0.1, 0, 0.5) * w.attack, `${m.shots} shot${m.shots === 1 ? "" : "s"}`);
    add("chances", "Setting up shots", clamp(m.keyPasses * 0.3, 0, 1.2) * w.attack, `${m.keyPasses} pass${m.keyPasses === 1 ? "" : "es"} that led to a shot`);
  }
  const q = hasBall ? ballNote(ballSeen) : null; if (q) parts.push(q);
  const total = 6 + parts.reduce((a, p) => a + p.points, 0);
  return { rating: Math.round(clamp(total, 3, 9.9) * 10), reason: null, parts, basis };
}

export type Line = { matchId: string; playedOn: string; opponent: string; metrics: Metrics; rating: number | null };
export type Profile = {
  matches: number; minutes: number;
  avg: { kmh: number; mPerMin: number; distanceKm: number; topKmh: number; sprints: number; highIntensityM: number; rating: number | null };
  best: { topKmh: Line | null; distance: Line | null; rating: Line | null };
  trend: { mPerMin: number | null; topKmh: number | null; rating: number | null };
  evidence: string[];
};

const avgOf = (v: number[]) => (v.length ? mean(v) : 0);
const pct = (a: number, b: number) => (b > 0 ? Math.round(((a - b) / b) * 100) : null);

/** A player's pattern over several matches, with the evidence worded so a coach can quote it. Newest match last. */
export function playerProfile(lines: Line[], squadMPerMin: number | null = null): Profile | null {
  const L = [...lines].filter((l) => l.metrics.seconds >= MIN_SECONDS).sort((a, b) => a.playedOn.localeCompare(b.playedOn));
  if (!L.length) return null;
  const mpm = (l: Line) => l.metrics.distanceM / (l.metrics.seconds / 60);
  const rated = L.filter((l) => l.rating !== null);
  const avg = {
    kmh: r1(avgOf(L.map((l) => l.metrics.avgKmh))), mPerMin: Math.round(avgOf(L.map(mpm))), distanceKm: r1(avgOf(L.map((l) => l.metrics.distanceM / 1000))),
    topKmh: r1(avgOf(L.map((l) => l.metrics.topKmh))), sprints: r1(avgOf(L.map((l) => l.metrics.sprints))), highIntensityM: Math.round(avgOf(L.map((l) => l.metrics.highIntensityM))),
    rating: rated.length ? Math.round(avgOf(rated.map((l) => l.rating as number))) : null,
  };
  const biggest = <T,>(f: (l: Line) => number | null) => L.reduce<Line | null>((b, l) => ((f(l) ?? -Infinity) > (b ? f(b) ?? -Infinity : -Infinity) ? l : b), null);
  const best = { topKmh: biggest((l) => l.metrics.topKmh), distance: biggest((l) => l.metrics.distanceM), rating: biggest((l) => l.rating) };
  // Trend needs enough matches to mean something: the latest two against everything before them.
  let trend: Profile["trend"] = { mPerMin: null, topKmh: null, rating: null };
  if (L.length >= 4) {
    const recent = L.slice(-2), before = L.slice(0, -2);
    trend = { mPerMin: pct(avgOf(recent.map(mpm)), avgOf(before.map(mpm))), topKmh: pct(avgOf(recent.map((l) => l.metrics.topKmh)), avgOf(before.map((l) => l.metrics.topKmh))), rating: (() => { const a = recent.filter((l) => l.rating !== null), b = before.filter((l) => l.rating !== null); return a.length && b.length ? pct(avgOf(a.map((l) => l.rating as number)), avgOf(b.map((l) => l.rating as number))) : null; })() };
  }
  const ev: string[] = [];
  const n = L.length, ofN = `${n} match${n === 1 ? "" : "es"}`;
  ev.push(`Covered ${avg.distanceKm} km a match on average over ${ofN}, at an average speed of ${avg.kmh} km/h.`);
  ev.push(`Top speed averaged ${avg.topKmh} km/h, with ${avg.sprints} sprints and ${avg.highIntensityM} m at high speed per match.`);
  if (best.topKmh) ev.push(`Quickest recorded: ${best.topKmh.metrics.topKmh} km/h against ${best.topKmh.opponent} on ${best.topKmh.playedOn}.`);
  if (squadMPerMin) { const d = pct(avg.mPerMin, squadMPerMin); if (d !== null && Math.abs(d) >= 5) ev.push(`Work rate of ${avg.mPerMin} m per minute is ${Math.abs(d)}% ${d > 0 ? "above" : "below"} the club's tracked-player average of ${Math.round(squadMPerMin)}.`); }
  if (trend.mPerMin !== null && Math.abs(trend.mPerMin) >= 5) ev.push(`Work rate is ${trend.mPerMin > 0 ? "up" : "down"} ${Math.abs(trend.mPerMin)}% over the last two matches compared with before.`);
  if (trend.topKmh !== null && Math.abs(trend.topKmh) >= 4) ev.push(`Top speed is ${trend.topKmh > 0 ? "up" : "down"} ${Math.abs(trend.topKmh)}% over the last two matches.`);
  const g = L.reduce((a, l) => a + l.metrics.goals, 0), s = L.reduce((a, l) => a + l.metrics.shots, 0), k = L.reduce((a, l) => a + l.metrics.keyPasses, 0);
  if (g + s + k > 0) ev.push(`Found in the video: ${g} goal${g === 1 ? "" : "s"}, ${s} shot${s === 1 ? "" : "s"} and ${k} pass${k === 1 ? "" : "es"} that set up a shot.`);
  return { matches: n, minutes: Math.round(L.reduce((a, l) => a + l.metrics.seconds, 0) / 60), avg, best, trend, evidence: ev };
}
