/**
 * Event-ready ticket templates for the ticket studio. Every template is built from Lumio's object builders, so each
 * line of text, shape and image is an ordinary editable layer once applied. Data shows through {{field}}
 * placeholders (see FIELDS), the QR layer becomes the ticket's own code, and the crest placeholder becomes the
 * club's logo when the club has one.
 *
 * Templates take the club's accent colour and name, so a club starts from artwork already in its colours.
 */
import { circle, line, path, polygon, rect, star, text } from "../../vendor/lumio/design/builders.ts";
import type { PageBackground, SerializedObject } from "../../vendor/lumio/design/types.ts";
import { CREST_INITIALS_NAME, CREST_NAME, initials, QR_NAME, QR_SAMPLE, QR_SAMPLE_PX } from "./index.ts";

export type TemplateContext = { accent: string; club: string };
export type TicketTemplate = {
  id: string; name: string; category: string; width: number; height: number; tags: string[];
  build: (ctx: TemplateContext) => { background: PageBackground; objects: SerializedObject[] };
};

export const TEMPLATE_CATEGORIES = ["Match day", "Finals & big games", "VIP & hospitality", "Tournaments", "Events & galas", "Passes & season", "Mobile"] as const;

/* ------------------------------------------------------------------ colour */

function rgb(hex: string): [number, number, number] {
  const h = /^#?([0-9a-f]{6})$/i.exec(hex.trim())?.[1] ?? "c9f53b";
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Dark or light ink, whichever reads better on `hex`. */
export function inkOn(hex: string) { return luminance(hex) > 0.36 ? "#0b0d12" : "#ffffff"; }
/** `hex` mixed toward black (amount < 0) or white (amount > 0). */
export function shade(hex: string, amount: number) {
  const t = amount < 0 ? 0 : 255, p = Math.abs(amount);
  return "#" + rgb(hex).map((v) => Math.round(v + (t - v) * p).toString(16).padStart(2, "0")).join("");
}
const safeAccent = (hex: string) => (/^#[0-9a-f]{6}$/i.test(hex) ? hex : "#c9f53b");
const grad = (angle: number, ...colors: string[]): PageBackground => ({ type: "linear", angle, stops: colors.map((color, i) => ({ offset: i / (colors.length - 1), color })) });

/* ------------------------------------------------------------------ ticket parts */

/** The QR code, on its own white plate so it scans on any background. */
function qr(x: number, y: number, size: number, plate = "#ffffff", radius = 18): SerializedObject[] {
  const pad = Math.round(size * 0.06);
  const s = size / QR_SAMPLE_PX;
  return [
    rect(x - pad, y - pad, size + pad * 2, size + pad * 2, plate, { radius, name: "QR plate" }),
    { type: "Image", src: QR_SAMPLE, left: x + size / 2, top: y + size / 2, width: QR_SAMPLE_PX, height: QR_SAMPLE_PX, scaleX: s, scaleY: s, cropX: 0, cropY: 0, angle: 0, opacity: 1, name: QR_NAME },
  ];
}

/** Crest placeholder: the club's initials on a disc, swapped for the club logo when there is one. */
function crest(cx: number, cy: number, r: number, fill: string, ink: string, club: string, ring?: string): SerializedObject[] {
  const fs = Math.round(r * 0.78);
  return [
    circle(cx, cy, r, fill, { name: CREST_NAME, ...(ring ? { stroke: ring, strokeWidth: Math.max(3, r * 0.07) } : {}) }),
    text(cx - r, cy - fs * 0.6, r * 2, initials(club), { fontSize: fs, fontFamily: "Oswald", fontWeight: "bold", fill: ink, align: "center", name: CREST_INITIALS_NAME }),
  ];
}

/** Tear line between ticket and stub, with punched notches top and bottom. */
function perforation(x: number, h: number, color: string, notch: string, dot = 6): SerializedObject[] {
  return [
    line(x, 34, x, h - 34, color, dot, { dash: [dot * 0.1, dot * 2.6], name: "Perforation" }),
    circle(x, 0, 26, notch, { name: "Notch" }),
    circle(x, h, 26, notch, { name: "Notch" }),
  ];
}

/** A polygon from points given in page coordinates (builders.polygon centres the points' bounding box on cx, cy). */
function poly(points: { x: number; y: number }[], fill: string, o: Parameters<typeof polygon>[4] = {}): SerializedObject {
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return polygon(cx, cy, points.map((p) => ({ x: p.x - cx, y: p.y - cy })), fill, o);
}

/** A small caps label above a value, the way tickets show date, gate and seat. */
function infoCell(x: number, y: number, w: number, label: string, value: string, o: { label: string; value: string; size?: number; font?: string; align?: "left" | "center" | "right" }): SerializedObject[] {
  const size = o.size ?? 46;
  return [
    text(x, y, w, label, { fontSize: Math.round(size * 0.5), fontFamily: "Inter", fontWeight: "bold", fill: o.label, charSpacing: 220, align: o.align, name: `${label} label` }),
    text(x, y + size * 0.78, w, value, { fontSize: size, fontFamily: o.font ?? "Oswald", fontWeight: "bold", fill: o.value, align: o.align, name: `${label}` }),
  ];
}

function stripes(x0: number, w: number, h: number, every: number, width: number, fill: string, opacity: number, slant = 0.55): SerializedObject[] {
  const out: SerializedObject[] = [];
  for (let x = x0 - h * slant; x < x0 + w; x += every) {
    const pts = [{ x, y: h }, { x: x + width, y: h }, { x: x + width + h * slant, y: 0 }, { x: x + h * slant, y: 0 }];
    out.push(polygon(x + width / 2 + (h * slant) / 2, h / 2, pts.map((p) => ({ x: p.x - (x + width / 2 + (h * slant) / 2), y: p.y - h / 2 })), fill, { opacity, name: "Stripe" }));
  }
  return out;
}

function halftone(x0: number, y0: number, cols: number, rows: number, gap: number, maxR: number, fill: string, opacity: number): SerializedObject[] {
  const out: SerializedObject[] = [];
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const t = 1 - c / cols;
    const rad = maxR * t * (0.55 + 0.45 * Math.sin((r / rows) * Math.PI));
    if (rad > 1.2) out.push(circle(x0 + c * gap, y0 + r * gap, rad, fill, { opacity, name: "Halftone dot" }));
  }
  return out;
}

const TROPHY = "M22 4 H78 V18 H96 V30 C96 46 84 54 72 55 C68 64 60 70 56 72 V82 H70 V96 H30 V82 H44 V72 C40 70 32 64 28 55 C16 54 4 46 4 30 V18 H22 Z M22 26 H12 V30 C12 38 18 44 25 46 C23 40 22 33 22 26 Z M78 26 V30 C78 33 77 40 75 46 C82 44 88 38 88 30 V26 Z";

/* ------------------------------------------------------------------ templates */

const W = 2100, H = 750, STUB = 1560;

export const TICKET_TEMPLATES: TicketTemplate[] = [
  {
    id: "matchday-classic", name: "Matchday Classic", category: "Match day", width: W, height: H, tags: ["league", "home", "football", "classic"],
    build: ({ accent: a0, club }) => {
      const accent = safeAccent(a0), ink = inkOn(accent);
      return {
        background: grad(115, "#0d1426", "#131d38"),
        objects: [
          ...stripes(560, 1000, H, 120, 34, "#ffffff", 0.035),
          rect(0, 0, 26, H, accent, { name: "Accent bar" }),
          ...crest(170, 160, 78, accent, ink, club),
          text(280, 112, 1200, "{{club}}", { fontSize: 40, fontFamily: "Inter", fontWeight: "bold", fill: "#ffffff", charSpacing: 260 }),
          text(280, 168, 1200, "HOME FIXTURE · {{event}}", { fontSize: 28, fontFamily: "Inter", fill: "#9aa6c4", charSpacing: 180 }),
          text(90, 280, 1420, "{{fixture}}", { fontSize: 150, fontFamily: "Bebas Neue", fill: "#ffffff", charSpacing: 30, lineHeight: 0.95 }),
          rect(92, 470, 180, 8, accent, { name: "Rule" }),
          ...infoCell(92, 530, 360, "DATE", "{{date}}", { label: accent, value: "#ffffff" }),
          ...infoCell(500, 530, 260, "KICK-OFF", "{{time}}", { label: accent, value: "#ffffff" }),
          ...infoCell(800, 530, 700, "VENUE", "{{venue}}", { label: accent, value: "#ffffff" }),
          ...perforation(STUB, H, "#3a4766", "#f1f0f5"),
          rect(STUB, 0, W - STUB, 118, accent, { name: "Stub header" }),
          text(STUB, 30, W - STUB, "ADMIT ONE", { fontSize: 64, fontFamily: "Bebas Neue", fill: ink, align: "center", charSpacing: 200 }),
          ...qr(STUB + 120, 180, 300),
          text(STUB + 30, 530, W - STUB - 60, "{{seat}}", { fontSize: 36, fontFamily: "Oswald", fontWeight: "bold", fill: "#ffffff", align: "center" }),
          text(STUB + 30, 586, W - STUB - 60, "{{holder}}", { fontSize: 28, fontFamily: "Inter", fill: "#c4cbe0", align: "center" }),
          text(STUB + 30, 640, W - STUB - 60, "{{code}} · {{price}}", { fontSize: 24, fontFamily: "Inter", fill: "#7d89a8", align: "center", charSpacing: 60 }),
          text(92, 690, 1400, "Valid for one entry. Present this QR code at the turnstile.", { fontSize: 22, fontFamily: "Inter", fill: "#66718f" }),
        ],
      };
    },
  },
  {
    id: "derby-day", name: "Derby Day", category: "Match day", width: W, height: H, tags: ["derby", "rivals", "bold", "football"],
    build: ({ accent: a0, club }) => {
      const accent = safeAccent(a0), ink = inkOn(accent), night = "#0b0b0d";
      return {
        background: accent,
        objects: [
          poly([{ x: 1280, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 1000, y: H }], night, { name: "Slab" }),
          poly([{ x: 1200, y: 0 }, { x: 1240, y: 0 }, { x: 960, y: H }, { x: 920, y: H }], night, { opacity: 0.85, name: "Slash" }),
          text(1060, 520, 520, "DERBY", { fontSize: 150, fontFamily: "Anton", fill: "rgba(0,0,0,0)", stroke: accent, strokeWidth: 2, opacity: 0.55, charSpacing: 60, name: "Outline word" }),
          ...crest(140, 130, 62, night, accent, club),
          rect(232, 96, 250, 60, night, { radius: 30, name: "Badge" }),
          text(232, 112, 250, "DERBY DAY", { fontSize: 26, fontFamily: "Inter", fontWeight: "bold", fill: accent, align: "center", charSpacing: 220 }),
          text(84, 225, 1000, "{{club}}", { fontSize: 118, fontFamily: "Anton", fill: ink, lineHeight: 0.95 }),
          text(84, 365, 1000, "v {{opponent}}", { fontSize: 118, fontFamily: "Anton", fill: ink, opacity: 0.9 }),
          ...infoCell(84, 530, 360, "DATE", "{{date}}", { label: ink, value: ink }),
          ...infoCell(470, 530, 230, "KICK-OFF", "{{time}}", { label: ink, value: ink }),
          text(84, 660, 900, "{{venue}} · {{event}}", { fontSize: 28, fontFamily: "Inter", fontWeight: "bold", fill: ink, charSpacing: 60 }),
          ...perforation(STUB, H, "#3a3a3a", "#f1f0f5"),
          text(STUB + 20, 46, W - STUB - 40, "MATCH TICKET", { fontSize: 40, fontFamily: "Anton", fill: accent, align: "center", charSpacing: 220 }),
          ...qr(STUB + 120, 140, 300, "#ffffff", 8),
          text(STUB + 20, 490, W - STUB - 40, "{{seat}}", { fontSize: 36, fontFamily: "Oswald", fontWeight: "bold", fill: "#ffffff", align: "center" }),
          text(STUB + 20, 546, W - STUB - 40, "{{holder}}", { fontSize: 28, fontFamily: "Inter", fill: "#d4d4d4", align: "center" }),
          text(STUB + 20, 598, W - STUB - 40, "{{code}}", { fontSize: 22, fontFamily: "Inter", fill: "#9a9a9a", align: "center", charSpacing: 80 }),
          text(STUB + 20, 650, W - STUB - 40, "{{price}}", { fontSize: 38, fontFamily: "Oswald", fontWeight: "bold", fill: accent, align: "center" }),
        ],
      };
    },
  },
  {
    id: "cup-final", name: "Cup Final Gold", category: "Finals & big games", width: W, height: H, tags: ["final", "cup", "gold", "trophy", "premium"],
    build: ({ club }) => {
      const gold = "#d9b45a", soft = "#f1dca0";
      return {
        background: grad(120, "#070707", "#17130a", "#070707"),
        objects: [
          rect(28, 28, W - 56, H - 56, "rgba(0,0,0,0)", { stroke: gold, strokeWidth: 3, radius: 18, name: "Gold frame" }),
          rect(44, 44, W - 88, H - 88, "rgba(0,0,0,0)", { stroke: gold, strokeWidth: 1, radius: 12, opacity: 0.5, name: "Inner frame" }),
          path(1290, 375, 430, 430, TROPHY, gold, { opacity: 0.09, name: "Trophy watermark" }),
          ...[0, 1, 2, 3, 4].map((i) => star(640 + i * 58, 120, 18, gold, { name: "Star" })),
          text(100, 160, 1360, "THE FINAL", { fontSize: 60, fontFamily: "Montserrat", fontWeight: "bold", fill: gold, align: "center", charSpacing: 600 }),
          text(100, 245, 1360, "{{event}}", { fontSize: 120, fontFamily: "Playfair Display", fontWeight: "bold", fontStyle: "italic", fill: soft, align: "center" }),
          text(100, 400, 1360, "{{fixture}}", { fontSize: 54, fontFamily: "Montserrat", fontWeight: "bold", fill: "#ffffff", align: "center", charSpacing: 100 }),
          line(420, 500, 1140, 500, gold, 2, { name: "Rule" }),
          text(100, 530, 1360, "{{date}}  ·  KICK-OFF {{time}}", { fontSize: 40, fontFamily: "Montserrat", fill: "#ffffff", align: "center", charSpacing: 120 }),
          text(100, 595, 1360, "{{venue}}", { fontSize: 34, fontFamily: "Montserrat", fill: soft, align: "center", charSpacing: 120 }),
          ...crest(170, 160, 62, "#111111", gold, club, gold),
          ...perforation(STUB, H, gold, "#f1f0f5", 5),
          text(STUB + 20, 84, W - STUB - 40, "ADMIT ONE", { fontSize: 36, fontFamily: "Montserrat", fontWeight: "bold", fill: gold, align: "center", charSpacing: 500 }),
          ...qr(STUB + 120, 160, 300, "#ffffff", 10),
          text(STUB + 30, 510, W - STUB - 60, "{{seat}}", { fontSize: 34, fontFamily: "Montserrat", fontWeight: "bold", fill: "#ffffff", align: "center" }),
          text(STUB + 30, 562, W - STUB - 60, "{{holder}}", { fontSize: 28, fontFamily: "Playfair Display", fontStyle: "italic", fill: soft, align: "center" }),
          text(STUB + 30, 612, W - STUB - 60, "{{code}}", { fontSize: 22, fontFamily: "Inter", fill: "#a8957a", align: "center", charSpacing: 80 }),
        ],
      };
    },
  },
  {
    id: "floodlights", name: "Under the Floodlights", category: "Match day", width: W, height: H, tags: ["night", "evening", "lights", "football"],
    build: ({ accent: a0, club }) => {
      const accent = safeAccent(a0);
      return {
        background: grad(180, "#0b1a3a", "#050a17"),
        objects: [
          poly([{ x: 270, y: 0 }, { x: 390, y: 0 }, { x: 750, y: H }, { x: 70, y: H }], "#ffffff", { opacity: 0.06, name: "Light beam" }),
          poly([{ x: 1170, y: 0 }, { x: 1290, y: 0 }, { x: 1490, y: H }, { x: 810, y: H }], "#ffffff", { opacity: 0.06, name: "Light beam" }),
          ...[0, 1, 2, 3].map((i) => circle(300 + i * 20, 22, 9, "#fff7d6", { name: "Floodlight" })),
          ...[0, 1, 2, 3].map((i) => circle(1200 + i * 20, 22, 9, "#fff7d6", { name: "Floodlight" })),
          rect(0, 600, STUB, 150, "#06301c", { name: "Pitch" }),
          ...[0, 1, 2, 3, 4, 5, 6].map((i) => rect(i * 230, 600, 115, 150, "#0a3d24", { name: "Pitch stripe" })),
          line(0, 600, STUB, 600, "#ffffff", 3, { opacity: 0.6, name: "Touchline" }),
          ...crest(150, 150, 66, accent, inkOn(accent), club),
          text(250, 108, 1200, "NIGHT MATCH · {{club}}", { fontSize: 34, fontFamily: "Saira Condensed", fontWeight: "bold", fill: accent, charSpacing: 300 }),
          text(250, 156, 1200, "{{event}}", { fontSize: 32, fontFamily: "Inter", fill: "#b4c0dc" }),
          text(86, 250, 1440, "{{fixture}}", { fontSize: 132, fontFamily: "Saira Condensed", fontWeight: "bold", fill: "#ffffff", lineHeight: 0.92 }),
          text(90, 420, 1400, "{{date}}   |   {{time}}   |   {{venue}}", { fontSize: 40, fontFamily: "Saira Condensed", fontWeight: "bold", fill: "#ffffff", charSpacing: 60 }),
          text(90, 650, 1400, "GATES OPEN 90 MINUTES BEFORE KICK-OFF", { fontSize: 28, fontFamily: "Saira Condensed", fontWeight: "bold", fill: "#e8f5ec", charSpacing: 240 }),
          ...perforation(STUB, H, "#2c3d66", "#f1f0f5"),
          ...qr(STUB + 120, 120, 300),
          text(STUB + 30, 470, W - STUB - 60, "{{seat}}", { fontSize: 40, fontFamily: "Saira Condensed", fontWeight: "bold", fill: "#ffffff", align: "center" }),
          text(STUB + 30, 530, W - STUB - 60, "{{holder}}", { fontSize: 28, fontFamily: "Inter", fill: "#b4c0dc", align: "center" }),
          text(STUB + 30, 584, W - STUB - 60, "{{code}}", { fontSize: 24, fontFamily: "Inter", fill: "#7887ad", align: "center", charSpacing: 80 }),
          text(STUB + 30, 640, W - STUB - 60, "{{price}}", { fontSize: 40, fontFamily: "Saira Condensed", fontWeight: "bold", fill: accent, align: "center" }),
        ],
      };
    },
  },
  {
    id: "clean-white", name: "Clean White", category: "Match day", width: W, height: H, tags: ["minimal", "white", "light", "simple"],
    build: ({ accent: a0, club }) => {
      const accent = safeAccent(a0), dark = luminance(accent) > 0.5 ? shade(accent, -0.55) : accent;
      return {
        background: "#fbfbf8",
        objects: [
          rect(0, 0, W, 14, dark, { name: "Top rule" }),
          ...crest(140, 150, 58, dark, inkOn(dark), club),
          text(230, 112, 1000, "{{club}}", { fontSize: 34, fontFamily: "Inter", fontWeight: "bold", fill: "#101114", charSpacing: 80 }),
          text(230, 160, 1000, "{{event}}", { fontSize: 30, fontFamily: "Inter", fill: "#6b6f78" }),
          text(84, 270, 1420, "{{fixture}}", { fontSize: 112, fontFamily: "Montserrat", fontWeight: "bold", fill: "#101114", charSpacing: -10 }),
          line(86, 430, 1480, 430, "#e3e3de", 2, { name: "Rule" }),
          ...infoCell(86, 470, 380, "DATE", "{{date}}", { label: "#8a8e97", value: "#101114", font: "Inter", size: 42 }),
          ...infoCell(500, 470, 260, "TIME", "{{time}}", { label: "#8a8e97", value: "#101114", font: "Inter", size: 42 }),
          ...infoCell(800, 470, 700, "VENUE", "{{venue}}", { label: "#8a8e97", value: "#101114", font: "Inter", size: 42 }),
          ...infoCell(86, 600, 600, "HOLDER", "{{holder}}", { label: "#8a8e97", value: "#101114", font: "Inter", size: 36 }),
          ...infoCell(800, 600, 400, "PRICE", "{{price}}", { label: "#8a8e97", value: dark, font: "Inter", size: 36 }),
          ...perforation(STUB, H, "#cfcfc8", "#e8e6ef", 5),
          ...qr(STUB + 120, 110, 300, "#ffffff", 0),
          text(STUB + 30, 470, W - STUB - 60, "{{seat}}", { fontSize: 36, fontFamily: "Inter", fontWeight: "bold", fill: "#101114", align: "center" }),
          text(STUB + 30, 524, W - STUB - 60, "{{code}}", { fontSize: 24, fontFamily: "Inter", fill: "#6b6f78", align: "center", charSpacing: 80 }),
          rect(STUB + 150, 600, 240, 64, dark, { radius: 32, name: "Badge" }),
          text(STUB + 150, 616, 240, "ADMIT ONE", { fontSize: 26, fontFamily: "Inter", fontWeight: "bold", fill: inkOn(dark), align: "center", charSpacing: 160 }),
        ],
      };
    },
  },
  {
    id: "halftone-pop", name: "Halftone Pop", category: "Match day", width: W, height: H, tags: ["pop", "comic", "bright", "fun"],
    build: ({ accent: a0, club }) => {
      const accent = safeAccent(a0), ink = inkOn(accent);
      return {
        background: accent,
        objects: [
          ...halftone(780, 40, 14, 12, 62, 26, ink, 0.16),
          rect(60, 60, 1440, H - 120, "rgba(0,0,0,0)", { stroke: ink, strokeWidth: 6, name: "Frame" }),
          ...crest(170, 170, 62, ink, accent, club),
          text(260, 128, 1100, "{{club}} PRESENTS", { fontSize: 36, fontFamily: "Archivo Black", fill: ink, charSpacing: 120 }),
          text(110, 250, 1340, "{{fixture}}", { fontSize: 140, fontFamily: "Anton", fill: ink, lineHeight: 0.95, shadow: { color: "rgba(255,255,255,0.6)", blur: 0, offsetX: 6, offsetY: 6 } }),
          rect(110, 470, 980, 82, ink, { name: "Date band" }),
          text(130, 487, 940, "{{date}} · {{time}}", { fontSize: 46, fontFamily: "Archivo Black", fill: accent, charSpacing: 40 }),
          text(112, 586, 1300, "{{venue}}", { fontSize: 40, fontFamily: "Archivo Black", fill: ink }),
          ...perforation(STUB, H, ink, "#f1f0f5"),
          rect(STUB, 0, W - STUB, H, ink, { name: "Stub" }),
          text(STUB + 20, 50, W - STUB - 40, "{{event}}", { fontSize: 36, fontFamily: "Archivo Black", fill: accent, align: "center" }),
          ...qr(STUB + 120, 150, 300, "#ffffff", 0),
          text(STUB + 20, 500, W - STUB - 40, "{{seat}}", { fontSize: 36, fontFamily: "Archivo Black", fill: accent, align: "center" }),
          text(STUB + 20, 556, W - STUB - 40, "{{holder}}", { fontSize: 28, fontFamily: "Inter", fontWeight: "bold", fill: accent, align: "center" }),
          text(STUB + 20, 610, W - STUB - 40, "{{code}} · {{price}}", { fontSize: 24, fontFamily: "Inter", fill: accent, align: "center", opacity: 0.8 }),
        ],
      };
    },
  },
  {
    id: "vip-hospitality", name: "VIP Hospitality", category: "VIP & hospitality", width: W, height: H, tags: ["vip", "hospitality", "lounge", "gold", "premium"],
    build: ({ club }) => {
      const gold = "#c9a45c", cream = "#efe3c6";
      return {
        background: grad(135, "#111111", "#1c1a17", "#0c0c0c"),
        objects: [
          ...stripes(0, W, H, 36, 2, gold, 0.07, 0),
          rect(0, 0, 420, H, "#0a0a0a", { name: "Side panel" }),
          line(420, 0, 420, H, gold, 2, { name: "Side rule" }),
          ...crest(210, 220, 96, "#0a0a0a", gold, club, gold),
          text(40, 360, 340, "HOSPITALITY", { fontSize: 30, fontFamily: "Montserrat", fontWeight: "bold", fill: gold, align: "center", charSpacing: 400 }),
          text(40, 410, 340, "VIP", { fontSize: 140, fontFamily: "Playfair Display", fontWeight: "bold", fill: cream, align: "center" }),
          text(40, 590, 340, "{{club}}", { fontSize: 26, fontFamily: "Montserrat", fill: gold, align: "center", charSpacing: 160 }),
          text(500, 110, 1000, "YOUR INVITATION TO", { fontSize: 28, fontFamily: "Montserrat", fontWeight: "bold", fill: gold, charSpacing: 500 }),
          text(500, 170, 1020, "{{event}}", { fontSize: 92, fontFamily: "Playfair Display", fontStyle: "italic", fill: cream }),
          text(500, 300, 1020, "{{fixture}}", { fontSize: 46, fontFamily: "Montserrat", fontWeight: "bold", fill: "#ffffff", charSpacing: 60 }),
          ...infoCell(500, 420, 420, "DATE", "{{date}}", { label: gold, value: "#ffffff", font: "Montserrat", size: 38 }),
          ...infoCell(960, 420, 300, "ARRIVAL", "{{time}}", { label: gold, value: "#ffffff", font: "Montserrat", size: 38 }),
          ...infoCell(500, 540, 1000, "VENUE", "{{venue}}", { label: gold, value: "#ffffff", font: "Montserrat", size: 38 }),
          text(500, 660, 1000, "Includes lounge access, hosted dining and premium seating.", { fontSize: 24, fontFamily: "Montserrat", fill: "#a8a29a" }),
          ...perforation(STUB, H, gold, "#f1f0f5", 4),
          ...qr(STUB + 120, 100, 300, cream, 12),
          text(STUB + 30, 450, W - STUB - 60, "{{holder}}", { fontSize: 34, fontFamily: "Playfair Display", fontStyle: "italic", fill: cream, align: "center" }),
          text(STUB + 30, 506, W - STUB - 60, "{{seat}}", { fontSize: 30, fontFamily: "Montserrat", fontWeight: "bold", fill: "#ffffff", align: "center" }),
          text(STUB + 30, 558, W - STUB - 60, "{{code}}", { fontSize: 22, fontFamily: "Inter", fill: "#a8957a", align: "center", charSpacing: 80 }),
          text(STUB + 30, 620, W - STUB - 60, "{{price}}", { fontSize: 34, fontFamily: "Montserrat", fontWeight: "bold", fill: gold, align: "center" }),
        ],
      };
    },
  },
  {
    id: "tournament-wide", name: "Tournament Weekend", category: "Tournaments", width: 2400, height: 800, tags: ["tournament", "cup", "weekend", "festival"],
    build: ({ accent: a0, club }) => {
      const accent = safeAccent(a0), S = 1820, WW = 2400, HH = 800;
      return {
        background: grad(100, "#0f3b57", "#163a8a", "#3a1f7a"),
        objects: [
          ...[0, 1, 2, 3, 4, 5].map((i) => path(1180 + i * 110, 400, 220, 800, "M0 0 L60 50 L0 100 L40 100 L100 50 L40 0 Z", "#ffffff", { opacity: 0.05 + i * 0.012, name: "Chevron" })),
          rect(80, 80, 360, 64, accent, { radius: 32, name: "Badge" }),
          text(80, 96, 360, "TOURNAMENT PASS", { fontSize: 28, fontFamily: "Inter", fontWeight: "bold", fill: inkOn(accent), align: "center", charSpacing: 160 }),
          text(80, 200, 1600, "{{event}}", { fontSize: 150, fontFamily: "Teko", fontWeight: "bold", fill: "#ffffff", lineHeight: 0.9 }),
          text(84, 390, 1600, "HOSTED BY {{club}}", { fontSize: 44, fontFamily: "Teko", fontWeight: "bold", fill: accent, charSpacing: 120 }),
          ...infoCell(84, 500, 420, "DATE", "{{date}}", { label: "#9fc3ff", value: "#ffffff", font: "Teko", size: 56 }),
          ...infoCell(540, 500, 300, "FIRST GAME", "{{time}}", { label: "#9fc3ff", value: "#ffffff", font: "Teko", size: 56 }),
          ...infoCell(880, 500, 900, "GROUNDS", "{{venue}}", { label: "#9fc3ff", value: "#ffffff", font: "Teko", size: 56 }),
          text(84, 700, 1600, "Valid for all games on the day · Re-entry allowed with this pass", { fontSize: 26, fontFamily: "Inter", fill: "#c7d3f5" }),
          ...crest(1690, 130, 60, accent, inkOn(accent), club),
          ...perforation(S, HH, "#8fa6e0", "#f1f0f5"),
          ...qr(S + 130, 120, 320),
          text(S + 30, 520, WW - S - 60, "{{holder}}", { fontSize: 34, fontFamily: "Inter", fontWeight: "bold", fill: "#ffffff", align: "center" }),
          text(S + 30, 576, WW - S - 60, "{{seat}}", { fontSize: 30, fontFamily: "Teko", fontWeight: "bold", fill: accent, align: "center", charSpacing: 60 }),
          text(S + 30, 630, WW - S - 60, "{{code}}", { fontSize: 24, fontFamily: "Inter", fill: "#c7d3f5", align: "center", charSpacing: 80 }),
          text(S + 30, 690, WW - S - 60, "{{price}}", { fontSize: 44, fontFamily: "Teko", fontWeight: "bold", fill: "#ffffff", align: "center" }),
        ],
      };
    },
  },
  {
    id: "esports-neon", name: "Neon Arena", category: "Tournaments", width: W, height: H, tags: ["esports", "neon", "gaming", "night", "futsal"],
    build: ({ club }) => {
      const cyan = "#22e4ff", pink = "#ff2bd6";
      return {
        background: grad(90, "#07060f", "#120a26"),
        objects: [
          ...Array.from({ length: 9 }, (_, i) => line(0, 120 + i * 70, STUB, 120 + i * 70, "#6b4dff", 1, { opacity: 0.18, name: "Grid line" })),
          ...Array.from({ length: 12 }, (_, i) => line(130 * i, 0, 130 * i, H, "#6b4dff", 1, { opacity: 0.12, name: "Grid line" })),
          rect(54, 54, 1452, 642, "rgba(0,0,0,0)", { stroke: cyan, strokeWidth: 16, radius: 30, opacity: 0.18, name: "Neon glow" }),
          rect(60, 60, 1440, 630, "rgba(0,0,0,0)", { stroke: cyan, strokeWidth: 4, radius: 26, name: "Neon frame" }),
          text(110, 110, 1300, "{{club}} // ARENA", { fontSize: 34, fontFamily: "Russo One", fill: pink, charSpacing: 200, shadow: { color: pink, blur: 18 } }),
          text(106, 200, 1360, "{{event}}", { fontSize: 128, fontFamily: "Black Ops One", fill: "#ffffff", lineHeight: 0.95, shadow: { color: cyan, blur: 26 } }),
          text(110, 420, 1300, "{{fixture}}", { fontSize: 44, fontFamily: "Russo One", fill: cyan, charSpacing: 60 }),
          ...infoCell(110, 520, 380, "DATE", "{{date}}", { label: pink, value: "#ffffff", font: "Russo One", size: 40 }),
          ...infoCell(520, 520, 280, "START", "{{time}}", { label: pink, value: "#ffffff", font: "Russo One", size: 40 }),
          ...infoCell(840, 520, 640, "VENUE", "{{venue}}", { label: pink, value: "#ffffff", font: "Russo One", size: 40 }),
          ...crest(1400, 140, 44, "#120a26", cyan, club, cyan),
          ...perforation(STUB, H, pink, "#f1f0f5", 5),
          ...qr(STUB + 120, 120, 300, "#ffffff", 14),
          text(STUB + 30, 470, W - STUB - 60, "{{holder}}", { fontSize: 30, fontFamily: "Russo One", fill: "#ffffff", align: "center" }),
          text(STUB + 30, 524, W - STUB - 60, "{{seat}}", { fontSize: 30, fontFamily: "Russo One", fill: cyan, align: "center" }),
          text(STUB + 30, 578, W - STUB - 60, "{{code}}", { fontSize: 22, fontFamily: "Inter", fill: "#b9a8ff", align: "center", charSpacing: 80 }),
          text(STUB + 30, 636, W - STUB - 60, "{{price}}", { fontSize: 38, fontFamily: "Russo One", fill: pink, align: "center" }),
        ],
      };
    },
  },
  {
    id: "gala-night", name: "Gala Night", category: "Events & galas", width: W, height: H, tags: ["gala", "awards", "dinner", "concert", "party"],
    build: ({ club }) => {
      const blush = "#ffd1e8";
      return {
        background: grad(125, "#2a0845", "#6a1b6f", "#b0306f"),
        objects: [
          ...[[180, 120, 90], [420, 640, 140], [1300, 110, 120], [980, 700, 80], [760, 60, 50], [1450, 560, 70]].map(([x, y, r]) => circle(x, y, r, "#ffffff", { opacity: 0.07, name: "Bokeh" })),
          ...[[96, 430, 16], [1460, 300, 12], [1390, 470, 20], [330, 600, 10]].map(([x, y, r]) => star(x, y, r, "#ffe7a3", { opacity: 0.8, name: "Sparkle" })),
          text(100, 120, 1360, "{{club}} INVITES YOU TO", { fontSize: 30, fontFamily: "Montserrat", fontWeight: "bold", fill: blush, align: "center", charSpacing: 500 }),
          text(100, 190, 1360, "{{event}}", { fontSize: 130, fontFamily: "Playfair Display", fontStyle: "italic", fontWeight: "bold", fill: "#ffffff", align: "center", lineHeight: 0.95 }),
          line(560, 400, 1000, 400, blush, 2, { name: "Rule" }),
          text(100, 440, 1360, "{{date}}  ·  DOORS {{time}}", { fontSize: 44, fontFamily: "Montserrat", fill: "#ffffff", align: "center", charSpacing: 120 }),
          text(100, 510, 1360, "{{venue}}", { fontSize: 38, fontFamily: "Montserrat", fill: blush, align: "center", charSpacing: 80 }),
          text(100, 620, 1360, "Dress code: black tie", { fontSize: 30, fontFamily: "Dancing Script", fontWeight: "bold", fill: "#ffe7a3", align: "center" }),
          ...crest(1440, 640, 44, "#ffffff", "#6a1b6f", club),
          ...perforation(STUB, H, blush, "#f1f0f5", 4),
          ...qr(STUB + 120, 110, 300, "#ffffff", 20),
          text(STUB + 30, 460, W - STUB - 60, "{{holder}}", { fontSize: 36, fontFamily: "Playfair Display", fontStyle: "italic", fill: "#ffffff", align: "center" }),
          text(STUB + 30, 516, W - STUB - 60, "{{seat}}", { fontSize: 30, fontFamily: "Montserrat", fontWeight: "bold", fill: blush, align: "center" }),
          text(STUB + 30, 568, W - STUB - 60, "{{code}}", { fontSize: 22, fontFamily: "Inter", fill: "#f3c1dc", align: "center", charSpacing: 80 }),
          text(STUB + 30, 630, W - STUB - 60, "{{price}}", { fontSize: 38, fontFamily: "Montserrat", fontWeight: "bold", fill: "#ffffff", align: "center" }),
        ],
      };
    },
  },
  {
    id: "family-day", name: "Family Fun Day", category: "Events & galas", width: W, height: H, tags: ["family", "kids", "youth", "community", "open day"],
    build: ({ accent: a0, club }) => {
      const accent = safeAccent(a0), sky = "#e9f6ff";
      return {
        background: sky,
        objects: [
          circle(1300, 110, 200, "#ffd84d", { opacity: 0.9, name: "Sun" }),
          path(780, 700, 1700, 260, "M0 100 C20 40 40 40 50 70 C60 30 80 30 100 100 Z", "#7fd36b", { name: "Hill" }),
          path(300, 720, 900, 200, "M0 100 C30 20 70 20 100 100 Z", "#5bbf4c", { name: "Hill" }),
          ...[["#ff6b6b", 180, 80], ["#4dabf7", 330, 140], ["#ffa94d", 520, 70], ["#845ef7", 980, 110], ["#20c997", 1180, 60]].map(([c, x, y]) => star(Number(x), Number(y), 22, String(c), { name: "Confetti" })),
          rect(80, 150, 1100, 380, "#ffffff", { radius: 40, shadow: { color: "rgba(0,0,0,0.12)", blur: 30, offsetY: 10 }, name: "Card" }),
          text(130, 190, 1000, "{{club}} · OPEN TO EVERYONE", { fontSize: 30, fontFamily: "Poppins", fontWeight: "bold", fill: shade(accent, -0.45), charSpacing: 100 }),
          text(126, 240, 1020, "{{event}}", { fontSize: 104, fontFamily: "Poppins", fontWeight: "bold", fill: "#1c2a3a", lineHeight: 1 }),
          rect(130, 420, 460, 70, accent, { radius: 35, name: "Date pill" }),
          text(130, 437, 460, "{{date}} · {{time}}", { fontSize: 32, fontFamily: "Poppins", fontWeight: "bold", fill: inkOn(accent), align: "center" }),
          text(620, 437, 540, "{{venue}}", { fontSize: 32, fontFamily: "Poppins", fill: "#1c2a3a" }),
          text(130, 600, 1300, "Games · food · meet the squad", { fontSize: 40, fontFamily: "Poppins", fontWeight: "bold", fill: "#14431b" }),
          ...crest(1300, 330, 70, accent, inkOn(accent), club, "#ffffff"),
          ...perforation(STUB, H, "#8fb3cc", "#ffffff"),
          rect(STUB, 0, W - STUB, H, "#ffffff", { opacity: 0.85, name: "Stub" }),
          ...qr(STUB + 120, 110, 300, "#ffffff", 24),
          text(STUB + 30, 460, W - STUB - 60, "{{holder}}", { fontSize: 34, fontFamily: "Poppins", fontWeight: "bold", fill: "#1c2a3a", align: "center" }),
          text(STUB + 30, 516, W - STUB - 60, "{{seat}}", { fontSize: 28, fontFamily: "Poppins", fill: "#4a5a6a", align: "center" }),
          text(STUB + 30, 566, W - STUB - 60, "{{code}}", { fontSize: 22, fontFamily: "Inter", fill: "#6b7b8b", align: "center", charSpacing: 80 }),
          text(STUB + 30, 624, W - STUB - 60, "{{price}}", { fontSize: 40, fontFamily: "Poppins", fontWeight: "bold", fill: shade(accent, -0.45), align: "center" }),
        ],
      };
    },
  },
  {
    id: "vintage-stub", name: "Vintage Terrace", category: "Match day", width: W, height: H, tags: ["retro", "vintage", "heritage", "classic"],
    build: () => {
      const red = "#b3261e", navy = "#1d2a44", paper = "#f2e8d3";
      return {
        background: paper,
        objects: [
          rect(22, 22, W - 44, H - 44, "rgba(0,0,0,0)", { stroke: navy, strokeWidth: 4, name: "Border" }),
          rect(36, 36, W - 72, H - 72, "rgba(0,0,0,0)", { stroke: navy, strokeWidth: 1.5, name: "Border" }),
          rect(36, 36, 1524, 110, red, { name: "Header band" }),
          text(60, 62, 1480, "{{club}}", { fontSize: 56, fontFamily: "Roboto Slab", fontWeight: "bold", fill: paper, align: "center", charSpacing: 160 }),
          text(80, 190, 1440, "{{event}}", { fontSize: 44, fontFamily: "Roboto Slab", fill: navy, align: "center", charSpacing: 80 }),
          text(80, 260, 1440, "{{fixture}}", { fontSize: 110, fontFamily: "Roboto Slab", fontWeight: "bold", fill: navy, align: "center" }),
          line(220, 410, 1380, 410, red, 3, { dash: [2, 12], name: "Dotted rule" }),
          ...infoCell(120, 450, 440, "DATE", "{{date}}", { label: red, value: navy, font: "Roboto Slab", size: 40, align: "center" }),
          ...infoCell(580, 450, 440, "KICK-OFF", "{{time}}", { label: red, value: navy, font: "Roboto Slab", size: 40, align: "center" }),
          ...infoCell(1040, 450, 440, "GROUND", "{{venue}}", { label: red, value: navy, font: "Roboto Slab", size: 40, align: "center" }),
          text(80, 620, 1440, "This portion to be retained · Not transferable · {{price}}", { fontSize: 24, fontFamily: "Roboto Slab", fill: "#6b5d45", align: "center", charSpacing: 60 }),
          ...perforation(STUB, H, navy, "#e8e6ef", 5),
          text(STUB + 20, 60, W - STUB - 40, "ADMIT ONE", { fontSize: 46, fontFamily: "Roboto Slab", fontWeight: "bold", fill: red, align: "center", charSpacing: 200 }),
          ...qr(STUB + 125, 140, 290, "#ffffff", 0),
          text(STUB + 30, 480, W - STUB - 60, "{{seat}}", { fontSize: 32, fontFamily: "Roboto Slab", fontWeight: "bold", fill: navy, align: "center" }),
          text(STUB + 30, 530, W - STUB - 60, "{{holder}}", { fontSize: 26, fontFamily: "Roboto Slab", fill: navy, align: "center" }),
          text(STUB + 30, 580, W - STUB - 60, "{{code}}", { fontSize: 22, fontFamily: "Roboto Slab", fill: "#6b5d45", align: "center", charSpacing: 80 }),
        ],
      };
    },
  },
  {
    id: "charity-match", name: "Charity Match", category: "Events & galas", width: W, height: H, tags: ["charity", "fundraiser", "community", "legends"],
    build: ({ club }) => {
      const green = "#0f5132", mint = "#d8f3dc", warm = "#ffb703";
      return {
        background: grad(110, "#0f5132", "#146c43"),
        objects: [
          path(1300, 370, 520, 470, "M50 92 C20 70 2 52 2 30 C2 14 14 4 28 4 C38 4 46 10 50 18 C54 10 62 4 72 4 C86 4 98 14 98 30 C98 52 80 70 50 92 Z", "#ffffff", { opacity: 0.07, name: "Heart watermark" }),
          rect(90, 90, 300, 60, warm, { radius: 30, name: "Badge" }),
          text(90, 104, 300, "CHARITY MATCH", { fontSize: 26, fontFamily: "Poppins", fontWeight: "bold", fill: green, align: "center", charSpacing: 120 }),
          text(90, 200, 1400, "{{event}}", { fontSize: 112, fontFamily: "Poppins", fontWeight: "bold", fill: "#ffffff", lineHeight: 1 }),
          text(94, 340, 1400, "{{fixture}}", { fontSize: 46, fontFamily: "Poppins", fill: mint }),
          ...infoCell(94, 450, 380, "DATE", "{{date}}", { label: warm, value: "#ffffff", font: "Poppins", size: 40 }),
          ...infoCell(500, 450, 260, "KICK-OFF", "{{time}}", { label: warm, value: "#ffffff", font: "Poppins", size: 40 }),
          ...infoCell(800, 450, 700, "VENUE", "{{venue}}", { label: warm, value: "#ffffff", font: "Poppins", size: 40 }),
          text(94, 620, 1400, "Every ticket supports the {{club}} community foundation.", { fontSize: 30, fontFamily: "Poppins", fill: mint }),
          ...crest(1420, 150, 62, "#ffffff", green, club),
          ...perforation(STUB, H, "#6fbf8f", "#f1f0f5"),
          ...qr(STUB + 120, 110, 300, "#ffffff", 20),
          text(STUB + 30, 460, W - STUB - 60, "{{holder}}", { fontSize: 32, fontFamily: "Poppins", fontWeight: "bold", fill: "#ffffff", align: "center" }),
          text(STUB + 30, 512, W - STUB - 60, "{{seat}}", { fontSize: 28, fontFamily: "Poppins", fill: mint, align: "center" }),
          text(STUB + 30, 562, W - STUB - 60, "{{code}}", { fontSize: 22, fontFamily: "Inter", fill: "#a7d8b8", align: "center", charSpacing: 80 }),
          text(STUB + 30, 620, W - STUB - 60, "{{price}}", { fontSize: 40, fontFamily: "Poppins", fontWeight: "bold", fill: warm, align: "center" }),
        ],
      };
    },
  },
  {
    id: "season-card", name: "Season Card", category: "Passes & season", width: 1050, height: 660, tags: ["season", "membership", "card", "pass"],
    build: ({ accent: a0, club }) => {
      const accent = safeAccent(a0);
      return {
        background: grad(135, "#0b0f1a", "#1a2238"),
        objects: [
          ...stripes(560, 500, 660, 70, 18, accent, 0.12),
          ...crest(110, 110, 58, accent, inkOn(accent), club),
          text(190, 72, 700, "{{club}}", { fontSize: 34, fontFamily: "Oswald", fontWeight: "bold", fill: "#ffffff", charSpacing: 120 }),
          text(190, 118, 700, "SEASON TICKET", { fontSize: 26, fontFamily: "Inter", fontWeight: "bold", fill: accent, charSpacing: 300 }),
          text(60, 230, 600, "{{event}}", { fontSize: 64, fontFamily: "Bebas Neue", fill: "#ffffff", lineHeight: 0.95 }),
          ...infoCell(60, 420, 560, "HOLDER", "{{holder}}", { label: "#8b96b5", value: "#ffffff", font: "Oswald", size: 40 }),
          ...infoCell(60, 520, 400, "SEAT", "{{seat}}", { label: "#8b96b5", value: "#ffffff", font: "Oswald", size: 34 }),
          ...qr(760, 380, 220, "#ffffff", 14),
          text(700, 626, 340, "{{code}}", { fontSize: 18, fontFamily: "Inter", fill: "#8b96b5", align: "center", charSpacing: 60 }),
        ],
      };
    },
  },
  {
    id: "lanyard-pass", name: "All-Access Lanyard", category: "VIP & hospitality", width: 1000, height: 1500, tags: ["vip", "pass", "lanyard", "media", "staff", "accreditation"],
    build: ({ accent: a0, club }) => {
      const accent = safeAccent(a0), ink = inkOn(accent);
      return {
        background: "#0e0e12",
        objects: [
          rect(0, 0, 1000, 420, accent, { name: "Header" }),
          rect(400, 50, 200, 34, "#0e0e12", { radius: 17, name: "Lanyard slot" }),
          ...crest(500, 250, 96, "#0e0e12", accent, club, ink),
          text(60, 470, 880, "ALL ACCESS", { fontSize: 120, fontFamily: "Anton", fill: "#ffffff", align: "center", charSpacing: 60 }),
          text(60, 620, 880, "{{event}}", { fontSize: 50, fontFamily: "Oswald", fontWeight: "bold", fill: accent, align: "center" }),
          text(60, 700, 880, "{{date}} · {{venue}}", { fontSize: 32, fontFamily: "Inter", fill: "#b5b5c3", align: "center" }),
          line(120, 790, 880, 790, "#2c2c36", 3, { name: "Rule" }),
          text(60, 820, 880, "{{holder}}", { fontSize: 56, fontFamily: "Oswald", fontWeight: "bold", fill: "#ffffff", align: "center" }),
          text(60, 900, 880, "{{seat}}", { fontSize: 32, fontFamily: "Inter", fill: "#b5b5c3", align: "center" }),
          ...qr(310, 990, 380, "#ffffff", 20),
          text(60, 1420, 880, "{{code}}", { fontSize: 26, fontFamily: "Inter", fill: "#77778a", align: "center", charSpacing: 100 }),
        ],
      };
    },
  },
  {
    id: "mobile-ticket", name: "Mobile Wallet Ticket", category: "Mobile", width: 1080, height: 1920, tags: ["mobile", "phone", "wallet", "digital"],
    build: ({ accent: a0, club }) => {
      const accent = safeAccent(a0), ink = inkOn(accent);
      return {
        background: "#f3f4f8",
        objects: [
          rect(0, 0, 1080, 760, accent, { name: "Header" }),
          ...stripes(0, 1080, 760, 140, 40, ink, 0.06),
          ...crest(540, 190, 96, ink, accent, club),
          text(60, 330, 960, "{{club}}", { fontSize: 44, fontFamily: "Inter", fontWeight: "bold", fill: ink, align: "center", charSpacing: 160 }),
          { ...text(60, 400, 960, "{{fixture}}", { fontSize: 104, fontFamily: "Bebas Neue", fill: ink, align: "center", lineHeight: 0.95 }), maxLines: 2 },
          text(60, 640, 960, "{{event}}", { fontSize: 36, fontFamily: "Inter", fill: ink, align: "center", opacity: 0.8 }),
          rect(60, 700, 960, 1160, "#ffffff", { radius: 40, shadow: { color: "rgba(15,13,26,0.10)", blur: 40, offsetY: 12 }, name: "Ticket card" }),
          ...infoCell(120, 760, 420, "DATE", "{{date}}", { label: "#8a8e97", value: "#101114", font: "Inter", size: 44 }),
          ...infoCell(600, 760, 360, "KICK-OFF", "{{time}}", { label: "#8a8e97", value: "#101114", font: "Inter", size: 44 }),
          ...infoCell(120, 880, 840, "VENUE", "{{venue}}", { label: "#8a8e97", value: "#101114", font: "Inter", size: 44 }),
          ...infoCell(120, 1000, 840, "HOLDER", "{{holder}}", { label: "#8a8e97", value: "#101114", font: "Inter", size: 44 }),
          line(120, 1125, 960, 1125, "#e3e3de", 3, { dash: [10, 10], name: "Tear line" }),
          ...qr(260, 1180, 560, "#ffffff", 0),
          text(120, 1770, 840, "{{seat}} · {{code}}", { fontSize: 30, fontFamily: "Inter", fill: "#6b6f78", align: "center", charSpacing: 60 }),
        ],
      };
    },
  },
];

/** The template a new event starts from when the club picks none. */
export const DEFAULT_TEMPLATE_ID = "matchday-classic";

export function templateById(id: string) {
  return TICKET_TEMPLATES.find((t) => t.id === id);
}

/** A complete design document from a template, in the club's colours. */
export function templateDoc(id: string, ctx: TemplateContext) {
  const t = templateById(id) ?? templateById(DEFAULT_TEMPLATE_ID)!;
  const page = t.build(ctx);
  return { version: 1 as const, width: t.width, height: t.height, pages: [{ id: `p_${t.id.replace(/[^a-z0-9]/g, "")}`.slice(0, 60), name: t.name, background: page.background, objects: page.objects }] };
}
