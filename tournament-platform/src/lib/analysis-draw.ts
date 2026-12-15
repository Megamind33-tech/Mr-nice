/**
 * Drawing on the video (telestration). A drawing lives for a few seconds from a start time. Some follow tracked
 * players, so a ring stays on a runner and a back line bends as the defenders move. All coordinates are video pixels.
 * Rendering is pure canvas code, so the exported video carries the drawings too.
 */
import { z } from "zod";
import { attackDirection, convexHull, type AnalysisDoc } from "./analysis-lenses.ts";

export const KINDS = ["arrow", "line", "circle", "zone", "free", "text", "spot", "ring", "link", "backline", "shape"] as const;
export type Kind = (typeof KINDS)[number];
export type Draw = { id: string; kind: Kind; t: number; dur: number; color: string; pts: [number, number][]; text?: string; ids?: number[]; team?: number };

const pt = z.tuple([z.number().min(-5000).max(20000), z.number().min(-5000).max(20000)]);
export const drawingsSchema = z.array(z.object({
  id: z.string().min(1).max(40), kind: z.enum(KINDS), t: z.number().min(0).max(6 * 3600), dur: z.number().min(0.5).max(60),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/), pts: z.array(pt).max(400), text: z.string().max(80).optional(),
  ids: z.array(z.number().int().min(0).max(100000)).max(12).optional(), team: z.number().int().min(0).max(1).optional(),
})).max(300);

export const COLORS = ["#c9f53b", "#ffffff", "#ef4444", "#38bdf8", "#f59e0b"] as const;

type Feet = { x: number; y: number; top: number; w: number };
export function feetAt(doc: AnalysisDoc, idx: number): Map<number, Feet> {
  const out = new Map<number, Feet>();
  for (const r of doc.frames[idx]?.tracks ?? []) out.set(r[0], { x: (r[2] + r[4]) / 2, y: r[5], top: r[3], w: r[4] - r[2] });
  return out;
}

/** 0..1 for how visible a drawing is at `time`: full from its start (so a paused frame shows it), fading out over the last 0.3 s. */
export function alphaAt(d: Draw, time: number): number {
  if (time < d.t || time > d.t + d.dur) return 0;
  return Math.min(1, (d.t + d.dur - time) / 0.3 + 0.001);
}

function arrowHead(g: CanvasRenderingContext2D, a: [number, number], b: [number, number], size: number) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  g.beginPath(); g.moveTo(b[0], b[1]);
  g.lineTo(b[0] - size * Math.cos(ang - 0.45), b[1] - size * Math.sin(ang - 0.45));
  g.lineTo(b[0] - size * Math.cos(ang + 0.45), b[1] - size * Math.sin(ang + 0.45)); g.closePath(); g.fill();
}

/** The outfield players of a team in picture positions, deepest first, so the back line follows the real shot. */
export function teamFeet(doc: AnalysisDoc, idx: number, team: number): { id: number; f: Feet }[] {
  const feet = feetAt(doc, idx), teams = doc.pitch?.teams ?? {};
  return [...feet].filter(([id]) => teams[String(id)] === team && doc.tracks[String(id)]?.role === "player").map(([id, f]) => ({ id, f }));
}

