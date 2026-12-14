/**
 * The ticket design system: what a ticket design is, how it is checked, the data it can show and the templates a
 * club starts from. Pure (no database, no React) so the designer, the public pages and the tests share it.
 *
 * A design is a list of elements placed on a fixed 800 x 300 card (the size of a match ticket with its stub).
 * Positions are in card units, so the same design renders identically in the designer, on the club website, on the
 * public ticket marketplace, and on the buyer's issued ticket with its real QR code.
 */

export const CARD = { w: 800, h: 300 } as const;
export const MAX_ELEMENTS = 60;

/** Live data a design can show. Filled in from the event (and, on an issued ticket, from the ticket). */
export const FIELDS = {
  event: "Event name",
  opponent: "Opponent",
  fixture: "Club v opponent",
  date: "Date",
  time: "Kick-off time",
  venue: "Venue",
  price: "Price",
  club: "Club name",
  holder: "Ticket holder",
  seat: "Ticket number",
  code: "Ticket code",
} as const;
export type FieldKey = keyof typeof FIELDS;

/** The fonts a ticket can use: the open-source display fonts already bundled with the app, plus the system sans. */
export const FONTS = {
  sans: { label: "Clean sans", css: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", width: 0.55 },
  anton: { label: "Anton (poster)", css: "'Anton', Impact, sans-serif", width: 0.5 },
  bebas: { label: "Bebas Neue (stadium)", css: "'Bebas Neue', Impact, sans-serif", width: 0.42 },
  oswald: { label: "Oswald (bold)", css: "'Oswald', 'Arial Narrow', sans-serif", width: 0.5 },
  teko: { label: "Teko (scoreboard)", css: "'Teko', 'Arial Narrow', sans-serif", width: 0.42 },
  mono: { label: "Mono (codes)", css: "ui-monospace, SFMono-Regular, Menlo, monospace", width: 0.6 },
} as const;
export type FontKey = keyof typeof FONTS;

type Box = { id: string; x: number; y: number; w: number; h: number; rotate?: number; opacity?: number };
export type TextEl = Box & { type: "text"; text: string; font: FontKey; size: number; color: string; align: "start" | "middle" | "end"; bold?: boolean; upper?: boolean; spacing?: number };
export type FieldEl = Omit<TextEl, "type" | "text"> & { type: "field"; field: FieldKey; prefix?: string };
export type RectEl = Box & { type: "rect"; fill: string; radius?: number; stroke?: string; strokeWidth?: number };
export type LineEl = Box & { type: "line"; color: string; thickness: number; dashed?: boolean };
/** src "crest" means the club's own crest; otherwise an uploaded image key. */
export type ImageEl = Box & { type: "image"; src: string; fit: "cover" | "contain"; radius?: number };
export type QrEl = Box & { type: "qr"; color: string; background: string };
export type TicketEl = TextEl | FieldEl | RectEl | LineEl | ImageEl | QrEl;
export type ElType = TicketEl["type"];

export type TicketDesign = {
  v: 1;
  background: { color: string; image?: string; imageOpacity?: number };
  elements: TicketEl[];
};

/* ------------------------------------------------------------------ checking what the designer sends */

const HEX = /^#[0-9a-f]{6}$/i;
const IMAGE_KEY = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;
const ID = /^[a-z0-9_-]{1,24}$/i;
const num = (v: unknown, lo: number, hi: number, dflt: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v * 10) / 10)) : dflt);
const color = (v: unknown, dflt: string) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : dflt);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").slice(0, max) : "");
const oneOf = <T extends string>(v: unknown, keys: readonly T[], dflt: T): T => (keys.includes(v as T) ? (v as T) : dflt);

function box(e: Record<string, unknown>): Box | null {
  if (typeof e.id !== "string" || !ID.test(e.id)) return null;
  const w = num(e.w, 4, CARD.w * 2, 100), h = num(e.h, 1, CARD.h * 2, 40);
  return {
    id: e.id, w, h,
    x: num(e.x, -w + 4, CARD.w - 4, 0), y: num(e.y, -h + 1, CARD.h - 1, 0),
    ...(e.rotate ? { rotate: num(e.rotate, -180, 180, 0) } : {}),
    ...(e.opacity !== undefined && e.opacity !== 1 ? { opacity: num(e.opacity, 0.05, 1, 1) } : {}),
  };
}

function textStyle(e: Record<string, unknown>) {
  return {
    font: oneOf(e.font, Object.keys(FONTS) as FontKey[], "sans"),
    size: num(e.size, 6, 200, 24),
    color: color(e.color, "#111111"),
    align: oneOf(e.align, ["start", "middle", "end"] as const, "start"),
    ...(e.bold ? { bold: true } : {}),
    ...(e.upper ? { upper: true } : {}),
    ...(e.spacing ? { spacing: num(e.spacing, -5, 30, 0) } : {}),
  };
}

