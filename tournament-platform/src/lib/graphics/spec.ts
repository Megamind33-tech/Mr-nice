/**
 * The graphics studio's design: a small JSON "spec" (template, format, text, colours, lighting, photo placement) that the
 * server composites into a picture. Pure: no node or browser APIs, so the studio page, the server and the tests share it.
 */

export const FORMATS = [
  { id: "post", label: "Post 4:5", w: 1080, h: 1350, use: "Instagram, Facebook" },
  { id: "story", label: "Story 9:16", w: 1080, h: 1920, use: "Stories, Reels, WhatsApp status" },
  { id: "square", label: "Square 1:1", w: 1080, h: 1080, use: "Feeds, profile" },
  { id: "wide", label: "Wide 16:9", w: 1600, h: 900, use: "X, YouTube, website" },
  { id: "thumb", label: "Thumbnail", w: 1280, h: 720, use: "Video thumbnails" },
  { id: "banner", label: "Banner", w: 1920, h: 600, use: "Website and page headers" },
] as const;
export type FormatId = (typeof FORMATS)[number]["id"];
export const formatById = (id: string) => FORMATS.find((f) => f.id === id) ?? FORMATS[0];

export type Family = "fight" | "broadcast";
export type FieldDef = { key: string; label: string; max: number; hint?: string };
export type TemplateDef = {
  id: string; name: string; family: Family; category: "Players" | "Match day" | "Club";
  /** Players the picture needs: one cut-out, or two facing each other. */
  players: 1 | 2;
  /** Default colours: [primary, secondary]. "Use club colours" replaces the primary. */
  colors: [string, string];
  fields: FieldDef[];
  sample: Record<string, string>;
};

const F = (key: string, label: string, max = 40, hint?: string): FieldDef => ({ key, label, max, hint });

export const TEMPLATES: TemplateDef[] = [
  { id: "signed", name: "New signing", family: "fight", category: "Players", players: 1, colors: ["#ff6e1e", "#8c1e08"],
    fields: [F("word", "Big word", 9), F("name", "Player name", 26), F("line", "Line under the name", 36), F("club", "Club line", 30)],
    sample: { word: "SIGNED", name: "CHANDA MWALE", line: "#9 · STRIKER", club: "LUSAKA LIONS FC" } },
  { id: "mvp", name: "Player of the match", family: "fight", category: "Players", players: 1, colors: ["#aa5aff", "#320a6e"],
    fields: [F("word", "Big word", 9), F("name", "Player name", 26), F("line", "Line under the name", 36), F("club", "Club line", 30)],
    sample: { word: "MVP", name: "BWALYA BANDA", line: "2 GOALS · 1 ASSIST", club: "LIONS 3 – 1 ROVERS" } },
  { id: "champions", name: "Champions", family: "fight", category: "Club", players: 1, colors: ["#ffc428", "#6e4600"],
    fields: [F("word", "Big word", 10), F("name", "Name", 26), F("line", "Line under the name", 36), F("club", "Club line", 30)],
    sample: { word: "CHAMPIONS", name: "LUSAKA LIONS", line: "SUPER LEAGUE 2026", club: "UNBEATEN AT HOME" } },
  { id: "goal", name: "Goal", family: "fight", category: "Match day", players: 1, colors: ["#ff2d55", "#6e0a1e"],
    fields: [F("word", "Big word", 9), F("name", "Scorer", 26), F("line", "Minute and score", 36), F("club", "Club line", 30)],
    sample: { word: "GOAL!", name: "CHANDA MWALE", line: "41' · LIONS 2 – 0 ROVERS", club: "LUSAKA LIONS FC" } },
  { id: "winner", name: "Winner", family: "fight", category: "Players", players: 1, colors: ["#32d296", "#054632"],
    fields: [F("word", "Big word", 9), F("name", "Name", 26), F("line", "Line under the name", 36), F("club", "Club line", 30)],
    sample: { word: "WINNER", name: "BWALYA BANDA", line: "PLAYER OF THE YEAR", club: "LUSAKA LIONS FC" } },
  { id: "birthday", name: "Birthday", family: "fight", category: "Players", players: 1, colors: ["#ff50b4", "#640a46"],
    fields: [F("word", "Big word", 9), F("name", "Player name", 26), F("line", "Line under the name", 36), F("club", "Club line", 30)],
    sample: { word: "HAPPY", name: "CHANDA MWALE", line: "TURNS 24 TODAY", club: "LUSAKA LIONS FC" } },
  { id: "match-day", name: "Match day", family: "broadcast", category: "Match day", players: 2, colors: ["#2d8cff", "#ff32aa"],
    fields: [F("top", "Top word", 8), F("bottom", "Second word", 8), F("home", "Home team", 16), F("mid", "Between the teams", 5), F("away", "Away team", 16), F("sub", "Date, time and place", 60)],
    sample: { top: "MATCH", bottom: "DAY", home: "LUSAKA LIONS", mid: "VS", away: "CB ROVERS", sub: "SAT 14 MARCH · 15:00 · HEROES STADIUM" } },
  { id: "full-time", name: "Full time", family: "broadcast", category: "Match day", players: 1, colors: ["#28e696", "#008cff"],
    fields: [F("top", "Top word", 8), F("bottom", "Second word", 8), F("home", "Home team", 16), F("mid", "Score", 7), F("away", "Away team", 16), F("sub", "Scorers or details", 60)],
    sample: { top: "FULL", bottom: "TIME", home: "LIONS", mid: "3 – 1", away: "ROVERS", sub: "MWALE 12' 41' · BANDA 77'" } },
  { id: "countdown", name: "Countdown", family: "broadcast", category: "Match day", players: 2, colors: ["#ff463c", "#ffaa28"],
    fields: [F("top", "Top word", 8), F("bottom", "Second word", 8), F("home", "Home team", 16), F("mid", "Between the teams", 5), F("away", "Away team", 16), F("sub", "Details", 60)],
    sample: { top: "3 DAYS", bottom: "TO GO", home: "LIONS", mid: "VS", away: "ROVERS", sub: "TICKETS ON SALE NOW · LIONS.CLUB" } },
  { id: "tickets", name: "Tickets on sale", family: "broadcast", category: "Match day", players: 2, colors: ["#b4ff32", "#00c8b4"],
    fields: [F("top", "Top word", 8), F("bottom", "Second word", 8), F("home", "Home team", 16), F("mid", "Between the teams", 5), F("away", "Away team", 16), F("sub", "Price and where", 60)],
    sample: { top: "TICKETS", bottom: "ON SALE", home: "LIONS", mid: "VS", away: "ROVERS", sub: "K50 · BUY AT LIONS.CLUB/TICKETS" } },
];
export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id);
export const DEFAULT_TEMPLATE = "signed";

