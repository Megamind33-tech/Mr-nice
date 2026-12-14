/**
 * Graphics templates: match day, results, signings, champions, line-ups, events... in five backdrop styles drawn from
 * sports broadcast and fight-night artwork (light burst and sparks, neon broadcast, diagonal slash, floodlit stadium,
 * clean print). Every template is drawn for any size from FORMATS, in the club's colours, with the club's real data,
 * and every piece is an ordinary editable layer: text, shapes, gradients and the player photo slot.
 *
 * Pure: runs in the studio (browser), the template gallery renderer (server) and tests.
 */
import { circle, line, polygon, rect, text } from "../../vendor/lumio/design/builders.ts";
import type { DesignDoc, PageBackground, SerializedObject } from "../../vendor/lumio/design/types.ts";
import { CREST_INITIALS_NAME, CREST_NAME, initials } from "../ticket-studio-design/index.ts";
import { formatById, PHOTO_HINT_NAME, photoSlotName, withSample, type FormatId, type GraphicContext, type Person } from "./index.ts";

/* ------------------------------------------------------------------ colour */

function rgb(hex: string): [number, number, number] {
  const h = /^#?([0-9a-f]{6})$/i.exec(hex.trim())?.[1] ?? "c9f53b";
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** `hex` mixed toward black (amount < 0) or white (amount > 0). */
export function shade(hex: string, amount: number) {
  const t = amount < 0 ? 0 : 255, p = Math.abs(amount);
  return "#" + rgb(hex).map((v) => Math.round(v + (t - v) * p).toString(16).padStart(2, "0")).join("");
}
const rgba = (hex: string, a: number) => `rgba(${rgb(hex).join(",")},${a})`;
export const inkOn = (hex: string) => (luminance(hex) > 0.36 ? "#0b0d12" : "#ffffff");
const valid = (hex: string | undefined) => (hex && /^#[0-9a-f]{6}$/i.test(hex) ? hex : undefined);
/** On dark artwork a very dark club colour would vanish: lift it until it reads. */
function onDark(hex: string) { let c = hex; for (let i = 0; i < 6 && luminance(c) < 0.12; i++) c = shade(c, 0.25); return c; }

/* ------------------------------------------------------------------ gradients (Fabric's serialized form) */

type Stop = [number, string];
function linear(w: number, h: number, angle: number, stops: Stop[]) {
  const rad = ((angle - 90) * Math.PI) / 180, cx = w / 2, cy = h / 2;
  const half = (Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad))) / 2;
  return {
    type: "linear", gradientUnits: "pixels", offsetX: 0, offsetY: 0, gradientTransform: null,
    coords: { x1: cx - Math.cos(rad) * half, y1: cy - Math.sin(rad) * half, x2: cx + Math.cos(rad) * half, y2: cy + Math.sin(rad) * half },
    colorStops: stops.map(([offset, color]) => ({ offset, color })),
  };
}
function radial(w: number, h: number, stops: Stop[], cx = 0.5, cy = 0.5, r = 0.75) {
  const R = Math.max(w, h) * r;
  return {
    type: "radial", gradientUnits: "pixels", offsetX: 0, offsetY: 0, gradientTransform: null,
    coords: { x1: w * cx, y1: h * cy, r1: 0, x2: w * cx, y2: h * cy, r2: R },
    colorStops: stops.map(([offset, color]) => ({ offset, color })),
  };
}
const filled = (o: SerializedObject, fill: unknown) => ({ ...o, fill });

/** A polygon from page-space points (builders.polygon centres its points' box on the given centre). */
function poly(points: { x: number; y: number }[], fill: string, o: Parameters<typeof polygon>[4] = {}) {
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return polygon(cx, cy, points.map((p) => ({ x: p.x - cx, y: p.y - cy })), fill, o);
}