function element(raw: unknown): TicketEl | null {
  if (!raw || typeof raw !== "object") return null;
  const e = raw as Record<string, unknown>;
  const b = box(e);
  if (!b) return null;
  switch (e.type) {
    case "text": return { ...b, type: "text", text: str(e.text, 200), ...textStyle(e) };
    case "field": {
      const field = oneOf(e.field, Object.keys(FIELDS) as FieldKey[], "event");
      return { ...b, type: "field", field, ...textStyle(e), ...(e.prefix ? { prefix: str(e.prefix, 40) } : {}) };
    }
    case "rect": return { ...b, type: "rect", fill: color(e.fill, "#111111"), ...(e.radius ? { radius: num(e.radius, 0, 150, 0) } : {}),
      ...(e.stroke && HEX.test(String(e.stroke)) ? { stroke: color(e.stroke, "#000000"), strokeWidth: num(e.strokeWidth, 0.5, 20, 2) } : {}) };
    case "line": return { ...b, type: "line", color: color(e.color, "#111111"), thickness: num(e.thickness, 0.5, 20, 2), ...(e.dashed ? { dashed: true } : {}) };
    case "image": {
      const src = e.src === "crest" ? "crest" : typeof e.src === "string" && IMAGE_KEY.test(e.src) ? e.src : null;
      if (!src) return null;
      return { ...b, type: "image", src, fit: oneOf(e.fit, ["cover", "contain"] as const, "contain"), ...(e.radius ? { radius: num(e.radius, 0, 150, 0) } : {}) };
    }
    case "qr": {
      const side = Math.max(b.w, b.h); // a QR code stays square so it scans
      return { ...b, w: side, h: side, type: "qr", color: color(e.color, "#000000"), background: color(e.background, "#ffffff") };
    }
    default: return null;
  }
}

/** A design from untrusted JSON, cleaned and clamped, or null when it is not a design at all. */
export function parseDesign(raw: unknown): TicketDesign | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Record<string, unknown>;
  if (!Array.isArray(d.elements)) return null;
  const bg = (d.background && typeof d.background === "object" ? d.background : {}) as Record<string, unknown>;
  const seen = new Set<string>();
  const elements = d.elements.slice(0, MAX_ELEMENTS).map(element).filter((e): e is TicketEl => !!e && !seen.has(e.id) && !!seen.add(e.id));
  return {
    v: 1,
    background: {
      color: color(bg.color, "#ffffff"),
      ...(typeof bg.image === "string" && IMAGE_KEY.test(bg.image) ? { image: bg.image, imageOpacity: num(bg.imageOpacity, 0.05, 1, 1) } : {}),
    },
    elements,
  };
}

/** Why a design cannot be published, or null. Every ticket a buyer receives must carry its code to get in. */
export function publishProblem(d: TicketDesign): string | null {
  if (!d.elements.length) return "The ticket is empty. Add the event name, the date and a QR code.";
  const qr = d.elements.find((e): e is QrEl => e.type === "qr");
  if (!qr) return "Add a QR code block. Stewards scan it at the gate.";
  if (qr.w < 70) return "Make the QR code at least 70 wide so phones can scan it.";
  if (qr.x < 0 || qr.y < 0 || qr.x + qr.w > CARD.w || qr.y + qr.h > CARD.h) return "Keep the whole QR code on the ticket.";
  if (contrast(qr.color, qr.background) < 3) return "The QR code needs a dark code on a light background to scan.";
  return null;
}

/* ------------------------------------------------------------------ data shown on the ticket */

export type TicketData = {
  club: string; title: string; opponent?: string | null; startsAt: Date | string; venue?: string | null;
  price?: string; holder?: string; seat?: string; code?: string;
};

export function fieldValues(t: TicketData): Record<FieldKey, string> {
  const at = new Date(t.startsAt);
  const ok = !Number.isNaN(at.getTime());
  return {
    event: t.title,
    opponent: t.opponent || "Opponent to be confirmed",
    fixture: t.opponent ? `${t.club} v ${t.opponent}` : t.club,
    date: ok ? at.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "",
    time: ok ? at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) : "",
    venue: t.venue || "Venue to be confirmed",
    price: t.price ?? "",
    club: t.club,
    holder: t.holder ?? "Ticket holder",
    seat: t.seat ?? "Ticket 1 of 1",
    code: t.code ?? "TKT-XXXX-XXXX-XXXX",
  };
}

/** Rough width of a line of text, to shrink text that would overflow its box. */
export function textWidth(text: string, font: FontKey, size: number, spacing = 0) {
  return text.length * (FONTS[font].width * size + spacing);
}

/* ------------------------------------------------------------------ colour helpers */

