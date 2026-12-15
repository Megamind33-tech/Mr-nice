/**
 * Reads the game from the tracking: phases of play, passes, turnovers, counter-attacks, shape, formation and the
 * strengths and weaknesses of each side. Pure functions over the worker's output, so they are tested here.
 * Everything is an estimate from video tracking; the UI says so. Coordinates are metres, x along the pitch.
 */
import { attackDirection, type AnalysisDoc } from "./analysis-lenses.ts";
import { countEvents, detectEvents, setUpPass } from "./analysis-events.ts";

export type Pass = { t: number; team: number; by: number; rcv: number; from: [number, number]; to: [number, number]; len: number; kind: "forward" | "back" | "side" };
export type Turnover = { t: number; loser: number; by: number; won: number; x: number; y: number; third: 0 | 1 | 2 };
export type Counter = { t: number; team: number; gain: number };
export type TeamRead = {
  possession: number | null;
  passes: number; forward: number; back: number; side: number; avgLen: number;
  lost: number; lostOwnThird: number; regained: number; regainedHigh: number;
  entries: number; entriesByChannel: [number, number, number]; // left, centre, right from the team's own view
  counters: number; countersAgainst: number;
  lineHeight: number | null; depth: number | null; width: number | null; area: number | null;
  distanceKm: number; highIntensityKm: number; sprints: number;
  formation: string | null;
};
export type Finding = { team: number; kind: "strength" | "weakness"; title: string; detail: string; evidence: number[] };
export type Insights = {
  range: [number, number];
  teams: [TeamRead, TeamRead];
  passes: Pass[]; turnovers: Turnover[]; counters: Counter[];
  momentum: { t: number; v: number }[]; // -1 (team 1 on top) .. +1 (team 0 on top) per window
  findings: Finding[];
  measured: boolean;
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);

/** Distance from a team's own goal line: 0 is its goal, length is the opponent's goal. */
const rel = (x: number, dir: 1 | -1, len: number) => (dir === 1 ? x : len - x);
const third = (xr: number, len: number): 0 | 1 | 2 => (xr < len / 3 ? 0 : xr < (2 * len) / 3 ? 1 : 2);
/** Channel from the team's own point of view, facing the opponent's goal. */
function channel(y: number, dir: 1 | -1, w: number): 0 | 1 | 2 {
  const c = y < w / 3 ? 0 : y > (2 * w) / 3 ? 2 : 1;
  return dir === 1 ? c : ((2 - c) as 0 | 1 | 2);
}

/** Splits outfield average positions into lines by the biggest gaps, e.g. 4-3-3. Returns null when it is not clear. */
export function formationOf(xr: number[]): string | null {
  const xs = [...xr].sort((a, b) => a - b);
  if (xs.length < 8 || xs.length > 11) return null;
  const gaps = xs.slice(1).map((v, i) => ({ g: v - xs[i], i }));
  const pick = (n: number) => gaps.slice().sort((a, b) => b.g - a.g).slice(0, n).sort((a, b) => a.i - b.i);
  const lines = (cuts: { i: number }[]) => { const out: number[] = []; let prev = -1; for (const c of cuts) { out.push(c.i - prev); prev = c.i; } out.push(xs.length - 1 - prev); return out; };
  const three = pick(2), four = pick(3);
  const useFour = four[0] && [...gaps].sort((a, b) => b.g - a.g)[2]?.g >= 6;
  const shape = lines(useFour ? four : three);
  return shape.every((n) => n >= 1) ? shape.join("-") : null;
}