/** Repeatable randomness, so a template looks the same every time it is drawn. */
function rng(seed: string) {
  let a = 0;
  for (const ch of seed) a = (Math.imul(a ^ ch.charCodeAt(0), 2654435761) >>> 0);
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ type */

/** Rough width of one capital, as a share of the font size, to size headline text so it fits on one line. */
const EM: Record<string, number> = {
  Anton: 0.5, "Bebas Neue": 0.42, Oswald: 0.56, Teko: 0.44, "Saira Condensed": 0.5, Inter: 0.7, Montserrat: 0.74,
  "Russo One": 0.74, "Archivo Black": 0.8, "Black Ops One": 0.72, "Playfair Display": 0.62,
};
function fit(s: string, font: string, maxW: number, maxFs: number, charSpacing = 0) {
  const n = Math.max(1, ...s.split("\n").map((l) => l.length));
  return Math.floor(Math.min(maxFs, maxW / (n * ((EM[font] ?? 0.6) + charSpacing / 1000))));
}
const upper = (s: string) => s.toLocaleUpperCase("en-GB");

/* ------------------------------------------------------------------ layout */

type Box = { x: number; y: number; w: number; h: number };
type Layout = {
  W: number; H: number; pad: number; wide: boolean; banner: boolean;
  /** Big background word. */ word: Box;
  /** The photo slot. */ photo: Box;
  /** Where the main text block sits. */ copy: Box;
  /** Base unit for type sizes. */ u: number;
};
function layout(W: number, H: number): Layout {
  const wide = W / H > 1.2, banner = W / H > 2.4, pad = Math.round(Math.min(W, H) * 0.055), u = Math.min(W, H);
  if (banner) return { W, H, pad, wide, banner, u, word: { x: pad, y: H * 0.06, w: W * 0.6, h: H * 0.34 }, photo: { x: W * 0.64, y: H * 0.02, w: W * 0.28, h: H * 0.98 }, copy: { x: pad, y: H * 0.42, w: W * 0.58, h: H * 0.5 } };
  if (wide) return { W, H, pad, wide, banner, u, word: { x: pad, y: H * 0.06, w: W * 0.56, h: H * 0.22 }, photo: { x: W * 0.5, y: H * 0.06, w: W * 0.46, h: H * 0.94 }, copy: { x: pad, y: H * 0.42, w: W * 0.5, h: H * 0.5 } };
  const sq = H / W < 1.15;
  return {
    W, H, pad, wide, banner, u,
    word: { x: W * 0.03, y: pad * 1.2 + u * 0.13, w: W * 0.94, h: H * (sq ? 0.17 : 0.15) },
    photo: sq ? { x: W * 0.18, y: H * 0.2, w: W * 0.64, h: H * 0.52 } : { x: W * 0.1, y: H * 0.2, w: W * 0.8, h: H * 0.6 },
    copy: sq ? { x: pad, y: H * 0.7, w: W - pad * 2, h: H * 0.26 } : { x: pad, y: H * 0.78, w: W - pad * 2, h: H * 0.19 },
  };
}

/* ------------------------------------------------------------------ pieces */

const BUST = "M50 6 C63 6 71 17 71 31 C71 45 62 56 50 56 C38 56 29 45 29 31 C29 17 37 6 50 6 Z M4 100 C4 78 20 63 38 61 L50 70 L62 61 C80 63 96 78 96 100 Z";

/** The photo slot: a glowing figure the club swaps for a cut-out player photo, and a hint that goes with it. */
function photoSlot(b: Box, n = 1, sample?: { src: string; w: number; h: number }): SerializedObject[] {
  const name = photoSlotName(n);
  if (sample) {
    const s = Math.min(b.h / sample.h, (b.w * 1.25) / sample.w);
    return [{ type: "Image", version: "7.4.0", src: sample.src, crossOrigin: null, left: b.x + b.w / 2, top: b.y + b.h - (sample.h * s) / 2, width: sample.w, height: sample.h, scaleX: s, scaleY: s, angle: 0, opacity: 1, cropX: 0, cropY: 0, name }];
  }
  const side = Math.min(b.w, b.h);
  const shape: SerializedObject = { type: "Path", left: b.x + b.w / 2, top: b.y + b.h - side / 2, path: BUST, scaleX: side / 100, scaleY: side / 100, angle: 0, opacity: 1, stroke: null, strokeWidth: 0, name,
    fill: linear(100, 100, 180, [[0, "rgba(255,255,255,0.34)"], [1, "rgba(255,255,255,0.06)"]]) };
  const fs = Math.round(side * 0.045);
  return [shape, text(b.x, b.y + b.h - side * 0.62, b.w, "Add a player photo\nPhoto panel", { fontSize: fs, fontFamily: "Inter", fontWeight: "bold", fill: "rgba(255,255,255,0.75)", align: "center", lineHeight: 1.3, name: `${PHOTO_HINT_NAME}${n === 1 ? "" : ` ${n}`}` })];
}

function crest(cx: number, cy: number, r: number, fill: string, ink: string, club: string, ring?: string): SerializedObject[] {
  const fs = Math.round(r * 0.74);
  return [
    circle(cx, cy, r, fill, { name: CREST_NAME, ...(ring ? { stroke: ring, strokeWidth: Math.max(3, r * 0.08) } : {}) }),
    text(cx - r, cy - fs * 0.6, r * 2, initials(club), { fontSize: fs, fontFamily: "Oswald", fontWeight: "bold", fill: ink, align: "center", name: CREST_INITIALS_NAME }),
  ];
}

/** The club's crest and name in the top corner. */
function brand(L: Layout, club: string, place: string, a: string, light = true): SerializedObject[] {
  const r = Math.round(L.u * 0.055), x = L.pad, y = L.pad;
  const ink = light ? "#ffffff" : "#0b0d12";
  const fs = Math.round(L.u * 0.026);
  return [
    ...crest(x + r, y + r, r, a, inkOn(a), club, light ? "rgba(255,255,255,0.85)" : "#0b0d12"),
    text(x + r * 2 + L.u * 0.02, y + r - fs * 1.15, L.W * 0.5, upper(club), { fontSize: fs, fontFamily: "Oswald", fontWeight: "bold", fill: ink, charSpacing: 120, name: "Club name" }),
    text(x + r * 2 + L.u * 0.02, y + r + fs * 0.05, L.W * 0.5, upper(place), { fontSize: Math.round(fs * 0.78), fontFamily: "Inter", fontWeight: "bold", fill: light ? "rgba(255,255,255,0.65)" : "rgba(11,13,18,0.6)", charSpacing: 160, name: "Place" }),
  ];
}

/** The huge word behind the player. */
function bigWord(L: Layout, word: string, o: { fill: unknown; stroke?: string; glow?: string; font?: string; maxFs?: number; box?: Box; align?: "left" | "center" }): SerializedObject {
  const b = o.box ?? L.word, font = o.font ?? "Anton";
  const lines = word.split("\n").length;
  const fs = fit(word, font, b.w, Math.min(o.maxFs ?? Infinity, b.h / (lines * 1.02)));
  const t = text(b.x, b.y, b.w, word, { fontSize: fs, fontFamily: font, fill: "#000", align: o.align ?? (L.wide ? "left" : "center"), lineHeight: 0.92, name: "Big word",
    ...(o.stroke ? { stroke: o.stroke, strokeWidth: Math.max(2, fs * 0.012) } : {}), ...(o.glow ? { shadow: { color: o.glow, blur: fs * 0.25 } } : {}) });
  return filled(t, o.fill);
}

/** Label + big name + line under it: the bottom of most player graphics. */
function nameBlock(L: Layout, label: string, name: string, sub: string, c: { label: string; name: string; sub: string; nameFont?: string; glow?: string }): SerializedObject[] {
  const b = L.copy, align = L.wide ? "left" : "center";
  const nameFont = c.nameFont ?? "Anton";
  const nfs = fit(upper(name), nameFont, b.w, b.h * (L.wide ? 0.38 : 0.5));
  const lfs = Math.round(Math.min(nfs * 0.36, fit(upper(label), "Oswald", b.w, 200, 120)));
  const sfs = Math.round(Math.min(nfs * 0.28, fit(sub, "Inter", b.w, 200)));
  let y = b.y;
  const out: SerializedObject[] = [];
  if (label) { out.push(text(b.x, y, b.w, upper(label), { fontSize: lfs, fontFamily: "Oswald", fontWeight: "bold", fill: c.label, align, charSpacing: 120, name: "Label" })); y += lfs * 1.25; }
  out.push(text(b.x, y, b.w, upper(name), { fontSize: nfs, fontFamily: nameFont, fill: c.name, align, lineHeight: 0.95, name: "Name", ...(c.glow ? { shadow: { color: c.glow, blur: nfs * 0.18 } } : {}) }));
  y += nfs * 1.12;
  if (sub) out.push(text(b.x, y, b.w, sub, { fontSize: sfs, fontFamily: "Inter", fontWeight: "bold", fill: c.sub, align, charSpacing: 60, name: "Details" }));
  return out;
}

const personLine = (p: Person | undefined) => [p?.number != null ? `#${p.number}` : "", p?.detail ?? ""].filter(Boolean).join("  ·  ");
const when = (c: { date?: string; time?: string }) => [c.date, c.time].filter(Boolean).join("  ·  ");

/* ------------------------------------------------------------------ backdrops */

type Style = "blaze" | "neon" | "slash" | "stadium" | "clean";
type Palette = { a: string; a2: string };

/** Light burst, flying sparks and two spinning blades, after fight-night artwork. */
function blaze(L: Layout, p: Palette, seed: string): { background: PageBackground; objects: SerializedObject[] } {
  const { W, H } = L, r = rng(seed), cx = L.wide ? W * 0.72 : W / 2, cy = L.wide ? H * 0.45 : H * 0.42;
  const out: SerializedObject[] = [];
  out.push(filled(rect(0, 0, W, H, "#000", { name: "Glow" }), radial(W, H, [[0, shade(p.a2, 0.5)], [0.18, p.a2], [0.45, shade(p.a, -0.35)], [0.8, shade(p.a, -0.85)], [1, "#030303"]], cx / W, cy / H, 0.8)));
  const R = Math.hypot(W, H);
  for (let i = 0; i < 30; i++) {
    const t = (i / 30) * Math.PI * 2 + r() * 0.08, s = 0.035 + r() * 0.05;
    out.push(poly([{ x: cx, y: cy }, { x: cx + Math.cos(t - s) * R, y: cy + Math.sin(t - s) * R }, { x: cx + Math.cos(t + s) * R, y: cy + Math.sin(t + s) * R }], "#ffffff", { opacity: 0.035 + r() * 0.05, name: "Light ray" }));
  }
  // Two blades at the sides, half off the page.
  const br = L.wide ? H * 0.62 : W * 0.42;
  for (const [bx, by] of (L.wide ? [[W * 0.36, H * 0.15], [W * 1.02, H * 0.95]] : [[-W * 0.08, H * 0.36], [W * 1.08, H * 0.36]]) as [number, number][]) {
    const pts = Array.from({ length: 48 }, (_, i) => { const t = (i / 48) * Math.PI * 2, rr = i % 2 ? br : br * 0.86; return { x: bx + Math.cos(t) * rr, y: by + Math.sin(t) * rr }; });
    out.push(filled(poly(pts, "#000", { opacity: 0.55, name: "Blade" }), linear(br * 2, br * 2, 35, [[0, "#f4f1e6"], [0.35, "#6f6a5c"], [0.55, "#e9e2cc"], [1, "#2c2a24"]])));
    out.push(filled(circle(bx, by, br * 0.62, "#000", { opacity: 0.5, name: "Blade core" }), radial(br * 1.24, br * 1.24, [[0, shade(p.a2, -0.2)], [1, "#151410"]], 0.5, 0.5, 0.5)));
  }
  for (let i = 0; i < 26; i++) out.push(circle(r() * W, r() * H, L.u * (0.004 + r() * 0.018), i % 3 ? p.a2 : "#ffffff", { opacity: 0.12 + r() * 0.3, name: "Bokeh", shadow: { color: p.a2, blur: L.u * 0.02 } }));
  for (let i = 0; i < 110; i++) {
    const t = r() * Math.PI * 2, d = (0.12 + r() * 0.9) * Math.max(W, H) * 0.6, len = L.u * (0.01 + r() * 0.045);
    const x = cx + Math.cos(t) * d, y = cy + Math.sin(t) * d;
    if (x < 0 || y < 0 || x > W || y > H) continue;
    out.push(rect(x - len / 2, y - L.u * 0.0013, len, L.u * 0.0026 + r() * L.u * 0.002, r() > 0.25 ? shade(p.a2, 0.35) : "#ffffff", { angle: (t * 180) / Math.PI, opacity: 0.45 + r() * 0.55, name: "Spark", shadow: { color: p.a2, blur: L.u * 0.008 } }));
  }
  return { background: "#050505", objects: out };
}

/** Broadcast look: chevron light bars, light dots, a column of the club's initials. */
function neon(L: Layout, p: Palette, seed: string, club: string): { background: PageBackground; objects: SerializedObject[] } {
  const { W, H } = L, r = rng(seed), out: SerializedObject[] = [];
  out.push(filled(rect(0, 0, W, H, "#000", { name: "Backdrop" }), linear(W, H, 120, [[0, "#06060b"], [0.55, shade(p.a, -0.82)], [1, shade(p.a, -0.55)]])));
  const x0 = L.wide ? W * 0.45 : W * 0.38;
  for (let i = 0; i < 5; i++) {
    const y = H * (0.08 + i * 0.12), t = L.u * (0.018 + (i % 2) * 0.012), len = W * (0.5 + r() * 0.2);
    out.push(poly([{ x: x0 + i * W * 0.04, y }, { x: x0 + i * W * 0.04 + len, y }, { x: x0 + i * W * 0.04 + len + t * 2, y: y + t }, { x: x0 + i * W * 0.04 + t * 2, y: y + t }], p.a, { opacity: 0.85 - i * 0.12, name: "Light bar", shadow: { color: p.a, blur: L.u * 0.03 } }));
  }
  for (let i = 0; i < 4; i++) out.push(poly([{ x: W * (0.62 + i * 0.07), y: H * 0.05 }, { x: W * (0.7 + i * 0.07), y: H * 0.05 }, { x: W * (0.58 + i * 0.07), y: H * 0.42 }, { x: W * (0.5 + i * 0.07), y: H * 0.42 }], "rgba(0,0,0,0)", { stroke: shade(p.a, 0.25), strokeWidth: Math.max(2, L.u * 0.003), opacity: 0.55, name: "Chevron" }));
  for (let i = 0; i < 7; i++) out.push(circle(W * (0.66 + i * 0.045), H * (0.33 - i * 0.035), L.u * 0.01, "#ffffff", { name: "Light", shadow: { color: "#ffffff", blur: L.u * 0.03 } }));
  // grid floor
  for (let i = 0; i <= 10; i++) out.push(line(W * 0.5 + (i - 5) * W * 0.02, H * 0.62, W * 0.5 + (i - 5) * W * 0.22, H, shade(p.a, 0.2), Math.max(1, L.u * 0.0015), { opacity: 0.22, name: "Grid" }));
  for (let i = 0; i < 6; i++) { const y = H * (0.66 + i * i * 0.012); out.push(line(0, y, W, y, shade(p.a, 0.2), Math.max(1, L.u * 0.0015), { opacity: 0.18, name: "Grid" })); }
  // column of outlined initials down the left edge
  const ini = initials(club), fs = Math.round(L.u * 0.12);
  for (let i = 0; i * fs * 0.95 < H; i++) out.push(text(-fs * 0.1, i * fs * 0.95, fs * 3, ini, { fontSize: fs, fontFamily: "Anton", fill: "rgba(0,0,0,0)", stroke: i % 3 === 1 ? p.a2 : shade(p.a, 0.3), strokeWidth: Math.max(1.5, fs * 0.012), opacity: 0.3, name: "Initials" }));
  return { background: "#06060b", objects: out };
}

/** Diagonal slash and halftone, after street-style matchday posters. */
function slash(L: Layout, p: Palette, seed: string): { background: PageBackground; objects: SerializedObject[] } {
  const { W, H } = L, r = rng(seed), out: SerializedObject[] = [];
  const dark = shade(p.a, -0.86);
  out.push(filled(rect(0, 0, W, H, "#000", { name: "Backdrop" }), linear(W, H, 160, [[0, shade(dark, 0.08)], [1, "#050505"]])));
  out.push(filled(poly([{ x: W * 0.42, y: 0 }, { x: W * 0.82, y: 0 }, { x: W * 0.46, y: H }, { x: W * 0.06, y: H }], "#000", { name: "Slash" }), linear(W, H, 200, [[0, shade(p.a, 0.15)], [1, shade(p.a, -0.3)]])));
  out.push(poly([{ x: W * 0.86, y: 0 }, { x: W * 0.9, y: 0 }, { x: W * 0.54, y: H }, { x: W * 0.5, y: H }], p.a2, { name: "Slash line" }));
  out.push(poly([{ x: W * 0.92, y: 0 }, { x: W * 0.935, y: 0 }, { x: W * 0.575, y: H }, { x: W * 0.56, y: H }], p.a2, { opacity: 0.6, name: "Slash line" }));
  const gap = L.u * 0.028;
  for (let row = 0; row < 14; row++) for (let col = 0; col < 14; col++) {
    const rad = gap * 0.42 * (1 - (row + col) / 28);
    if (rad > 1.2) out.push(circle(W - col * gap - gap, H - row * gap - gap, rad, p.a2, { opacity: 0.55, name: "Halftone" }));
  }
  for (let i = 0; i < 40; i++) { const y = r() * H; out.push(rect(0, y, W, L.u * 0.0015, "#ffffff", { opacity: 0.03 + r() * 0.04, name: "Scratch" })); }
  return { background: "#050505", objects: out };
}

/** Night match under floodlights. */
function stadium(L: Layout, p: Palette, seed: string): { background: PageBackground; objects: SerializedObject[] } {
  const { W, H } = L, r = rng(seed), out: SerializedObject[] = [];
  out.push(filled(rect(0, 0, W, H, "#000", { name: "Sky" }), linear(W, H, 180, [[0, "#03050b"], [0.55, shade(p.a, -0.8)], [1, shade(p.a, -0.45)]])));
  for (const [lx, dir] of [[W * 0.06, 1], [W * 0.94, -1]] as [number, number][]) {
    const ly = H * 0.06;
    out.push(filled(poly([{ x: lx, y: ly }, { x: lx + dir * W * 0.95, y: H }, { x: lx + dir * W * 0.35, y: H }], "#000", { opacity: 0.5, name: "Floodlight beam" }), linear(W, H, 180, [[0, "rgba(255,255,255,0.35)"], [1, "rgba(255,255,255,0)"]])));
    for (let i = 0; i < 6; i++) out.push(circle(lx + dir * (i % 3) * L.u * 0.03, ly + Math.floor(i / 3) * L.u * 0.03, L.u * 0.011, "#ffffff", { name: "Floodlight", shadow: { color: "#fffbe6", blur: L.u * 0.05 } }));
  }
  // crowd haze and pitch
  for (let i = 0; i < 160; i++) out.push(circle(r() * W, H * (0.5 + r() * 0.12), L.u * (0.002 + r() * 0.004), r() > 0.8 ? p.a2 : "#ffffff", { opacity: 0.15 + r() * 0.35, name: "Crowd light" }));
  out.push(filled(rect(0, H * 0.7, W, H * 0.3, "#000", { name: "Pitch" }), linear(W, H * 0.3, 180, [[0, "rgba(16,70,38,0)"], [1, "rgba(16,70,38,0.75)"]])));
  out.push(filled(circle(W / 2, H * 1.02, L.u * 0.3, "rgba(0,0,0,0)", { stroke: "rgba(255,255,255,0.35)", strokeWidth: Math.max(2, L.u * 0.004), name: "Centre circle" }), "rgba(0,0,0,0)"));
  out.push(line(0, H * 0.86, W, H * 0.86, "rgba(255,255,255,0.18)", Math.max(2, L.u * 0.003), { name: "Pitch line" }));
  return { background: "#03050b", objects: out };
}

/** Light print look. */
function clean(L: Layout, p: Palette): { background: PageBackground; objects: SerializedObject[] } {
  const { W, H } = L, out: SerializedObject[] = [];
  out.push(filled(poly(L.wide ? [{ x: W * 0.55, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: W * 0.42, y: H }] : [{ x: 0, y: H * 0.58 }, { x: W, y: H * 0.42 }, { x: W, y: H }, { x: 0, y: H }], "#000", { name: "Colour block" }), linear(W, H, 135, [[0, p.a], [1, shade(p.a, -0.35)]])));
  const gap = L.u * 0.03;
  for (let row = 0; row < 6; row++) for (let col = 0; col < 10; col++) out.push(circle(W - L.pad - col * gap, L.pad + row * gap, L.u * 0.004, shade(p.a, -0.2), { opacity: 0.45, name: "Dots" }));
  return { background: "#f3f2ee", objects: out };
}

function backdrop(style: Style, L: Layout, p: Palette, seed: string, club: string) {
  if (style === "blaze") return blaze(L, p, seed);
  if (style === "neon") return neon(L, p, seed, club);
  if (style === "slash") return slash(L, p, seed);
  if (style === "stadium") return stadium(L, p, seed);
  return clean(L, p);
}

/** Darkens the edges and the bottom so text and the player stand out. */
function finish(L: Layout, strong = 0.85): SerializedObject[] {
  const { W, H } = L;
  return [
    filled(rect(0, 0, W, H, "#000", { name: "Vignette" }), radial(W, H, [[0, "rgba(0,0,0,0)"], [0.62, "rgba(0,0,0,0)"], [1, `rgba(0,0,0,${0.75 * strong})`]], 0.5, 0.45, 0.62)),
    filled(rect(0, L.wide ? H * 0.35 : H * 0.6, W, L.wide ? H * 0.65 : H * 0.4, "#000", { name: "Shade" }), linear(W, H * 0.4, L.wide ? 90 : 180, L.wide ? [[0, `rgba(0,0,0,${strong})`], [0.6, "rgba(0,0,0,0)"]] : [[0, "rgba(0,0,0,0)"], [0.55, `rgba(0,0,0,${0.75 * strong})`], [1, `rgba(0,0,0,${strong})`]])),
  ];
}

/* ------------------------------------------------------------------ templates */

export type BuildInput = { L: Layout; c: ReturnType<typeof withSample>; p: Palette; seed: string; samples: boolean };
export type GraphicTemplate = {
  id: string; name: string; category: string; style: Style; tags: string[];
  /** What data the template shows best; the studio offers the matching pickers. */
  needs: ("person" | "person2" | "match" | "result" | "rows")[];
  build: (i: BuildInput) => SerializedObject[];
};

export const GRAPHIC_CATEGORIES = ["Match day", "Results", "Players", "Trophies & awards", "Club news", "Events"] as const;

const SAMPLES = [
  { src: "/graphics/samples/player-1.webp", w: 787, h: 1100 },
  { src: "/graphics/samples/player-2.webp", w: 847, h: 1100 },
];
const sample = (i: BuildInput, n = 1) => (i.samples ? SAMPLES[(n - 1) % SAMPLES.length] : undefined);

/** A player graphic on any backdrop: big word, the player, label + name + details. */
function hero(word: string, label: (i: BuildInput) => string, sub: (i: BuildInput) => string, o: { word?: (i: BuildInput) => Partial<Parameters<typeof bigWord>[2]>; name?: (i: BuildInput) => string } = {}) {
  return (i: BuildInput): SerializedObject[] => {
    const { L, c, p } = i;
    const light = i.p.a2;
    return [
      bigWord(L, c.headline ? upper(c.headline) : word, { fill: linear(L.word.w, L.word.h, 180, [[0, "#101010"], [0.6, "#000000"], [1, shade(p.a, -0.5)]]), stroke: shade(light, 0.2), glow: rgba(light, 0.55), ...o.word?.(i) }),
      ...photoSlot(L.photo, 1, sample(i)),
      ...finish(L),
      ...brand(L, c.club, c.place, p.a),
      ...nameBlock(L, label(i), o.name ? o.name(i) : c.person.name, sub(i), { label: shade(light, 0.25), name: p.a === light ? "#ffffff" : onDark(p.a), sub: "rgba(255,255,255,0.8)", glow: rgba(onDark(p.a), 0.5) }),
    ];
  };
}

function matchLine(i: BuildInput) { return `${i.c.club} v ${i.c.opponent}`; }

export const GRAPHIC_TEMPLATES: GraphicTemplate[] = [
  {
    id: "new-signing", name: "New signing", category: "Players", style: "blaze", tags: ["signing", "transfer", "welcome", "announcement"], needs: ["person"],
    build: hero("WELCOME", () => "New signing", (i) => personLine(i.c.person)),
  },
  {
    id: "champions", name: "Champions", category: "Trophies & awards", style: "blaze", tags: ["trophy", "title", "champions", "cup"], needs: ["person"],
    build: hero("CHAMPIONS", (i) => `${i.c.competition} champions`, (i) => i.c.club, { name: (i) => i.c.person.name }),
  },
  {
    id: "winner", name: "Winner", category: "Trophies & awards", style: "blaze", tags: ["award", "winner", "player of the year"], needs: ["person"],
    build: hero("WINNER", () => "Award winner", (i) => personLine(i.c.person)),
  },
  {
    id: "player-of-the-match", name: "Player of the match", category: "Players", style: "neon", tags: ["mvp", "motm", "award", "result"], needs: ["person", "match"],
    build: hero("MVP", () => "Player of the match", (i) => `${i.c.club} v ${i.c.opponent}`),
  },
  {
    id: "goal", name: "Goal!", category: "Results", style: "slash", tags: ["goal", "scorer", "live"], needs: ["person", "match"],
    build: hero("GOAL", () => "Goal", (i) => `${i.c.club} ${i.c.score.us}–${i.c.score.them} ${i.c.opponent}`),
  },
  {
    id: "birthday", name: "Happy birthday", category: "Club news", style: "blaze", tags: ["birthday", "celebration"], needs: ["person"],
    build: hero("HAPPY\nBIRTHDAY", () => "Happy birthday", (i) => personLine(i.c.person), { word: () => ({ maxFs: undefined }) }),
  },
  {
    id: "match-day", name: "Match day", category: "Match day", style: "stadium", tags: ["matchday", "fixture", "preview", "kick-off"], needs: ["match", "person"],
    build: (i) => {
      const { L, c, p } = i;
      return [
        bigWord(L, c.headline ? upper(c.headline) : "MATCHDAY", { fill: linear(L.word.w, L.word.h, 180, [[0, "#ffffff"], [1, shade(p.a2, 0.2)]]), glow: rgba(p.a, 0.6) }),
        ...photoSlot(L.photo, 1, sample(i)),
        ...finish(L),
        ...brand(L, c.club, c.place, p.a),
        ...nameBlock(L, c.competition, matchLine(i), [when(c), c.venue].filter(Boolean).join("  ·  "), { label: shade(p.a2, 0.2), name: "#ffffff", sub: "rgba(255,255,255,0.85)" }),
      ];
    },
  },
  {
    id: "full-time", name: "Full time", category: "Results", style: "slash", tags: ["result", "score", "full time"], needs: ["result"],
    build: (i) => {
      const { L, c, p } = i;
      const [home, away] = c.score.home ? [c.club, c.opponent] : [c.opponent, c.club];
      const [hs, as] = c.score.home ? [c.score.us, c.score.them] : [c.score.them, c.score.us];
      const align = L.wide ? "left" : "center";
      const b: Box = L.wide ? L.copy : { x: L.pad, y: L.H * 0.6, w: L.W - L.pad * 2, h: L.H * 0.36 };
      const sfs = Math.round(Math.min(b.h * 0.6, fit(`${hs}–${as}`, "Anton", b.w * 0.6, 1000)));
      const tfs = fit(upper(`${home} v ${away}`), "Oswald", b.w, sfs * 0.24, 60);
      return [
        bigWord(L, c.headline ? upper(c.headline) : "FULL TIME", { fill: "#ffffff", glow: rgba(p.a2, 0.5) }),
        ...photoSlot(L.photo, 1, sample(i)),
        ...finish(L),
        ...brand(L, c.club, c.place, p.a),
        text(b.x, b.y - sfs * 0.2, b.w, `${hs}–${as}`, { fontSize: sfs, fontFamily: "Anton", fill: p.a2, align, name: "Score", shadow: { color: rgba(p.a2, 0.6), blur: sfs * 0.15 } }),
        text(b.x, b.y + sfs * 0.98, b.w, upper(`${home} v ${away}`), { fontSize: tfs, fontFamily: "Oswald", fontWeight: "bold", fill: "#ffffff", align, charSpacing: 60, name: "Teams" }),
        text(b.x, b.y + sfs * 0.98 + tfs * 1.35, b.w, [c.competition, c.venue].filter(Boolean).join("  ·  "), { fontSize: Math.round(tfs * 0.7), fontFamily: "Inter", fontWeight: "bold", fill: "rgba(255,255,255,0.75)", align, name: "Details" }),
      ];
    },
  },
  {
    id: "face-off", name: "Face-off", category: "Match day", style: "neon", tags: ["versus", "vs", "derby", "fight", "rivals"], needs: ["person", "person2", "match"],
    build: (i) => {
      const { L, c, p } = i, { W, H } = L;
      const left: Box = L.wide ? { x: W * 0.02, y: H * 0.1, w: W * 0.42, h: H * 0.9 } : { x: -W * 0.06, y: H * 0.16, w: W * 0.62, h: H * 0.62 };
      const right: Box = L.wide ? { x: W * 0.56, y: H * 0.1, w: W * 0.42, h: H * 0.9 } : { x: W * 0.44, y: H * 0.16, w: W * 0.62, h: H * 0.62 };
      const vfs = Math.round(L.u * 0.26);
      const nw = W / 2 - L.pad * 1.5;
      const nfs = fit(upper(c.person.name), "Anton", nw * 0.92, L.u * 0.075);
      const nfs2 = fit(upper(c.person2.name), "Anton", nw * 0.92, L.u * 0.075);
      const ny = L.wide ? H * 0.8 : H * 0.79;
      return [
        ...photoSlot(left, 1, sample(i, 1)),
        ...photoSlot(right, 2, sample(i, 2)),
        ...finish(L),
        text(0, L.wide ? H * 0.32 : H * 0.36, W, "VS", { fontSize: vfs, fontFamily: "Anton", fill: p.a2, align: "center", name: "VS", shadow: { color: rgba(p.a2, 0.8), blur: vfs * 0.2 } }),
        text(L.pad, ny, W / 2 - L.pad * 1.5, upper(c.person.name), { fontSize: nfs, fontFamily: "Anton", fill: "#ffffff", align: "left", name: "Name" }),
        text(W / 2 + L.pad * 0.5, ny, W / 2 - L.pad * 1.5, upper(c.person2.name), { fontSize: nfs2, fontFamily: "Anton", fill: "#ffffff", align: "right", name: "Name 2" }),
        text(L.pad, ny + nfs * 1.1, W / 2 - L.pad * 1.5, c.person.detail ?? "", { fontSize: Math.round(L.u * 0.026), fontFamily: "Inter", fontWeight: "bold", fill: shade(p.a, 0.4), name: "Details" }),
        text(W / 2 + L.pad * 0.5, ny + nfs2 * 1.1, W / 2 - L.pad * 1.5, c.person2.detail ?? "", { fontSize: Math.round(L.u * 0.026), fontFamily: "Inter", fontWeight: "bold", fill: shade(p.a, 0.4), align: "right", name: "Details 2" }),
        ...brand(L, c.club, c.place, p.a),
        text(0, H - L.pad - L.u * 0.04, W, upper([when(c), c.venue].filter(Boolean).join("  ·  ")), { fontSize: Math.round(L.u * 0.03), fontFamily: "Oswald", fontWeight: "bold", fill: "#ffffff", align: "center", charSpacing: 140, name: "When" }),
      ];
    },
  },
  {
    id: "special-event", name: "Live special", category: "Events", style: "neon", tags: ["event", "show", "interview", "live", "broadcast", "announcement"], needs: ["person", "person2"],
    build: (i) => {
      const { L, c, p } = i, { W, H } = L;
      const back: Box = L.wide ? { x: W * 0.04, y: H * 0.1, w: W * 0.32, h: H * 0.6 } : { x: W * 0.0, y: H * 0.06, w: W * 0.5, h: H * 0.42 };
      const main: Box = L.wide ? { x: W * 0.52, y: H * 0.04, w: W * 0.46, h: H * 0.96 } : { x: W * 0.24, y: H * 0.05, w: W * 0.7, h: H * 0.68 };
      const b: Box = L.wide ? { x: L.pad, y: H * 0.36, w: W * 0.52, h: H * 0.6 } : { x: L.pad, y: H * 0.52, w: W - L.pad * 2, h: H * 0.42 };
      const align = L.wide ? "left" : "center";
      const head = c.headline ? upper(c.headline) : `${upper(c.person.name)}\nSITS DOWN WITH\n${upper(c.person2.name)}`;
      const hfs = fit(head, "Anton", b.w, b.h * 0.2);
      const k = Math.round(hfs * 0.45);
      const dfs = fit(upper(when(c)), "Anton", b.w, hfs * 0.7);
      return [
        ...photoSlot(back, 2, sample(i, 2)),
        ...photoSlot(main, 1, sample(i, 1)),
        ...finish(L, 0.95),
        text(b.x, b.y, b.w, "LIVE SPECIAL", { fontSize: k, fontFamily: "Anton", fill: shade(p.a2, 0.3), align, name: "Kicker", shadow: { color: rgba(p.a2, 0.5), blur: k * 0.2 } }),
        text(b.x, b.y + k * 1.2, b.w, upper(when(c)), { fontSize: dfs, fontFamily: "Anton", fill: "#ffffff", align, name: "When" }),
        text(b.x, b.y + k * 1.2 + dfs * 1.2, b.w, head, { fontSize: hfs, fontFamily: "Anton", fill: "#ffffff", align, lineHeight: 0.98, name: "Headline", shadow: { color: "rgba(0,0,0,0.6)", blur: hfs * 0.1 } }),
        ...brand(L, c.club, c.place, p.a),
        text(L.pad, H - L.pad - L.u * 0.035, W - L.pad * 2, upper([c.venue, c.place.split("·")[0]?.trim(), c.site].filter(Boolean).join("     ")), { fontSize: Math.round(L.u * 0.03), fontFamily: "Oswald", fontWeight: "bold", fill: "#ffffff", align: "center", charSpacing: 80, name: "Footer" }),
      ];
    },
  },
  {
    id: "starting-xi", name: "Starting XI", category: "Match day", style: "slash", tags: ["lineup", "team news", "starting eleven", "squad"], needs: ["rows", "match", "person"],
    build: (i) => {
      const { L, c, p } = i, { W, H } = L;
      const rows = c.rows.slice(0, 11);
      const list: Box = L.wide ? { x: L.pad, y: H * 0.3, w: W * 0.42, h: H * 0.62 } : { x: L.pad, y: H * 0.24, w: W * 0.5, h: H * 0.62 };
      const step = list.h / Math.max(11, rows.length), fs = Math.round(Math.min(step * 0.72, fit("MMMMMMMMMMMMMM", "Oswald", list.w * 0.85, 200)));
      const photo: Box = L.wide ? { x: W * 0.5, y: H * 0.08, w: W * 0.48, h: H * 0.92 } : { x: W * 0.4, y: H * 0.22, w: W * 0.66, h: H * 0.66 };
      return [
        ...photoSlot(photo, 1, sample(i)),
        ...finish(L, 0.7),
        bigWord(L, c.headline ? upper(c.headline) : "STARTING XI", { fill: "#ffffff", box: { x: L.pad, y: L.wide ? H * 0.06 : H * 0.11, w: L.wide ? W * 0.5 : W - L.pad * 2, h: L.wide ? H * 0.2 : H * 0.1 }, align: "left" }),
        ...rows.flatMap((n, k) => [
          rect(list.x, list.y + k * step + step * 0.12, fs * 0.16, step * 0.76, p.a2, { name: "Row mark" }),
          text(list.x + fs * 0.45, list.y + k * step + (step - fs * 1.13) / 2, list.w, upper(n), { fontSize: fs, fontFamily: "Oswald", fontWeight: "bold", fill: "#ffffff", charSpacing: 40, name: `Player ${k + 1}` }),
        ]),
        ...brand(L, c.club, c.place, p.a),
        text(L.pad, H - L.pad - L.u * 0.04, W - L.pad * 2, upper([`v ${c.opponent}`, when(c)].filter(Boolean).join("  ·  ")), { fontSize: Math.round(L.u * 0.028), fontFamily: "Oswald", fontWeight: "bold", fill: shade(p.a2, 0.2), charSpacing: 100, name: "Match" }),
      ];
    },
  },
  {
    id: "fixtures", name: "Fixtures", category: "Match day", style: "clean", tags: ["fixtures", "schedule", "this week", "results list"], needs: ["rows"],
    build: (i) => {
      const { L, c, p } = i, { W, H } = L;
      const rows = c.rows.length && !c.rows[0].includes("·") ? [
        `${c.date}  ·  ${c.club} v ${c.opponent}  ·  ${c.time}`, "Wed 18 March  ·  Kabwe Warriors v " + c.club + "  ·  19:00", `Sun 22 March  ·  ${c.club} v Nkana  ·  15:00`,
      ] : c.rows;
      const top = L.wide ? H * 0.34 : H * 0.27, avail = H - top - L.pad * 2.5, n = Math.min(rows.length, L.banner ? 2 : 5);
      const rowH = Math.min(avail / n, L.u * 0.19), cardW = L.wide ? W * 0.62 : W - L.pad * 2;
      const lines = rows.slice(0, n).map((r) => { const parts = r.split("·").map((x) => x.trim()); return { date: parts[0] ?? "", game: parts[1] ?? "", time: parts.slice(2).join(" · ") }; });
      const fs = Math.round(Math.min(rowH * 0.34, fit(lines.reduce((m, l) => (l.game.length > m.length ? l.game : m), ""), "Oswald", cardW * 0.7, 200)));
      return [
        bigWord(L, c.headline ? upper(c.headline) : "FIXTURES", { fill: "#0b0d12", box: { x: L.pad, y: L.pad * 1.4 + L.u * 0.12, w: L.wide ? W * 0.6 : W - L.pad * 2, h: L.wide ? H * 0.18 : H * 0.12 }, align: "left" }),
        ...brand(L, c.club, c.place, p.a, false),
        ...lines.flatMap((l, k) => {
          const y = top + k * rowH, ch = rowH * 0.84, inner = cardW - ch * 0.5;
          return [
            rect(L.pad, y, cardW, ch, "#ffffff", { radius: ch * 0.1, name: "Fixture card", shadow: { color: "rgba(0,0,0,0.14)", blur: L.u * 0.02, offsetY: L.u * 0.006 } }),
            rect(L.pad, y, ch * 0.08, ch, p.a, { name: "Card mark" }),
            text(L.pad + ch * 0.3, y + ch * 0.14, inner * 0.7, upper(l.date), { fontSize: Math.round(fs * 0.5), fontFamily: "Inter", fontWeight: "bold", fill: shade(p.a, -0.2), charSpacing: 120, name: "Fixture date" }),
            text(L.pad + ch * 0.3, y + ch * 0.14 + fs * 0.75, inner * 0.75, upper(l.game), { fontSize: fs, fontFamily: "Oswald", fontWeight: "bold", fill: "#0b0d12", name: "Fixture" }),
            text(L.pad + cardW - ch * 0.25 - inner * 0.25, y + (ch - fs * 1.13) / 2, inner * 0.25, l.time, { fontSize: fs, fontFamily: "Anton", fill: shade(p.a, -0.2), align: "right", name: "Kick-off" }),
          ];
        }),
        text(L.pad, H - L.pad - L.u * 0.03, W - L.pad * 2, upper(c.site), { fontSize: Math.round(L.u * 0.024), fontFamily: "Inter", fontWeight: "bold", fill: inkOn(p.a), align: "right", charSpacing: 120, name: "Site" }),
      ];
    },
  },
  {
    id: "tickets-on-sale", name: "Tickets on sale", category: "Match day", style: "stadium", tags: ["tickets", "sale", "buy", "promo"], needs: ["match", "person"],
    build: (i) => {
      const { L, c, p } = i;
      const b = L.copy;
      const bfs = Math.round(Math.min(b.h * 0.16, L.u * 0.04));
      const bw = Math.min(L.wide ? b.w : L.W - L.pad * 2, (upper(c.site).length + 14) * bfs * 0.62);
      const bx = L.wide ? b.x : (L.W - bw) / 2, by = b.y + b.h - bfs * 2.3;
      return [
        bigWord(L, c.headline ? upper(c.headline) : "TICKETS", { fill: linear(L.word.w, L.word.h, 180, [[0, shade(p.a2, 0.3)], [1, p.a2]]), glow: rgba(p.a2, 0.5) }),
        ...photoSlot(L.photo, 1, sample(i)),
        ...finish(L),
        ...brand(L, c.club, c.place, p.a),
        ...nameBlock({ ...L, copy: { ...b, h: b.h * 0.75 } }, "On sale now", matchLine(i), [when(c), c.venue].filter(Boolean).join("  ·  "), { label: shade(p.a2, 0.2), name: "#ffffff", sub: "rgba(255,255,255,0.85)" }),
        rect(bx, by, bw, bfs * 1.9, p.a2, { radius: bfs * 0.3, name: "Button" }),
        text(bx, by + bfs * 0.42, bw, "GET YOURS AT " + upper(c.site), { fontSize: bfs, fontFamily: "Oswald", fontWeight: "bold", fill: inkOn(p.a2), align: "center", charSpacing: 60, name: "Button text" }),
      ];
    },
  },
  {
    id: "countdown", name: "Countdown", category: "Match day", style: "neon", tags: ["countdown", "days to go", "hype"], needs: ["match", "person"],
    build: (i) => {
      const { L, c, p } = i;
      const head = c.headline ? upper(c.headline) : "3";
      return [
        bigWord(L, head, { fill: p.a2, glow: rgba(p.a2, 0.7), align: "left", box: L.wide ? { x: L.pad, y: L.H * 0.12, w: L.W * 0.4, h: L.H * 0.42 } : { x: L.pad, y: L.H * 0.16, w: L.W * 0.5, h: L.H * 0.5 } }),
        ...photoSlot(L.wide ? L.photo : { x: L.W * 0.36, y: L.H * 0.16, w: L.W * 0.66, h: L.H * 0.64 }, 1, sample(i)),
        ...finish(L),
        ...brand(L, c.club, c.place, p.a),
        ...nameBlock(L, matchLine(i), "Days to go", [when(c), c.venue].filter(Boolean).join("  ·  "), { label: shade(p.a, 0.45), name: "#ffffff", sub: "rgba(255,255,255,0.85)" }),
      ];
    },
  },
  {
    id: "partner-thanks", name: "Thank you, partner", category: "Club news", style: "clean", tags: ["sponsor", "partner", "thank you", "commercial"], needs: [],
    build: (i) => {
      const { L, c, p } = i, { W, H } = L;
      const box: Box = L.wide ? { x: W * 0.6, y: H * 0.24, w: W * 0.32, h: H * 0.5 } : { x: W * 0.2, y: H * 0.5, w: W * 0.6, h: H * 0.3 };
      return [
        ...brand(L, c.club, c.place, p.a, false),
        bigWord(L, c.headline ? upper(c.headline) : "THANK\nYOU", { fill: "#0b0d12", box: L.wide ? { x: L.pad, y: H * 0.2, w: W * 0.48, h: H * 0.46 } : { x: L.pad, y: L.pad * 1.4 + L.u * 0.12, w: W - L.pad * 2, h: H * 0.28 }, align: "left" }),
        text(L.pad, L.wide ? H * 0.7 : L.pad * 1.6 + L.u * 0.12 + H * 0.28, L.wide ? W * 0.48 : W - L.pad * 2, "To our partners, for backing the club this season.", { fontSize: Math.round(L.u * 0.038), fontFamily: "Inter", fontWeight: "bold", fill: "#0b0d12", name: "Message" }),
        rect(box.x, box.y, box.w, box.h, "#ffffff", { radius: L.u * 0.03, name: "Partner logo panel", shadow: { color: "rgba(0,0,0,0.18)", blur: L.u * 0.04, offsetY: L.u * 0.01 } }),
        text(box.x, box.y + box.h / 2 - L.u * 0.025, box.w, "Partner logo", { fontSize: Math.round(L.u * 0.035), fontFamily: "Inter", fontWeight: "bold", fill: "rgba(11,13,18,0.35)", align: "center", name: "Partner logo hint" }),
        text(L.pad, H - L.pad - L.u * 0.03, W - L.pad * 2, upper(c.site), { fontSize: Math.round(L.u * 0.024), fontFamily: "Inter", fontWeight: "bold", fill: inkOn(p.a), align: "right", charSpacing: 120, name: "Site" }),
      ];
    },
  },
  {
    id: "quote", name: "Quote", category: "Club news", style: "slash", tags: ["quote", "interview", "press", "words"], needs: ["person"],
    build: (i) => {
      const { L, c, p } = i, { W, H } = L;
      const quote = c.headline ?? "We go again on Saturday. Every point matters now.";
      const b: Box = L.wide ? { x: L.pad, y: H * 0.28, w: W * 0.5, h: H * 0.5 } : { x: L.pad, y: H * 0.56, w: W - L.pad * 2, h: H * 0.26 };
      const qfs = Math.round(Math.min(b.h / 4, fit("M".repeat(Math.min(26, Math.ceil(quote.length / 3))), "Oswald", b.w, 400)));
      const photo: Box = L.wide ? { x: W * 0.52, y: H * 0.06, w: W * 0.46, h: H * 0.94 } : { x: W * 0.1, y: H * 0.08, w: W * 0.8, h: H * 0.6 };
      return [
        ...photoSlot(photo, 1, sample(i)),
        ...finish(L),
        ...brand(L, c.club, c.place, p.a),
        text(b.x - qfs * 0.1, b.y - qfs * 1.9, qfs * 3, "“", { fontSize: qfs * 3, fontFamily: "Playfair Display", fontWeight: "bold", fill: p.a2, name: "Quote mark" }),
        text(b.x, b.y, b.w, upper(quote), { fontSize: qfs, fontFamily: "Oswald", fontWeight: "bold", fill: "#ffffff", lineHeight: 1.05, name: "Quote" }),
        text(b.x, b.y + b.h + qfs * 0.2, b.w, upper(`— ${c.person.name}`), { fontSize: Math.round(qfs * 0.55), fontFamily: "Oswald", fontWeight: "bold", fill: p.a2, charSpacing: 100, name: "Who" }),
      ];
    },
  },
];

export const DEFAULT_GRAPHIC_TEMPLATE = "new-signing";
export const graphicTemplateById = (id: string) => GRAPHIC_TEMPLATES.find((t) => t.id === id);

/** A ready-to-edit document: the template drawn at the format's size, with the club's data and colours. */
export function graphicDoc(templateId: string, format: FormatId | string, ctx: GraphicContext, o: { samples?: boolean } = {}): DesignDoc {
  const t = graphicTemplateById(templateId) ?? graphicTemplateById(DEFAULT_GRAPHIC_TEMPLATE)!;
  const f = formatById(format) ?? formatById("post")!;
  const accent = valid(ctx.accent) ?? "#c9f53b";
  const a2 = valid(ctx.accent2) ?? (luminance(accent) > 0.5 ? shade(accent, -0.25) : "#f5c542");
  const L = layout(f.width, f.height);
  const c = withSample(ctx);
  const p = { a: accent, a2 };
  const seed = `${t.id}:${f.id}`;
  const back = backdrop(t.style, L, p, seed, c.club);
  const objects = [...back.objects, ...t.build({ L, c, p, seed, samples: !!o.samples })].filter((x) => x && typeof x === "object" && "type" in x);
  return { version: 1, width: f.width, height: f.height, pages: [{ id: "p1", name: t.name, background: back.background, objects }] } as unknown as DesignDoc;
}