function lum(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
/** WCAG contrast ratio of two #rrggbb colours. */
export function contrast(a: string, b: string) {
  if (!HEX.test(a) || !HEX.test(b)) return 1;
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** Black or white, whichever reads better on this colour. */
export const inkOn = (hex: string) => (contrast(hex, "#000000") >= contrast(hex, "#ffffff") ? "#111111" : "#ffffff");

/* ------------------------------------------------------------------ templates */

export const TEMPLATES = {
  classic: "Classic stub",
  stadium: "Stadium night",
  minimal: "Clean minimal",
  bold: "Bold block",
} as const;
export type TemplateKey = keyof typeof TEMPLATES;

let seq = 0;
/** A short id for a new element, unique within a design. */
export function newId(taken: Iterable<string> = []) {
  const used = new Set(taken);
  let id = "";
  do id = `e${(Date.now() % 1e6).toString(36)}${(seq++).toString(36)}`; while (used.has(id));
  return id;
}

/** A starting design in the club's colour. Every template carries a QR code, so it can be published as it is. */
export function template(key: TemplateKey, accentIn = "#c9f53b"): TicketDesign {
  const accent = HEX.test(accentIn) ? accentIn.toLowerCase() : "#c9f53b";
  const on = inkOn(accent);
  const f = (id: string, field: FieldKey, x: number, y: number, w: number, h: number, s: Partial<FieldEl> = {}): FieldEl =>
    ({ id, type: "field", field, x, y, w, h, font: "sans", size: 18, color: "#111111", align: "start", ...s });
  const t = (id: string, text: string, x: number, y: number, w: number, h: number, s: Partial<TextEl> = {}): TextEl =>
    ({ id, type: "text", text, x, y, w, h, font: "sans", size: 12, color: "#111111", align: "start", ...s });
  switch (key) {
    case "stadium": return { v: 1, background: { color: "#0e100c" }, elements: [
      { id: "glow", type: "rect", x: 0, y: 0, w: 590, h: 300, fill: "#1b1f16" },
      { id: "band", type: "rect", x: 0, y: 236, w: 590, h: 64, fill: accent },
      { id: "crest", type: "image", src: "crest", fit: "contain", x: 28, y: 26, w: 64, h: 64 },
      f("club", "club", 106, 34, 440, 22, { color: "#ffffff", size: 16, upper: true, spacing: 2, opacity: 0.7 }),
      f("fix", "fixture", 106, 62, 460, 50, { font: "bebas", size: 50, color: "#ffffff" }),
      f("ev", "event", 28, 130, 540, 28, { font: "oswald", size: 22, color: accent }),
      f("venue", "venue", 28, 168, 540, 24, { size: 16, color: "#ffffff", opacity: 0.75 }),
      f("date", "date", 28, 252, 300, 32, { font: "bebas", size: 32, color: on }),
      f("time", "time", 340, 252, 220, 32, { font: "bebas", size: 32, color: on, align: "end" }),
      { id: "perf", type: "line", x: 600, y: 10, w: 2, h: 280, color: "#ffffff", thickness: 2, dashed: true, opacity: 0.4 },
      { id: "qr", type: "qr", x: 628, y: 40, w: 144, h: 144, color: "#000000", background: "#ffffff" },
      f("seat", "seat", 612, 198, 176, 20, { size: 13, color: "#ffffff", align: "middle" }),
      f("price", "price", 612, 226, 176, 34, { font: "bebas", size: 32, color: accent, align: "middle" }),
    ] };
    case "minimal": return { v: 1, background: { color: "#ffffff" }, elements: [
      { id: "edge", type: "rect", x: 0, y: 0, w: 10, h: 300, fill: accent },
      { id: "crest", type: "image", src: "crest", fit: "contain", x: 40, y: 32, w: 48, h: 48 },
      f("club", "club", 100, 44, 440, 24, { size: 18, bold: true }),
      f("fix", "fixture", 40, 104, 520, 40, { size: 34, bold: true }),
      f("date", "date", 40, 170, 260, 22, { size: 16, color: "#555555" }),
      f("time", "time", 300, 170, 120, 22, { size: 16, color: "#555555" }),
      f("venue", "venue", 40, 200, 520, 22, { size: 16, color: "#555555" }),
      f("price", "price", 40, 244, 200, 30, { size: 24, bold: true }),
      { id: "perf", type: "line", x: 598, y: 16, w: 2, h: 268, color: "#cccccc", thickness: 2, dashed: true },
      { id: "qr", type: "qr", x: 630, y: 50, w: 140, h: 140, color: "#111111", background: "#ffffff" },
      f("code", "code", 612, 206, 176, 18, { font: "mono", size: 12, align: "middle", color: "#555555" }),
      f("seat", "seat", 612, 232, 176, 18, { size: 13, align: "middle" }),
    ] };
    case "bold": return { v: 1, background: { color: accent }, elements: [
      f("fix", "fixture", 32, 28, 540, 84, { font: "anton", size: 70, color: on, upper: true }),
      { id: "bar", type: "rect", x: 32, y: 132, w: 540, h: 6, fill: on },
      f("date", "date", 32, 156, 300, 36, { font: "oswald", size: 28, color: on }),
      f("time", "time", 372, 156, 200, 36, { font: "oswald", size: 28, color: on, align: "end" }),
      f("venue", "venue", 32, 206, 540, 24, { size: 18, color: on }),
      f("ev", "event", 32, 246, 540, 24, { size: 16, color: on, upper: true, spacing: 2 }),
      { id: "stub", type: "rect", x: 600, y: 0, w: 200, h: 300, fill: "#111111" },
      { id: "qr", type: "qr", x: 628, y: 32, w: 144, h: 144, color: "#000000", background: "#ffffff" },
      f("price", "price", 612, 196, 176, 36, { font: "anton", size: 30, color: "#ffffff", align: "middle" }),
      f("seat", "seat", 612, 246, 176, 20, { size: 13, color: "#ffffff", align: "middle" }),
    ] };
    default: return { v: 1, background: { color: "#fbfaf5" }, elements: [
      { id: "head", type: "rect", x: 0, y: 0, w: 600, h: 78, fill: accent },
      { id: "crest", type: "image", src: "crest", fit: "contain", x: 20, y: 11, w: 56, h: 56 },
      f("club", "club", 90, 22, 490, 36, { font: "oswald", size: 30, color: on, upper: true }),
      t("label", "MATCH TICKET", 24, 96, 300, 18, { size: 13, color: "#777777", bold: true, spacing: 2 }),
      f("fix", "fixture", 24, 118, 560, 44, { font: "bebas", size: 44 }),
      f("date", "date", 24, 176, 280, 24, { size: 18, bold: true }),
      f("time", "time", 320, 176, 120, 24, { size: 18, bold: true, prefix: "Kick-off " }),
      f("venue", "venue", 24, 208, 560, 22, { size: 16, color: "#555555" }),
      f("price", "price", 24, 250, 260, 30, { font: "bebas", size: 30 }),
      { id: "perf", type: "line", x: 600, y: 0, w: 2, h: 300, color: "#999999", thickness: 2, dashed: true },
      { id: "qr", type: "qr", x: 630, y: 36, w: 140, h: 140, color: "#111111", background: "#ffffff" },
      f("seat", "seat", 612, 190, 176, 20, { size: 13, align: "middle", bold: true }),
      f("code", "code", 612, 216, 176, 18, { font: "mono", size: 11, align: "middle", color: "#555555" }),
      f("holder", "holder", 612, 246, 176, 20, { size: 13, align: "middle", color: "#555555" }),
    ] };
  }
}

/** The design a ticket shows: its own, or the classic template in the club's colour. */
export function designOr(raw: unknown, accent?: string | null): TicketDesign {
  return parseDesign(raw) ?? template("classic", accent ?? undefined);
}

/* ------------------------------------------------------------------ blocks the designer can drop on the card */

export type BlockKey = "heading" | "text" | FieldKey | "crest" | "image" | "qr" | "shape" | "line";

/** A new element for a block, centred on (cx, cy) when given. Images need their key filled in by the designer. */
export function blockElement(block: BlockKey, id: string, cx = CARD.w / 2, cy = CARD.h / 2, accent = "#c9f53b"): TicketEl {
  const at = (w: number, h: number) => ({ id, w, h, x: Math.round(cx - w / 2), y: Math.round(cy - h / 2) });
  if (block === "heading") return { ...at(360, 48), type: "text", text: "Your headline", font: "bebas", size: 44, color: "#111111", align: "start" };
  if (block === "text") return { ...at(260, 22), type: "text", text: "Your text", font: "sans", size: 16, color: "#333333", align: "start" };
  if (block === "crest") return { ...at(72, 72), type: "image", src: "crest", fit: "contain" };
  if (block === "image") return { ...at(160, 100), type: "image", src: "", fit: "cover" } as ImageEl;
  if (block === "qr") return { ...at(130, 130), type: "qr", color: "#000000", background: "#ffffff" };
  if (block === "shape") return { ...at(200, 80), type: "rect", fill: HEX.test(accent) ? accent : "#c9f53b", radius: 8 };
  if (block === "line") return { ...at(2, 220), type: "line", color: "#999999", thickness: 2, dashed: true };
  const big = block === "fixture" || block === "event";
  return { ...at(big ? 420 : 240, big ? 40 : 24), type: "field", field: block, font: big ? "bebas" : "sans", size: big ? 36 : 16, color: "#111111", align: "start" };
}