export function readGame(doc: AnalysisDoc, from = 0, to = Infinity, dismissed: readonly string[] = []): Insights | null {
  const pitch = doc.pitch;
  if (!pitch) return null;
  const L = pitch.length, W = pitch.width;
  const dir = [attackDirection(doc, 0), attackDirection(doc, 1)] as const;
  const teamOf = (id: number | null) => (id === null ? -1 : (pitch.teams[String(id)] ?? -1));
  const empty = (): TeamRead => ({ possession: null, passes: 0, forward: 0, back: 0, side: 0, avgLen: 0, lost: 0, lostOwnThird: 0, regained: 0, regainedHigh: 0, entries: 0, entriesByChannel: [0, 0, 0], counters: 0, countersAgainst: 0, lineHeight: null, depth: null, width: null, area: null, distanceKm: 0, highIntensityKm: 0, sprints: 0, formation: null });
  const teams: [TeamRead, TeamRead] = [empty(), empty()];
  const passes: Pass[] = [], turnovers: Turnover[] = [], counters: Counter[] = [];
  const hold = [0, 0];
  const terr = new Map<number, [number, number]>(); // window -> seconds of play in the other half, per team
  const lines: number[][] = [[], []], depths: number[][] = [[], []], widths: number[][] = [[], []];

  let last: { team: number; id: number; t: number; x: number; y: number } | null = null; // last carrier sample
  let lastWin: { team: number; t: number; xr: number } | null = null; // where the current team got the ball

  for (let i = 0; i < pitch.frames.length; i++) {
    const t = doc.frames[i]?.t;
    if (t === undefined || t < from || t >= to) continue;
    const pf = pitch.frames[i];
    const dt = i > 0 ? Math.max(0, t - (doc.frames[i - 1]?.t ?? t)) : 0;
    const pos = new Map(pf.p.map((q) => [q[0], q] as const));

    // Shape per team: outfield only (the deepest player is the keeper).
    for (const tm of [0, 1]) {
      const mine = pf.p.filter((q) => teamOf(q[0]) === tm && doc.tracks[String(q[0])]?.role !== "referee");
      if (mine.length >= 5) {
        const xr = mine.map((q) => rel(q[1], dir[tm], L)).sort((a, b) => a - b).slice(1);
        const ys = mine.map((q) => q[2]);
        lines[tm].push(mean(xr.slice(0, 4))!); depths[tm].push(xr[xr.length - 1] - xr[0]); widths[tm].push(Math.max(...ys) - Math.min(...ys));
      }
    }

    // Territory: the ball in the opponent's half for a team is that team on top.
    if (pf.b) {
      const w = Math.floor(t / 60);
      const cur = terr.get(w) ?? [0, 0];
      for (const tm of [0, 1]) if (rel(pf.b[0], dir[tm], L) > L / 2) cur[tm] += dt;
      terr.set(w, cur);
    }

    if (pf.c === null || !pos.has(pf.c)) continue;
    const q = pos.get(pf.c)!, tm = teamOf(pf.c);
    if (tm < 0) continue;
    hold[tm] += dt;
    const cur = { team: tm, id: pf.c, t, x: q[1], y: q[2] };
    if (last && t - last.t <= 3) {
      if (last.team === tm && last.id !== cur.id) {
        const dx = (cur.x - last.x) * dir[tm], len = Math.hypot(cur.x - last.x, cur.y - last.y);
        if (len >= 2 && len <= 60) {
          const kind = dx > 3 ? "forward" : dx < -3 ? "back" : "side";
          passes.push({ t: last.t, team: tm, by: last.id, rcv: cur.id, from: [last.x, last.y], to: [cur.x, cur.y], len, kind });
        }
      }
      if (last.team !== tm) {
        // The ball changed sides: a turnover for the loser, a regain for the winner.
        const xr = rel(last.x, dir[last.team], L);
        turnovers.push({ t: last.t, loser: last.team, by: last.id, won: cur.id, x: last.x, y: last.y, third: third(xr, L) });
        const win = rel(cur.x, dir[tm], L);
        teams[tm].regained++;
        if (win >= L / 2) teams[tm].regainedHigh++;
        lastWin = { team: tm, t, xr: win };
      }
    }
    // Final-third entry while in possession.
    if (last && last.team === tm && t - last.t <= 3) {
      const a = rel(last.x, dir[tm], L), b = rel(cur.x, dir[tm], L);
      if (a < (2 * L) / 3 && b >= (2 * L) / 3) { teams[tm].entries++; teams[tm].entriesByChannel[channel(cur.y, dir[tm], W)]++; }
    }
    // Counter-attack: ball won and driven 25 m+ towards goal inside 8 s.
    if (lastWin && lastWin.team === tm && t - lastWin.t <= 8 && rel(cur.x, dir[tm], L) - lastWin.xr >= 25) {
      counters.push({ t: lastWin.t, team: tm, gain: Math.round(rel(cur.x, dir[tm], L) - lastWin.xr) });
      teams[tm].counters++; teams[1 - tm].countersAgainst++;
      lastWin = null;
    }
    last = cur;
  }

  for (const tm of [0, 1]) {
    const tr = teams[tm], ps = passes.filter((p) => p.team === tm);
    const tot = hold[0] + hold[1];
    tr.possession = tot > 0 ? hold[tm] / tot : null;
    tr.passes = ps.length;
    tr.forward = ps.filter((p) => p.kind === "forward").length; tr.back = ps.filter((p) => p.kind === "back").length; tr.side = ps.filter((p) => p.kind === "side").length;
    tr.avgLen = ps.length ? ps.reduce((s, p) => s + p.len, 0) / ps.length : 0;
    const lost = turnovers.filter((o) => o.loser === tm);
    tr.lost = lost.length; tr.lostOwnThird = lost.filter((o) => o.third === 0).length;
    tr.lineHeight = mean(lines[tm]); tr.depth = mean(depths[tm]); tr.width = mean(widths[tm]);
    const hull = pitch.physical?.teams?.[String(tm)]?.area?.filter((a): a is number => typeof a === "number") ?? [];
    tr.area = mean(hull);
    // Physical load comes from floodlight (worker); fall back to the plain stats when it is absent.
    for (const [id, st] of Object.entries(pitch.stats)) {
      if (teamOf(Number(id)) !== tm) continue;
      tr.distanceKm += st.distance_m / 1000; tr.sprints += st.sprints;
      tr.highIntensityKm += (pitch.physical?.players?.[id]?.high_intensity_m ?? 0) / 1000;
    }
    const xr = Object.entries(pitch.stats).filter(([id, s]) => teamOf(Number(id)) === tm && doc.tracks[id]?.role === "player" && s.seconds >= 20).sort((a, b) => b[1].seconds - a[1].seconds).slice(0, 10).map(([, s]) => rel(s.avg[0], dir[tm], L));
    tr.formation = formationOf(xr);
  }

  const momentum = [...terr.entries()].sort((a, b) => a[0] - b[0]).map(([w, [a, b]]) => ({ t: w * 60, v: a + b > 0 ? clamp((a - b) / (a + b), -1, 1) : 0 }));
  const result: Insights = { range: [from, to], teams, passes, turnovers, counters, momentum, findings: [], measured: hold[0] + hold[1] > 5 };
  result.findings = [...findingsFor(result, 0, doc, dismissed), ...findingsFor(result, 1, doc, dismissed)];
  return result;
}

