import type { AnalysisDoc } from "./analysis-lenses";
import { detectEvents, setUpPass } from "./analysis-events.ts";
import { readGame } from "./analysis-insights.ts";

/** Everything the halftime report says, worked out from the analysis. Pure, so it can be tested. */
export type HalfStats = {
  seconds: number;
  /** Share of the ball for team 0 and team 1, 0..1, or null when nobody had it. */
  possession: [number, number] | null;
  won: [number, number];
  presses: [number, number];
  /** Passes that led to a shot within 8 s, for team 0 and team 1. Estimated, like the shots they come from. */
  keyPasses: [number, number];
  /** Share of the pitch our side controlled on average, 0..1. */
  space: number | null;
};
export type PlayerHalf = { id: number; team: number; distance: number; top: number; seconds: number };
export type Report = {
  split: number | null;
  first: HalfStats;
  second: HalfStats | null;
  players: { id: number; team: number; a: PlayerHalf; b: PlayerHalf | null }[];
};

const MAX_MS = 12; // faster than this between samples is a tracking jump, not running

function half(doc: AnalysisDoc, from: number, to: number, key: { t: number; team: number }[]): { st: HalfStats; per: Map<number, PlayerHalf> } {
  const pitch = doc.pitch!;
  const per = new Map<number, PlayerHalf>();
  const c = [0, 0];
  let spSum = 0, spN = 0, first = Infinity, last = -Infinity;
  for (let i = 0; i < pitch.frames.length; i++) {
    const t = doc.frames[i]?.t;
    if (t === undefined || t < from || t >= to) continue;
    first = Math.min(first, t); last = Math.max(last, t);
    const pf = pitch.frames[i];
    if (pf.c != null) { const tm = pitch.teams[String(pf.c)]; if (tm === 0 || tm === 1) c[tm]++; }
    if (pf.sp != null) { spSum += pf.sp; spN++; }
    const prev = i > 0 ? pitch.frames[i - 1] : null, pt = i > 0 ? doc.frames[i - 1]?.t : undefined;
    for (const [id, x, y] of pf.p) {
      const tm = pitch.teams[String(id)];
      if (tm !== 0 && tm !== 1) continue;
      const e = per.get(id) ?? { id, team: tm, distance: 0, top: 0, seconds: 0 };
      const before = prev?.p.find((q) => q[0] === id);
      if (before && pt !== undefined && t > pt && pt >= from) {
        const dt = t - pt, d = Math.hypot(x - before[1], y - before[2]), v = d / dt;
        if (v <= MAX_MS) { e.distance += d; e.top = Math.max(e.top, v * 3.6); e.seconds += dt; }
      }
      per.set(id, e);
    }
  }
  const tot = c[0] + c[1];
  const ev = pitch.events.filter((e) => e.t >= from && e.t < to);
  const cnt = (kind: string): [number, number] => [ev.filter((e) => e.kind === kind && e.team === 0).length, ev.filter((e) => e.kind === kind && e.team === 1).length];
  return {
    per,
    st: { seconds: Number.isFinite(last) ? last - first : 0, possession: tot ? [c[0] / tot, c[1] / tot] : null, won: cnt("recovery"), presses: cnt("press"), keyPasses: [key.filter((k) => k.team === 0 && k.t >= from && k.t < to).length, key.filter((k) => k.team === 1 && k.t >= from && k.t < to).length], space: spN ? spSum / spN : null },
  };
}

export function buildReport(doc: AnalysisDoc, split: number | null, dismissed: readonly string[] = []): Report | null {
  if (!doc.pitch) return null;
  // Key passes are an extra: if the game read cannot be made from this analysis, the rest of the report still works.
  let key: { t: number; team: number }[] = [];
  try {
    const passes = readGame(doc)?.passes ?? [];
    key = detectEvents(doc).filter((e) => e.kind === "shot" && !dismissed.includes(e.id)).flatMap((e) => { const p = setUpPass(e, passes); return p ? [{ t: p.t, team: p.team }] : []; });
  } catch { key = []; }
  const end = (doc.frames.at(-1)?.t ?? 0) + 1;
  const cut = split !== null && split > 0 && split < end ? split : null;
  const A = half(doc, 0, cut ?? end, key), B = cut !== null ? half(doc, cut, end, key) : null;
  const ids = new Set([...A.per.keys(), ...(B?.per.keys() ?? [])]);
  const players = [...ids].map((id) => {
    const a = A.per.get(id) ?? { id, team: B!.per.get(id)!.team, distance: 0, top: 0, seconds: 0 };
    return { id, team: a.team, a, b: B?.per.get(id) ?? null };
  }).sort((x, y) => y.a.distance + (y.b?.distance ?? 0) - x.a.distance - (x.b?.distance ?? 0));
  return { split: cut, first: A.st, second: B?.st ?? null, players };
}

