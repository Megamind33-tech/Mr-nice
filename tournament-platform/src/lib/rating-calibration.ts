/**
 * How far the system's data rating agrees with coaches, so the weights are tuned against opinion instead of guesswork.
 * Ratings are in tenths (10 = 1.0 ... 100 = 10.0), as stored. Pure, so it can be tested without a database.
 */
export type Pair = { system: number; coach: number; position: string };
export type Calibration = {
  n: number; meanDiff: number | null; meanAbsDiff: number | null; within1: number | null; correlation: number | null;
  byGroup: { group: string; n: number; meanDiff: number }[];
  verdict: { level: "need-more" | "good" | "biased" | "weak"; text: string };
};
export const MIN_PAIRS = 30;

const grp = (p: string) => /keeper/i.test(p) ? "Goalkeepers" : /def|back/i.test(p) ? "Defenders" : /mid/i.test(p) ? "Midfielders" : /forw|strik|wing|att/i.test(p) ? "Forwards" : "Other";
const r2 = (n: number) => Math.round(n * 100) / 100;

export function calibration(pairs: Pair[]): Calibration {
  const n = pairs.length;
  if (!n) return { n: 0, meanDiff: null, meanAbsDiff: null, within1: null, correlation: null, byGroup: [], verdict: { level: "need-more", text: `No coach ratings yet. Rate at least ${MIN_PAIRS} appearances from about 10 matches before judging the system.` } };
  const d = pairs.map((p) => (p.system - p.coach) / 10);
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const meanDiff = r2(mean(d)), meanAbsDiff = r2(mean(d.map(Math.abs))), within1 = Math.round((d.filter((x) => Math.abs(x) <= 1).length / n) * 100);
  let correlation: number | null = null;
  if (n >= 3) {
    const xs = pairs.map((p) => p.system), ys = pairs.map((p) => p.coach), mx = mean(xs), my = mean(ys);
    const sxy = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0), sx = Math.sqrt(xs.reduce((s, x) => s + (x - mx) ** 2, 0)), sy = Math.sqrt(ys.reduce((s, y) => s + (y - my) ** 2, 0));
    correlation = sx > 0 && sy > 0 ? r2(sxy / (sx * sy)) : null;
  }
  const groups = new Map<string, number[]>();
  pairs.forEach((p, i) => groups.set(grp(p.position), [...(groups.get(grp(p.position)) ?? []), d[i]]));
  const byGroup = [...groups].map(([group, v]) => ({ group, n: v.length, meanDiff: r2(mean(v)) })).sort((a, b) => b.n - a.n);
  let verdict: Calibration["verdict"];
  if (n < MIN_PAIRS) verdict = { level: "need-more", text: `${n} of ${MIN_PAIRS} coach ratings so far. Too few to judge, so do not widen publishing on this.` };
  else if (correlation === null || correlation < 0.5) verdict = { level: "weak", text: `The system and coaches only loosely agree (correlation ${correlation ?? "n/a"}). Keep ratings off public pages until the weights are retuned.` };
  else if (Math.abs(meanDiff) >= 0.5) verdict = { level: "biased", text: `They agree on who is better (correlation ${correlation}) but the system rates ${meanDiff > 0 ? "higher" : "lower"} than coaches by ${Math.abs(meanDiff)} on average. Shift the base rating before widening.` };
  else verdict = { level: "good", text: `Good agreement: correlation ${correlation}, average gap ${meanDiff}, ${within1}% within one point.` };
  return { n, meanDiff, meanAbsDiff, within1, correlation, byGroup, verdict };
}