export type PhotoPlacement = {
  /** A storage key of a cut-out (png), or "sample-1" / "sample-2" for the built-in demo players. Empty: the sample player. */
  key: string;
  /** Nudge in thousandths of the picture's width and height, and a zoom (1 = as designed). */
  dx: number; dy: number; scale: number;
};
export type GraphicSpec = {
  v: 1;
  template: string;
  format: FormatId;
  text: Record<string, string>;
  colors: { primary: string; secondary: string };
  /** Lighting: where the main light sits (degrees, -90 left to 90 right), how strong each light is (0 to 1.5). */
  light: { angle: number; key: number; rim: number; glow: number };
  fx: { smoke: number; embers: number; beams: number; grain: number };
  photo: PhotoPlacement;
  photo2: PhotoPlacement;
  /** The club's crest (storage key), drawn small in a corner. Empty: none. */
  crest: string;
};

const HEX = /^#[0-9a-f]{6}$/i;
const KEY = /^[0-9a-f-]{36}\.png$/;
const clamp = (n: unknown, lo: number, hi: number, d: number) => (typeof n === "number" && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d);
const photo = (p: unknown): PhotoPlacement => {
  const o = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
  const k = typeof o.key === "string" && (KEY.test(o.key) || /^sample-[12]$/.test(o.key)) ? o.key : "";
  return { key: k, dx: clamp(o.dx, -600, 600, 0), dy: clamp(o.dy, -600, 600, 0), scale: clamp(o.scale, 0.4, 2.2, 1) };
};

/** Fills in anything missing and drops anything unsafe, so a stored or client-sent spec can always be rendered. */
export function normalizeSpec(raw: unknown): GraphicSpec {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const t = templateById(String(o.template)) ?? templateById(DEFAULT_TEMPLATE)!;
  const fmt = FORMATS.find((f) => f.id === o.format)?.id ?? "post";
  const text: Record<string, string> = {};
  const given = (o.text && typeof o.text === "object" ? o.text : {}) as Record<string, unknown>;
  for (const f of t.fields) text[f.key] = typeof given[f.key] === "string" ? String(given[f.key]).slice(0, f.max).toUpperCase() : t.sample[f.key];
  const c = (o.colors && typeof o.colors === "object" ? o.colors : {}) as Record<string, unknown>;
  const l = (o.light && typeof o.light === "object" ? o.light : {}) as Record<string, unknown>;
  const x = (o.fx && typeof o.fx === "object" ? o.fx : {}) as Record<string, unknown>;
  return {
    v: 1, template: t.id, format: fmt, text,
    colors: { primary: typeof c.primary === "string" && HEX.test(c.primary) ? c.primary : t.colors[0], secondary: typeof c.secondary === "string" && HEX.test(c.secondary) ? c.secondary : t.colors[1] },
    light: { angle: clamp(l.angle, -90, 90, t.family === "fight" ? -35 : -40), key: clamp(l.key, 0, 1.5, 1), rim: clamp(l.rim, 0, 1.5, 1), glow: clamp(l.glow, 0, 1.5, 1) },
    fx: { smoke: clamp(x.smoke, 0, 1, 0.55), embers: clamp(x.embers, 0, 1, 0.9), beams: clamp(x.beams, 0, 1, 0.6), grain: clamp(x.grain, 0, 1, 0.5) },
    photo: photo(o.photo), photo2: photo(o.photo2),
    crest: typeof o.crest === "string" && /^[0-9a-f-]{36}\.(png|jpg|webp)$/.test(o.crest) ? o.crest : "",
  };
}

export function defaultSpec(templateId: string, format: FormatId = "post", club?: { name?: string; accent?: string | null }): GraphicSpec {
  const t = templateById(templateId) ?? templateById(DEFAULT_TEMPLATE)!;
  const text = { ...t.sample };
  if (club?.name && "club" in text) text.club = club.name.toUpperCase().slice(0, 30);
  return normalizeSpec({ template: t.id, format, text, colors: { primary: club?.accent && HEX.test(club.accent) ? club.accent : t.colors[0], secondary: t.colors[1] } });
}

export const MAX_SPEC_BYTES = 8 * 1024;
export function specProblem(raw: unknown): string | null {
  try { if (JSON.stringify(raw).length > MAX_SPEC_BYTES) return "That design is too large."; } catch { return "That design could not be read."; }
  if (!raw || typeof raw !== "object") return "That design could not be read.";
  return null;
}

/* ---------------------------------------------------------------- colour maths (shared by the compositor and the page) */
export const rgb = (hex: string): [number, number, number] => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const toHex = (c: number[]) => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
export const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