const pc = (x: number) => Math.round(x * 100);

/** Plain-words points a coach can say in the dressing room. `own` is our team (0 or 1); `name` turns a figure number into a name. */
export function talkingPoints(r: Report, own: number, name: (id: number) => string): string[] {
  const them = 1 - own, out: string[] = [];
  const h = r.second ?? r.first;
  const label = r.second ? "in the first half" : "so far";
  const a = r.first;
  if (a.possession) {
    const m = pc(a.possession[own]);
    out.push(m >= 55 ? `We had the ball ${m}% of the time ${label}. Keep it moving and look for the gaps.` : m <= 45 ? `They had the ball more: we had it ${m}% of the time ${label}. Win it earlier and keep it when we get it.` : `The ball was shared fairly evenly ${label} (${m}% ours).`);
  }
  if (a.won[own] + a.won[them] > 0) out.push(a.won[own] >= a.won[them] ? `We won the ball back ${a.won[own]} times against their ${a.won[them]}. The pressing is working.` : `They won it back ${a.won[them]} times and we only ${a.won[own]}. Close the ball carrier down faster.`);
  if (a.space !== null) { const s = pc(own === 0 ? a.space : 1 - a.space); out.push(s >= 52 ? `We controlled ${s}% of the pitch. Use the space we own.` : s <= 48 ? `They controlled more of the pitch (we had ${s}%). Stay compact and tighten the gaps between lines.` : "Space on the pitch was even."); }
  if (a.keyPasses[own] + a.keyPasses[them] > 0) out.push(a.keyPasses[own] >= a.keyPasses[them] ? `We set up ${a.keyPasses[own]} shot${a.keyPasses[own] === 1 ? "" : "s"} with a pass ${label} against their ${a.keyPasses[them]}. Keep finding the player in the box.` : `They set up ${a.keyPasses[them]} shots with a pass ${label} and we only ${a.keyPasses[own]}. Cut out the pass before the shot.`);
  const mine = r.players.filter((p) => p.team === own);
  const top = [...mine].sort((x, y) => y.a.top - x.a.top)[0];
  if (top && top.a.top > 0) out.push(`Quickest of ours: ${name(top.id)} at ${Math.round(top.a.top)} km/h.`);
  if (r.second) {
    const b = r.second;
    if (b.possession && a.possession) { const d = pc(b.possession[own]) - pc(a.possession[own]); if (Math.abs(d) >= 6) out.push(`Our share of the ball ${d > 0 ? "rose" : "fell"} by ${Math.abs(d)} points in the second half.`); }
    const tired = mine.filter((p) => p.b && p.a.seconds > 60 && p.b.seconds > 60 && p.b.distance / p.b.seconds < 0.85 * (p.a.distance / p.a.seconds)).sort((x, y) => (x.b!.distance / x.b!.seconds) / (x.a.distance / x.a.seconds) - (y.b!.distance / y.b!.seconds) / (y.a.distance / y.a.seconds)).slice(0, 3);
    if (tired.length) out.push(`Running dropped by more than 15% in the second half for ${tired.map((p) => name(p.id)).join(", ")}. Consider fresh legs.`);
  } else {
    const worked = [...mine].sort((x, y) => y.a.distance - x.a.distance).slice(0, 2);
    if (worked.length && worked[0].a.distance > 0) out.push(`Working hardest so far: ${worked.map((p) => `${name(p.id)} (${(p.a.distance / 1000).toFixed(2)} km)`).join(" and ")}. Watch them for tiredness.`);
  }
  void h; void them;
  return out;
}
