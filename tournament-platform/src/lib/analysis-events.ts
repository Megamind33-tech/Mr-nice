/**
 * Finds shots, goals and set pieces from the tracked ball and players. It is rule based on purpose: it runs
 * with no extra model, and the coach confirms each find, so a wrong one costs a tap. Everything is an estimate.
 * A video model for action spotting (see the notes in the README) would be more exact but needs a GPU and checked licences.
 * Coordinates are metres; x runs along the pitch.
 */
import { attackDirection, type AnalysisDoc } from "./analysis-lenses.ts";

export const EVENT_KINDS = ["shot", "goal", "corner", "throw_in", "goal_kick", "free_kick", "penalty", "kick_off"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
export type GameEvent = { id: string; kind: EventKind; t: number; team: number | null; x: number; y: number; confidence: number; note: string; by?: number | null };
export const EVENT_LABEL: Record<EventKind, string> = { shot: "Shot", goal: "Goal", corner: "Corner", throw_in: "Throw-in", goal_kick: "Goal kick", free_kick: "Free kick", penalty: "Penalty", kick_off: "Kick-off" };

type S = { i: number; t: number; x: number; y: number };
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const GOAL_HALF = 3.66; // half the goal width in metres

export function detectEvents(doc: AnalysisDoc, from = 0, to = Infinity): GameEvent[] {
  const pitch = doc.pitch;
  if (!pitch) return [];
  const L = pitch.length, W = pitch.width, mid = W / 2;
  const dir = [attackDirection(doc, 0), attackDirection(doc, 1)] as const;
  const teamOf = (id: number | null) => (id === null ? -1 : (pitch.teams[String(id)] ?? -1));
  const ball: S[] = [];
  pitch.frames.forEach((pf, i) => { const t = doc.frames[i]?.t; if (pf.b && t !== undefined) ball.push({ i, t, x: pf.b[0], y: pf.b[1] }); });
  if (ball.length < 3) return [];
  const out: GameEvent[] = [];
  const push = (e: Omit<GameEvent, "id" | "confidence"> & { confidence: number }) => { out.push({ ...e, id: `${e.kind}-${Math.round(e.t * 10)}`, confidence: Math.round(clamp(e.confidence, 0.1, 0.95) * 100) / 100 }); };
  const defending = (goalX: number) => (dir[0] === 1 === (goalX < L / 2) ? 0 : 1); // team whose goal is at goalX
  const players = (i: number) => pitch.frames[i].p.filter((q) => teamOf(q[0]) >= 0 && doc.tracks[String(q[0])]?.role !== "referee");
  const near = (i: number, x: number, y: number, r: number) => players(i).filter((q) => Math.hypot(q[1] - x, q[2] - y) <= r);

  // 1. Restarts: the ball stays put (within 1.5 m) for a while.
  let a = 0;
  const restarts: S[][] = [];
  for (let k = 1; k <= ball.length; k++) {
    const end = k === ball.length || Math.hypot(ball[k].x - ball[a].x, ball[k].y - ball[a].y) > 1.5 || ball[k].t - ball[k - 1].t > 3;
    if (end) { if (k - a >= 2 && ball[k - 1].t - ball[a].t >= 1.0) restarts.push(ball.slice(a, k)); a = k; }
  }
  const kickoffs: GameEvent[] = [];
  for (const seg of restarts) {
    const s = seg[0], dur = seg[seg.length - 1].t - s.t, ps = players(s.i);
    if (ps.length < 6) continue;
    const nearest = [...ps].sort((p, q) => Math.hypot(p[1] - s.x, p[2] - s.y) - Math.hypot(q[1] - s.x, q[2] - s.y))[0];
    const taker = teamOf(nearest[0]);
    const nearLine = s.x < 5 || s.x > L - 5, goalX = s.x < L / 2 ? 0 : L, touch = s.y < 5 || s.y > W - 5;
    const att = 1 - defending(goalX);
    if (Math.hypot(s.x - L / 2, s.y - mid) < 3.5) {
      const own = ps.filter((q) => (teamOf(q[0]) === 0) === ((dir[0] === 1 ? q[1] < L / 2 : q[1] > L / 2))).length / ps.length;
      if (own >= 0.8) { const e = { kind: "kick_off" as const, t: s.t, team: taker >= 0 ? taker : null, x: s.x, y: s.y, confidence: 0.55 + 0.3 * own, note: "Play restarts from the centre" }; push(e); kickoffs.push(out[out.length - 1]); }
    } else if (nearLine && touch) {
      const box = near(s.i, goalX, mid, 20).length;
      push({ kind: "corner", t: s.t, team: att, x: s.x, y: s.y, confidence: box >= 3 ? 0.85 : 0.6, note: `${box} players in the box` });
    } else if (Math.min(Math.hypot(s.x - 11, s.y - mid), Math.hypot(s.x - (L - 11), s.y - mid)) <= 2.5 && near(s.i, s.x, s.y, 9).length <= 3) {
      push({ kind: "penalty", t: s.t, team: 1 - defending(s.x < L / 2 ? 0 : L), x: s.x, y: s.y, confidence: 0.8, note: "Ball on the penalty spot" });
    } else if (nearLine && Math.abs(s.y - mid) < 13 && near(s.i, s.x, s.y, 22).length <= 4) {
      push({ kind: "goal_kick", t: s.t, team: defending(goalX), x: s.x, y: s.y, confidence: 0.7, note: "Ball in the six-yard area, play held back" });
    } else if ((s.y < 1.8 || s.y > W - 1.8) && s.x > 3 && s.x < L - 3) {
      push({ kind: "throw_in", t: s.t, team: taker >= 0 ? taker : null, x: s.x, y: s.y, confidence: 0.7, note: "Ball on the touchline" });
    } else if (dur >= 2.5 && near(s.i, s.x, s.y, 25).length >= 6) {
      push({ kind: "free_kick", t: s.t, team: null, x: s.x, y: s.y, confidence: 0.45, note: "Ball still with players grouped around it. Check who took it" });
    }
  }

  // 2. Shots: the ball is struck hard towards a goal from the attacking end and ends up close to it.
  const shots: GameEvent[] = [];
  for (let m = 0; m < ball.length - 1; m++) {
    for (let n = m + 1; n < ball.length && ball[n].t - ball[m].t <= 1.6; n++) {
      const dt = ball[n].t - ball[m].t;
      if (dt < 0.2) continue;
      const d = Math.hypot(ball[n].x - ball[m].x, ball[n].y - ball[m].y), speed = d / dt;
      for (const tm of [0, 1]) {
        const gx = dir[tm] === 1 ? L : 0, progress = dir[tm] * (ball[n].x - ball[m].x);
        if (progress < 14 || speed < 11 || Math.abs(gx - ball[m].x) > 36 || Math.abs(gx - ball[n].x) > 9 || Math.abs(ball[n].y - mid) > 15) continue;
        const taker = pitch.frames[ball[m].i].c ?? pitch.frames[Math.max(0, ball[m].i - 1)].c ?? null;
        const carrierTeam = teamOf(taker);
        if (carrierTeam >= 0 && carrierTeam !== tm) continue;
        const last = shots[shots.length - 1];
        if (last && Math.abs(last.t - ball[m].t) < 5 && last.team === tm) continue;
        shots.push({ id: `shot-${Math.round(ball[m].t * 10)}`, kind: "shot", t: ball[m].t, team: tm, by: carrierTeam === tm ? taker : null, x: ball[m].x, y: ball[m].y, confidence: Math.round(clamp(0.4 + (speed - 11) / 20, 0.4, 0.9) * (carrierTeam >= 0 ? 1 : 0.8) * 100) / 100, note: `Struck at about ${Math.round(speed * 3.6)} km/h towards goal` });
      }
    }
  }
  out.push(...shots);

  // 3. Goals: the ball reaches the goal mouth after a shot, or the centre restart follows a shot soon after.
  const goalFor = new Set<string>();
  for (const sh of shots) {
    const gx = dir[sh.team!] === 1 ? L : 0;
    const inMouth = ball.some((b) => b.t > sh.t && b.t - sh.t <= 3 && Math.abs(b.x - gx) <= 1.2 && Math.abs(b.y - mid) <= GOAL_HALF + 0.8);
    if (inMouth) { goalFor.add(sh.id); out.push({ id: `goal-${Math.round(sh.t * 10)}`, kind: "goal", t: sh.t, team: sh.team, by: sh.by ?? null, x: gx, y: mid, confidence: 0.7, note: "The ball reached the goal" }); }
  }
  for (const ko of kickoffs) {
    if (ko.t < 20) continue; // the start of the match is not a restart after a goal
    const sh = [...shots].reverse().find((s) => s.t < ko.t - 2 && ko.t - s.t <= 90);
    if (sh && !goalFor.has(sh.id)) { goalFor.add(sh.id); out.push({ id: `goal-${Math.round(sh.t * 10)}`, kind: "goal", t: sh.t, team: sh.team, by: sh.by ?? null, x: sh.x, y: sh.y, confidence: 0.6, note: "Play restarted from the centre after this shot" }); }
  }
  return out.filter((e) => e.t >= from && e.t < to).sort((p, q) => p.t - q.t);
}

/** Counts per team for the dashboard: shots (every goal also has its shot in this count), goals and each kind of restart. */
export function countEvents(events: readonly GameEvent[], team: number) {
  const mine = events.filter((e) => e.team === team);
  const c = (k: EventKind) => mine.filter((e) => e.kind === k).length;
  return { shots: c("shot"), goals: c("goal"), corners: c("corner"), throwIns: c("throw_in"), goalKicks: c("goal_kick"), freeKicks: c("free_kick"), penalties: c("penalty"), kickOffs: c("kick_off") };
}

/** The pass that put the shooter on the ball in the 8 s before a shot or goal, or null. */
export function setUpPass<P extends { t: number; team: number; by: number; rcv: number }>(e: GameEvent, passes: readonly P[]): P | null {
  if ((e.kind !== "shot" && e.kind !== "goal") || e.by == null) return null;
  // The closest pass before the shot, not the earliest one in the window.
  let best: P | null = null;
  for (const p of passes) if (p.rcv === e.by && p.team === e.team && e.t - p.t >= 0 && e.t - p.t <= 8 && p.by !== e.by && (!best || p.t > best.t)) best = p;
  return best;
}
