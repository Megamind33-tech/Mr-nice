/**
 * The moments worth showing a player, found by the system itself with nobody marking anything: their goals and shots,
 * and the passes that set a team-mate up for a goal (an assist) or a shot (a key pass). Each moment belongs to the
 * figure that did the thing: the scorer or shooter for a goal or shot, the passer for an assist or key pass.
 * Pure, so it is tested; analysis-sync.ts stores the result.
 */
import { detectEvents, setUpPass, type GameEvent } from "./analysis-events.ts";
import { readGame } from "./analysis-insights.ts";
import type { AnalysisDoc } from "./analysis-lenses.ts";

export type MomentKind = "goal" | "shot" | "assist" | "key_pass";
export type Moment = { trackId: number; playerId: string; kind: MomentKind; label: string; note: string; startSec: number; endSec: number };
type PassLike = { t: number; team: number; by: number; rcv: number };

const LABEL: Record<MomentKind, string> = { goal: "Goal", shot: "Shot", assist: "Assist", key_pass: "Key pass" };

/** Moments for our side from already-read events and passes. `mapping` is figure number to player id; unlinked figures give nothing. */
export function momentsFrom(input: { events: readonly GameEvent[]; passes: readonly PassLike[]; ownTeam: number; mapping: Record<string, string> }): Moment[] {
  const { events, passes, ownTeam, mapping } = input;
  const out: Moment[] = [];
  const add = (trackId: number | null | undefined, kind: MomentKind, note: string, a: number, b: number) => {
    if (trackId == null) return;
    const playerId = mapping[String(trackId)];
    if (!playerId) return;
    const startSec = Math.max(0, Math.round(a * 10) / 10), endSec = Math.round(Math.min(b, startSec + 60) * 10) / 10;
    if (endSec - startSec < 2) return;
    out.push({ trackId, playerId, kind, label: LABEL[kind], note, startSec, endSec });
  };
  for (const e of events) {
    if (e.kind !== "shot" || e.team !== ownTeam) continue; // a goal also has its own shot event, so shots carry both
    const goal = events.some((g) => g.kind === "goal" && g.t === e.t && g.team === e.team);
    add(e.by, goal ? "goal" : "shot", goal ? "Scored." : "Took a shot.", e.t - 6, e.t + 4);
    const p = setUpPass(e, passes as never) as PassLike | null;
    if (p) add(p.by, goal ? "assist" : "key_pass", goal ? "The pass that set up a goal." : "The pass that set up a shot.", p.t - 3, e.t + 5);
  }
  return out.sort((x, y) => x.startSec - y.startSec).slice(0, 200);
}

/** The same, read from a finished analysis. `dismissed` are moments the coach said were not real. */
export function buildMoments(doc: AnalysisDoc, ownTeam: number, mapping: Record<string, string>, dismissed: readonly string[] = []): Moment[] {
  if (!doc.pitch) return [];
  try {
    const g = readGame(doc, 0, Infinity, dismissed);
    return momentsFrom({ events: detectEvents(doc).filter((e) => !dismissed.includes(e.id)), passes: (g?.passes ?? []) as PassLike[], ownTeam, mapping });
  } catch { return []; }
}
