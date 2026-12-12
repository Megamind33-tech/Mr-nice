/**
 * Pattern presets for the kit studio. Each one is a group of ordinary shapes laid out on the sheet so it
 * continues from front to back and onto the sleeves like a real sublimated kit. Every part stays editable.
 */
import { Circle, FabricObject, Gradient, Group, Path, Polygon, Rect } from "fabric";
// Shapes are placed by their top-left corner here.
FabricObject.ownDefaults.originX = "left"; FabricObject.ownDefaults.originY = "top";
import { PANELS, SHEET, type PanelId, type Rect as Box } from "./garments";

type P = [number, number];
const pt = (r: Box, u: number, v: number): P => [r.x + u * r.w, r.y + (1 - v) * r.h];
const poly = (r: Box, pts: P[], fill: string, opacity = 1) => new Polygon(pts.map(([u, v]) => { const [x, y] = pt(r, u, v); return { x, y }; }), { fill, opacity, objectCaching: false });
const BODY: PanelId[] = ["front", "back"], SLEEVES: PanelId[] = ["sleeveL", "sleeveR"];
function rng(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

export const PATTERN_PRESETS: Record<string, { label: string; make: (c: string) => FabricObject[] }> = {
  stripes: { label: "Stripes", make: (c) => [...BODY, ...SLEEVES].flatMap((p) => { const r = PANELS[p], w = 104; return [-3, -2, -1, 0, 1, 2, 3].map((k) => new Rect({ left: r.x + r.w / 2 + k * 2 * w - w / 2, top: r.y, width: w, height: r.h, fill: c })); }) },
  pinstripes: { label: "Pinstripes", make: (c) => [...BODY, ...SLEEVES].flatMap((p) => { const r = PANELS[p]; return Array.from({ length: 16 }, (_, k) => new Rect({ left: r.x + r.w / 2 + (k - 8) * 64 + 28, top: r.y, width: 8, height: r.h, fill: c })); }) },
  hoops: { label: "Hoops", make: (c) => Array.from({ length: 8 }, (_, k) => new Rect({ left: 0, top: 70 + k * 260, width: SHEET, height: 130, fill: c })) },
  halves: { label: "Halves", make: (c) => [new Rect({ left: PANELS.front.x + 512, top: 0, width: 512, height: PANELS.front.h, fill: c }), new Rect({ left: PANELS.back.x, top: 0, width: 512, height: PANELS.back.h, fill: c }), new Rect({ ...xywh(PANELS.sleeveR), fill: c })] },
  sash: { label: "Sash", make: (c) => [poly(PANELS.front, [[-0.1, 0.9], [0.17, 1.06], [1.1, 0.15], [0.83, -0.01]], c), poly(PANELS.back, [[-0.1, 0.15], [0.17, -0.01], [1.1, 0.9], [0.83, 1.06]], c)] },
  chevron: { label: "Chevron", make: (c) => BODY.map((p) => poly(PANELS[p], [[0, 0.74], [0.5, 0.52], [1, 0.74], [1, 0.62], [0.5, 0.4], [0, 0.62]], c)) },
  sides: { label: "Side panels", make: (c) => BODY.flatMap((p) => [poly(PANELS[p], [[0, 0], [0.13, 0], [0.09, 0.8], [0, 0.8]], c), poly(PANELS[p], [[1, 0], [0.87, 0], [0.91, 0.8], [1, 0.8]], c)]) },
  yoke: { label: "Shoulder yoke", make: (c) => [...BODY.map((p) => poly(PANELS[p], [[0, 1], [1, 1], [1, 0.8], [0.5, 0.74], [0, 0.8]], c)), ...SLEEVES.map((p) => poly(PANELS[p], [[0, 1], [1, 1], [1, 0.72], [0, 0.72]], c))] },
  fade: { label: "Fade", make: (c) => [new Rect({ left: 0, top: 0, width: SHEET, height: PANELS.front.h, fill: new Gradient({ type: "linear", gradientUnits: "pixels", coords: { x1: 0, y1: PANELS.front.h, x2: 0, y2: 380 }, colorStops: [{ offset: 0, color: rgba(c, 1) }, { offset: 1, color: rgba(c, 0) }] }) })] },
  halftone: { label: "Halftone", make: (c) => { const out: FabricObject[] = []; for (let y = 520; y < PANELS.front.h; y += 34) for (let x = 17; x < SHEET; x += 34) { const r = 2 + 15 * ((y - 520) / (PANELS.front.h - 520)); out.push(new Circle({ left: x - r, top: y - r, radius: r, fill: c, objectCaching: false })); } return out; } },
  shards: { label: "Shards", make: (c) => { const r = rng(7), out: FabricObject[] = []; for (const p of BODY) for (let k = 0; k < 34; k++) { const u = r(), v = r() * 0.85, s = 0.1 + r() * 0.18; out.push(poly(PANELS[p], [[u, v], [u + s, v + s * (r() - 0.2)], [u + s * r(), v - s * 0.9]], c, 0.18 + r() * 0.55)); } return out; } },
  waves: { label: "Waves", make: (c) => [0, 1, 2].map((k) => { const y = 520 + k * 300, a = 60 + k * 10; let d = `M 0 ${y}`; for (let x = 0; x <= SHEET; x += 64) d += ` L ${x} ${y + a * Math.sin(x / 160 + k)}`; d += ` L ${SHEET} ${y + 120} `; for (let x = SHEET; x >= 0; x -= 64) d += ` L ${x} ${y + 120 + a * Math.sin(x / 160 + k + 0.6)}`; return new Path(d + " Z", { fill: c, opacity: 0.9 - k * 0.2, objectCaching: false }); }) },
};
/** #rrggbb with an alpha, as rgba(). */
export const rgba = (hex: string, a: number) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
const alphaOf = (c: string) => { const m = /rgba\([^)]*,\s*([\d.]+)\)/.exec(c); return m ? Number(m[1]) : 1; };
function xywh(r: Box) { return { left: r.x, top: r.y, width: r.w, height: r.h }; }

export function patternGroup(id: string, colour: string) {
  const p = PATTERN_PRESETS[id];
  return new Group(p.make(colour), { subTargetCheck: false, interactive: false, objectCaching: true });
}
/** Recolour every part of a pattern group, keeping fades as fades. */
export function recolour(o: FabricObject, colour: string) {
  const parts = o instanceof Group ? o.getObjects() : [o];
  for (const x of parts) {
    const f = x.fill;
    if (f instanceof Gradient) x.set({ fill: new Gradient({ type: f.type, gradientUnits: f.gradientUnits, coords: f.coords, colorStops: f.colorStops.map((s) => ({ offset: s.offset, color: rgba(colour, alphaOf(s.color)) })) }) });
    else x.set({ fill: colour });
  }
  o.set({ dirty: true });
}