const pc = (x: number) => Math.round(x * 100);
const spread = (ts: number[]) => [...ts].sort((a, b) => a - b).slice(0, 4);

/** The strengths and weaknesses of one team, with the moments that show them. */
export function findingsFor(r: Insights, tm: number, doc: AnalysisDoc, dismissed: readonly string[] = []): Finding[] {
  const me = r.teams[tm], op = r.teams[1 - tm], out: Finding[] = [];
  const add = (kind: Finding["kind"], title: string, detail: string, evidence: number[] = []) => out.push({ team: tm, kind, title, detail, evidence: spread(evidence) });
  const lostOwn = r.turnovers.filter((o) => o.loser === tm && o.third === 0).map((o) => o.t);
  const regHigh = r.turnovers.filter((o) => o.loser !== tm && o.third === 2).map((o) => o.t);
  const counterAgainst = r.counters.filter((c) => c.team !== tm).map((c) => c.t);
  const counterFor = r.counters.filter((c) => c.team === tm).map((c) => c.t);

  if (me.possession !== null && r.measured) {
    if (me.possession >= 0.56) add("strength", "Controls the ball", `Had the ball ${pc(me.possession)}% of the time.`);
    else if (me.possession <= 0.44) add("weakness", "Struggles to keep the ball", `Only had the ball ${pc(me.possession)}% of the time.`);
  }
  if (me.passes >= 8) {
    const fwd = me.forward / me.passes, safe = (me.back + me.side) / me.passes;
    if (fwd >= 0.4) add("strength", "Plays forward quickly", `${pc(fwd)}% of passes go forward.`);
    else if (safe >= 0.78) add("weakness", "Slow to get forward", `${pc(safe)}% of passes go sideways or back, so the attack takes a long time to build.`);
  }
  if (me.lostOwnThird >= 2) add("weakness", "Loses the ball in its own third", `Gave the ball away ${me.lostOwnThird} times close to its own goal. Every one is a chance for the opponent.`, lostOwn);
  if (me.countersAgainst >= 2) add("weakness", "Exposed on the counter-attack", `The opponent broke forward quickly ${me.countersAgainst} times after winning the ball.`, counterAgainst);
  else if (me.countersAgainst === 0 && op.regained >= 3) add("strength", "Protected against counters", "Did not allow a quick counter-attack after losing the ball.");
  if (me.counters >= 2) add("strength", "Dangerous on the counter", `Won the ball and was in the opponent's third within seconds ${me.counters} times.`, counterFor);
  if (me.regainedHigh >= 3) add("strength", "Wins the ball high up the pitch", `Won the ball back in the opponent's half ${me.regainedHigh} times. The pressing works.`, regHigh);
  else if (me.regained >= 3 && me.regainedHigh === 0) add("weakness", "Only wins the ball deep", "Every ball won back was in its own half. The team does not press high.");
  if (me.lineHeight !== null && me.depth !== null) {
    if (me.depth >= 46) add("weakness", "Stretched between the lines", `On average ${Math.round(me.depth)} m from the deepest to the highest outfield player. Space opens in the middle.`);
    else if (me.depth <= 34) add("strength", "Compact shape", `Only ${Math.round(me.depth)} m between the deepest and highest outfield players.`);
    if (me.lineHeight >= 44 && me.countersAgainst >= 1) add("weakness", "High defensive line with space behind", `The back line sits about ${Math.round(me.lineHeight)} m from its own goal and was beaten in behind.`, counterAgainst);
  }
  const ch = op.entriesByChannel, tot = ch[0] + ch[1] + ch[2];
  if (tot >= 4) {
    const worst = ch.indexOf(Math.max(...ch)), share = ch[worst] / tot;
    // The opponent's channel is seen from its own view, so left for them is our right.
    const ours = ["right", "middle", "left"][worst];
    if (share >= 0.55) add("weakness", `Attacked down its ${ours} side`, `${pc(share)}% of the opponent's final-third entries came down this side.`);
  }
  const ratio = me.highIntensityKm > 0 && op.highIntensityKm > 0 ? me.highIntensityKm / op.highIntensityKm : null;
  if (ratio !== null) {
    if (ratio >= 1.25) add("strength", "Out-works the opponent", `${me.highIntensityKm.toFixed(2)} km at high speed against ${op.highIntensityKm.toFixed(2)} km.`);
    else if (ratio <= 0.8) add("weakness", "Lower work rate at speed", `${me.highIntensityKm.toFixed(2)} km at high speed against the opponent's ${op.highIntensityKm.toFixed(2)} km.`);
  }
  // Shots, goals and corners are candidates the coach checks, so the wording says "looks like" rather than stating them as fact.
  const evs = detectEvents(doc, r.range[0], r.range[1]).filter((e) => !dismissed.includes(e.id));
  const mine = countEvents(evs, tm), theirs = countEvents(evs, 1 - tm);
  const myShots = mine.shots, theirShots = theirs.shots; // a goal is also a shot
  const times = (team: number, kinds: string[]) => evs.filter((e) => e.team === team && kinds.includes(e.kind)).map((e) => e.t);
  if (mine.goals >= 1) add("strength", mine.goals === 1 ? "Scored" : `Scored ${mine.goals} goals`, `${mine.goals} goal${mine.goals === 1 ? "" : "s"} found from ${myShots} shot${myShots === 1 ? "" : "s"}. Check each one in the Goals & set pieces tab.`, times(tm, ["goal"]));
  if (myShots >= 3 && myShots >= theirShots * 2) add("strength", "Creates the better chances", `${myShots} shots against the opponent's ${theirShots}.`, times(tm, ["shot", "goal"]));
  else if (theirShots >= 3 && theirShots >= myShots * 2) add("weakness", "Gives up too many shots", `The opponent had ${theirShots} shots against ${myShots}.`, times(1 - tm, ["shot", "goal"]));
  if (myShots >= 4 && mine.goals === 0) add("weakness", "Shots are not turning into goals", `${myShots} shots and no goal found. Look at where they were taken from.`, times(tm, ["shot"]));
  if (theirs.goals >= 1) add("weakness", theirs.goals === 1 ? "Conceded" : `Conceded ${theirs.goals} goals`, `The opponent scored from ${theirShots} shot${theirShots === 1 ? "" : "s"}. Watch how each one was created.`, times(1 - tm, ["goal"]));
  const keyPasses = evs.map((e) => (e.kind === "shot" && e.team === tm ? setUpPass(e, r.passes) : null)).filter((p): p is Pass => p !== null);
  if (keyPasses.length >= 3) add("strength", "Creates chances with its passing", `${keyPasses.length} passes led straight to a shot within 8 seconds.`, keyPasses.map((p) => p.t));
  else if (myShots >= 3 && keyPasses.length === 0) add("weakness", "Shots come without a build-up pass", `${myShots} shots and none followed a pass to the shooter. The chances are coming from loose balls or long efforts.`, times(tm, ["shot"]));
  if (mine.corners >= 4) add("strength", "Wins plenty of corners", `${mine.corners} corners found. Worth a planned routine.`, times(tm, ["corner"]));
  return out;
}

/** The estimated formation and a short read of the plan, for the dashboard header. */
export function approachOf(r: Insights, tm: number): string {
  const me = r.teams[tm];
  const bits: string[] = [];
  if (me.formation) bits.push(`Shape about ${me.formation}`);
  if (me.lineHeight !== null) bits.push(me.lineHeight >= 42 ? "high defensive line" : me.lineHeight <= 30 ? "deep defensive block" : "mid block");
  if (me.passes >= 8) bits.push(me.forward / me.passes >= 0.4 ? "direct, forward passing" : "patient build-up");
  return bits.join(", ");
}