export function drawAll(g: CanvasRenderingContext2D, o: { k: number; dpr: number; time: number; doc: AnalysisDoc; idx: number; drawings: readonly Draw[]; font: string }) {
  const { k, dpr, time, doc, idx } = o, feet = feetAt(doc, idx), u = dpr;
  const S = (p: [number, number]): [number, number] => [p[0] * k, p[1] * k];
  for (const d of o.drawings) {
    const a = alphaAt(d, time);
    if (a <= 0) continue;
    g.save(); g.globalAlpha = a; g.strokeStyle = d.color; g.fillStyle = d.color; g.lineWidth = 3.2 * u; g.lineCap = "round"; g.lineJoin = "round";
    g.shadowColor = "rgba(0,0,0,.7)"; g.shadowBlur = 6 * u;
    const P = d.pts.map(S);
    if (d.kind === "arrow" && P.length >= 2) { g.beginPath(); g.moveTo(...P[0]); g.lineTo(...P[1]); g.stroke(); g.shadowBlur = 0; arrowHead(g, P[0], P[1], 16 * u); }
    else if (d.kind === "line" && P.length >= 2) { g.beginPath(); g.moveTo(...P[0]); g.lineTo(...P[1]); g.stroke(); }
    else if (d.kind === "circle" && P.length >= 2) {
      const r = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]);
      g.beginPath(); g.arc(P[0][0], P[0][1], r, 0, Math.PI * 2); g.globalAlpha = a * 0.22; g.fill(); g.globalAlpha = a; g.stroke();
    } else if (d.kind === "zone" && P.length >= 3) {
      g.beginPath(); g.moveTo(...P[0]); for (const q of P.slice(1)) g.lineTo(...q); g.closePath();
      g.globalAlpha = a * 0.28; g.fill(); g.globalAlpha = a; g.setLineDash([8 * u, 6 * u]); g.stroke();
    } else if (d.kind === "free" && P.length >= 2) { g.beginPath(); g.moveTo(...P[0]); for (const q of P.slice(1)) g.lineTo(...q); g.stroke(); }
    else if (d.kind === "text" && P.length >= 1 && d.text) {
      g.shadowBlur = 0; g.font = `800 ${22 * u}px ${o.font}, system-ui`; const w = g.measureText(d.text).width + 20 * u;
      g.fillStyle = "rgba(6,8,12,.85)"; g.fillRect(P[0][0] - 4 * u, P[0][1] - 24 * u, w, 34 * u); g.fillStyle = d.color; g.fillRect(P[0][0] - 4 * u, P[0][1] - 24 * u, 4 * u, 34 * u);
      g.fillStyle = "#fff"; g.fillText(d.text, P[0][0] + 8 * u, P[0][1] + 1 * u);
    } else if (d.kind === "spot" && P.length >= 1) {
      const [x, y] = P[0], rw = 70 * u, grad = g.createLinearGradient(0, y - 260 * u, 0, y);
      grad.addColorStop(0, "rgba(255,255,255,0)"); grad.addColorStop(1, d.color + "99");
      g.shadowBlur = 0; g.fillStyle = grad; g.beginPath(); g.moveTo(x - 10 * u, y - 260 * u); g.lineTo(x + 10 * u, y - 260 * u); g.lineTo(x + rw, y); g.lineTo(x - rw, y); g.closePath(); g.fill();
      g.strokeStyle = d.color; g.beginPath(); g.ellipse(x, y, rw, rw * 0.32, 0, 0, Math.PI * 2); g.stroke();
    } else if (d.kind === "ring" && d.ids?.length) {
      const f = feet.get(d.ids[0]);
      if (f) { const rw = Math.max(26, f.w * 0.75) * k; g.beginPath(); g.ellipse(f.x * k, f.y * k, rw, rw * 0.34, 0, 0, Math.PI * 2); g.lineWidth = 4 * u; g.stroke(); g.globalAlpha = a * 0.25; g.fill(); }
    } else if (d.kind === "link" && d.ids?.length === 2) {
      const f1 = feet.get(d.ids[0]), f2 = feet.get(d.ids[1]);
      if (f1 && f2) { g.setLineDash([10 * u, 7 * u]); g.beginPath(); g.moveTo(f1.x * k, f1.y * k); g.lineTo(f2.x * k, f2.y * k); g.stroke(); g.setLineDash([]); g.shadowBlur = 0; arrowHead(g, [f1.x * k, f1.y * k], [f2.x * k, f2.y * k], 14 * u); }
    } else if ((d.kind === "backline" || d.kind === "shape") && d.team !== undefined) {
      const tf = teamFeet(doc, idx, d.team);
      if (d.kind === "backline" && tf.length >= 5) {
        // The four deepest players (the keeper excluded), joined from side to side across the picture.
        const dir = attackDirection(doc, d.team), by = doc.pitch!.frames[idx]?.p;
        const xr = new Map((by ?? []).map((q) => [q[0], dir * q[1]]));
        const line = tf.filter((q) => xr.has(q.id)).sort((p, q) => xr.get(p.id)! - xr.get(q.id)!).slice(1, 5).sort((p, q) => p.f.x - q.f.x);
        if (line.length >= 3) { g.lineWidth = 4 * u; g.beginPath(); line.forEach((q, i) => (i ? g.lineTo(q.f.x * k, q.f.y * k) : g.moveTo(q.f.x * k, q.f.y * k))); g.stroke(); for (const q of line) { g.beginPath(); g.arc(q.f.x * k, q.f.y * k, 6 * u, 0, 7); g.fill(); } }
      } else if (d.kind === "shape" && tf.length >= 4) {
        const hull = convexHull(tf.map((q) => [q.f.x * k, q.f.y * k] as [number, number]));
        if (hull.length >= 3) {
          g.beginPath(); hull.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath();
          g.globalAlpha = a * 0.3; g.fill(); g.globalAlpha = a; g.stroke();
          g.save(); g.clip(); g.globalAlpha = a * 0.25; g.strokeStyle = "#fff"; g.lineWidth = 2 * u;
          const xs = hull.map((q) => q[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), ys = hull.map((q) => q[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
          for (let x = x0 - (y1 - y0); x < x1; x += 22 * u) { g.beginPath(); g.moveTo(x, y1); g.lineTo(x + (y1 - y0), y0); g.stroke(); }
          g.restore();
        }
      }
    }
    g.restore();
  }
}

/** The assistant coach: drawings chosen from the tracking for the moment on screen. Pure and testable. */
export type Suggestion = { id: string; label: string; hint: string; make: (time: number) => Draw[] };
export function suggest(doc: AnalysisDoc, idx: number, own: number): Suggestion[] {
  const pf = doc.pitch?.frames[idx];
  if (!pf) return [];
  const teams = doc.pitch!.teams, dir = attackDirection(doc, own);
  const uid = () => `d${Math.random().toString(36).slice(2, 10)}`;
  const mk = (kind: Kind, t: number, extra: Partial<Draw>, color = "#c9f53b", dur = 5): Draw => ({ id: uid(), kind, t, dur, color, pts: [], ...extra });
  const carrier = pf.c;
  const out: Suggestion[] = [];
  if (carrier !== null) {
    const ct = teams[String(carrier)];
    // Teammates with room: at least 5 m from every opponent, and not behind the ball carrier.
    const me = pf.p.find((q) => q[0] === carrier), foes = pf.p.filter((q) => teams[String(q[0])] === 1 - ct);
    const free = me ? pf.p.filter((q) => q[0] !== carrier && teams[String(q[0])] === ct && doc.tracks[String(q[0])]?.role === "player"
      && (q[1] - me[1]) * (ct === own ? dir : -dir) > -4 && Math.min(...foes.map((f) => Math.hypot(f[1] - q[1], f[2] - q[2])), 99) >= 5).slice(0, 4) : [];
    out.push({ id: "carrier", label: "Ring the ball carrier", hint: "A ring that stays on the player with the ball", make: (t) => [mk("ring", t, { ids: [carrier] }, ct === own ? "#c9f53b" : "#fb923c")] });
    if (free.length) out.push({ id: "options", label: "Show passing options", hint: `${free.length} teammate${free.length > 1 ? "s" : ""} with space to receive`, make: (t) => [mk("ring", t, { ids: [carrier] }), ...free.map((q) => mk("link", t, { ids: [carrier, q[0]] }, "#ffffff"))] });
  }
  out.push({ id: "back-us", label: "Show our back line", hint: "Joins the last defenders and follows them", make: (t) => [mk("backline", t, { team: own }, "#c9f53b", 6)] });
  out.push({ id: "back-them", label: "Show their back line", hint: "Where their defence is standing", make: (t) => [mk("backline", t, { team: 1 - own }, "#fb923c", 6)] });
  out.push({ id: "shape-us", label: "Show our team shape", hint: "The outline of our team, live", make: (t) => [mk("shape", t, { team: own }, "#38bdf8", 6)] });
  out.push({ id: "shape-them", label: "Show their team shape", hint: "The outline of the opponent", make: (t) => [mk("shape", t, { team: 1 - own }, "#fb923c", 6)] });
  return out;
}

/** Everything useful for the moment: used by the one-tap "Draw this moment" button. */
export function autoMoment(doc: AnalysisDoc, idx: number, own: number, time: number): Draw[] {
  const s = suggest(doc, idx, own), pick = (id: string) => s.find((x) => x.id === id)?.make(time) ?? [];
  const opts = pick("options");
  return [...(opts.length ? opts : pick("carrier")), ...pick("back-them")];
}

/** The nearest tracked player to a picture point, within `reach` pixels of their feet or inside their box. */
export function playerAt(doc: AnalysisDoc, idx: number, x: number, y: number, reach = 70): number | null {
  let best: number | null = null, bd = reach * reach;
  for (const r of doc.frames[idx]?.tracks ?? []) {
    if (x >= r[2] - 6 && x <= r[4] + 6 && y >= r[3] - 6 && y <= r[5] + 6) return r[0];
    const d = ((r[2] + r[4]) / 2 - x) ** 2 + (r[5] - y) ** 2;
    if (d < bd) { bd = d; best = r[0]; }
  }
  return best;
}
