/**
 * Turns one finished analysis into what the match card and the player profiles show: each linked player's numbers
 * and data rating, and the team numbers. Pure, so it is tested here; the database part is in analysis-sync.ts.
 */
import { buildReport } from "./analysis-report.ts";
import { readGame } from "./analysis-insights.ts";
import { extractMetrics, implausible, mergeMetrics, rateMatch, roleMismatch, type Metrics, type Part } from "./player-rating.ts";
import type { AnalysisDoc } from "./analysis-lenses.ts";

export type TeamNumbers = { possession: number | null; goals: number; shots: number; keyPasses: number; won: number; passes: number; distanceKm: number; sprints: number };
export type PlayerRow = { playerId: string; trackId: number; metrics: Metrics; rating: number | null; parts: Part[]; reason: string | null; basis: "team" | "benchmark" | null; needsReview: boolean; reviewNote: string | null };
export type Publication = { rows: PlayerRow[]; us: TeamNumbers; them: TeamNumbers };

export function buildPublication(input: {
  doc: AnalysisDoc; ownTeam: 0 | 1; halftimeSec: number | null; dismissed: readonly string[];
  mapping: Record<string, string>; squad: { id: string; position: string; benchmarkOk?: boolean }[];
}): Publication | null {
  const { doc, ownTeam: own, dismissed, mapping, squad } = input;
  if (!doc.pitch) return null;
  const ours = extractMetrics(doc, dismissed).filter((e) => e.team === own);
  const outfield = ours.filter((e) => !e.goalkeeper).map((e) => e.metrics);
  const fr = doc.pitch.frames, ballSeen = fr.length ? fr.filter((f) => f.b != null).length / fr.length : null;
  // Below this the ball is lost too often for any ball number to mean something, so ball actions are left out of ratings.
  const hasBall = doc.pitch.possession[0] + doc.pitch.possession[1] > 0 && ours.some((e) => e.metrics.passes > 0) && (ballSeen === null || ballSeen >= 0.35);
  // One row per player. A player linked to two figures (tracked again after leaving the frame) gets their time and counts added up.
  const byPlayer = new Map<string, { p: { id: string; position: string; benchmarkOk?: boolean }; first: typeof ours[number]; metrics: Metrics; originals: Metrics[] }>();
  for (const e of ours) {
    const p = squad.find((s) => s.id === mapping[String(e.track)]);
    if (!p) continue;
    const g = byPlayer.get(p.id);
    if (!g) byPlayer.set(p.id, { p, first: e, metrics: e.metrics, originals: [e.metrics] });
    else { g.metrics = mergeMetrics(g.metrics, e.metrics); g.originals.push(e.metrics); }
  }
  const rows: PlayerRow[] = [];
  for (const { p, first, metrics, originals } of byPlayer.values()) {
    const e = { ...first, metrics };
    const problem = implausible(e.metrics) ?? roleMismatch(e.goalkeeper, p.position);
    if (problem) { // never published and never rated: the club is asked to check the figure
      rows.push({ playerId: p.id, trackId: e.track, metrics: e.metrics, rating: null, parts: [], reason: `Needs a check: ${problem}.`, basis: null, needsReview: true, reviewNote: problem });
      continue;
    }
    const r = rateMatch(e.metrics, outfield.filter((m) => !originals.includes(m)), e.goalkeeper ? "Goalkeeper" : p.position, hasBall, ballSeen, p.benchmarkOk !== false);
    rows.push({ playerId: p.id, trackId: e.track, metrics: e.metrics, rating: r.rating, parts: r.parts, reason: r.reason, basis: r.basis, needsReview: false, reviewNote: null });
  }
  const report = buildReport(doc, input.halftimeSec, dismissed);
  const w = report?.whole ?? report?.first, g = readGame(doc, 0, Infinity, dismissed);
  const side = (tm: number): TeamNumbers => ({
    possession: w?.possession ? Math.round(w.possession[tm] * 100) : null, goals: w?.goals[tm] ?? 0, shots: w?.shots[tm] ?? 0, keyPasses: w?.keyPasses[tm] ?? 0,
    won: w?.won[tm] ?? 0, passes: g?.teams[tm].passes ?? 0, distanceKm: g ? Math.round(g.teams[tm].distanceKm * 10) / 10 : 0, sprints: g?.teams[tm].sprints ?? 0,
  });
  return { rows, us: side(own), them: side(1 - own) };
}

/** Who may read training rows: nobody, the player themself (all their own), or one club's staff (only that club's sessions). */
export type TrainingAccess = "none" | { all: true } | { clubId: string };

/**
 * Whether a stored row may be shown. A match row is public unless the result is disputed. A training row (no match)
 * is private: the player sees all of their own, a club sees only the sessions it recorded itself, so a player who
 * moves clubs does not carry the old club's training to the new one.
 */
export function mayShow(row: { matchId: string | null; matchStatus: string | null; jobClub?: string | null; needsReview?: boolean }, training: TrainingAccess): boolean {
  if (row.needsReview && training === "none") return false; // numbers that look wrong are never public
  if (row.matchId === null) return training !== "none" && ("all" in training || training.clubId === row.jobClub);
  return row.matchStatus !== "disputed";
}

/** The one rule for whether a player's name or numbers may be on a public page: not hidden by the platform, not switched off by the player, and 18 or over (or with a guardian's consent). */
export function publicOk(p: { hidden: boolean; analysisPublic?: boolean; dateOfBirth: string; guardianConsent: boolean }, today = new Date()): boolean {
  if (p.hidden || p.analysisPublic === false) return false;
  const d = new Date(p.dateOfBirth); let age = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth(); if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
  return age >= 18 || p.guardianConsent;
}
