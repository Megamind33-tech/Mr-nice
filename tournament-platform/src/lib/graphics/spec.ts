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
  { id: "half-time", name: "Half time", family: "broadcast", category: "Match day", players: 1, colors: ["#ffd23c", "#ff5a1e"],
    fields: [F("top", "Top word", 8), F("bottom", "Second word", 8), F("home", "Home team", 16), F("mid", "Score", 7), F("away", "Away team", 16), F("sub", "Scorers or details", 60)],
    sample: { top: "HALF", bottom: "TIME", home: "LIONS", mid: "1 – 0", away: "ROVERS", sub: "MWALE 12' · SECOND HALF 16:00" } },
  { id: "derby", name: "Derby day", family: "broadcast", category: "Match day", players: 2, colors: ["#ff2d2d", "#2d6bff"],
    fields: [F("top", "Top word", 8), F("bottom", "Second word", 8), F("home", "Home team", 16), F("mid", "Between the teams", 5), F("away", "Away team", 16), F("sub", "Date, time and place", 60)],
    sample: { top: "DERBY", bottom: "DAY", home: "LIONS", mid: "VS", away: "ROVERS", sub: "SUN 15 MARCH · 14:00 · HEROES STADIUM" } },
  { id: "hat-trick", name: "Hat-trick", family: "fight", category: "Players", players: 1, colors: ["#ffb400", "#7a1e00"],
    fields: [F("word", "Big word", 10), F("name", "Player name", 26), F("line", "Line under the name", 36), F("club", "Club line", 30)],
    sample: { word: "HAT-TRICK", name: "CHANDA MWALE", line: "3 GOALS IN 24 MINUTES", club: "LUSAKA LIONS FC" } },
  { id: "captain", name: "Captain", family: "fight", category: "Players", players: 1, colors: ["#3c8cff", "#0a2a78"],
    fields: [F("word", "Big word", 9), F("name", "Player name", 26), F("line", "Line under the name", 36), F("club", "Club line", 30)],
    sample: { word: "CAPTAIN", name: "BWALYA BANDA", line: "#6 · DEFENDER", club: "LUSAKA LIONS FC" } },
  { id: "clean-sheet", name: "Clean sheet", family: "fight", category: "Players", players: 1, colors: ["#00d2d2", "#00464b"],
    fields: [F("word", "Big word", 10), F("name", "Goalkeeper", 26), F("line", "Line under the name", 36), F("club", "Club line", 30)],
    sample: { word: "CLEAN", name: "KABWE MULENGA", line: "7 SAVES · NO GOALS", club: "LIONS 2 – 0 ROVERS" } },
  { id: "training", name: "Training day", family: "fight", category: "Club", players: 1, colors: ["#8cff3c", "#1e5a0a"],
    fields: [F("word", "Big word", 9), F("name", "Headline", 26), F("line", "Line under it", 36), F("club", "Club line", 30)],
    sample: { word: "TRAINING", name: "OPEN SESSION", line: "SAT 09:00 · MAINSTAND PITCH", club: "LUSAKA LIONS FC" } },
];
export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id);
export const DEFAULT_TEMPLATE = "signed";

export type PhotoPlacement = {
  /** A storage key of a cut-out (png), or "sample-1" / "sample-2" for the built-in demo players. Empty: the sample player. */
  key: string;
  /** Nudge in thousandths of the picture's width and height, and a zoom (1 = as designed). */
  dx: number; dy: number; scale: number;
  /** Mirror the player, nudge the picture's look, and tidy the cut-out's edge (grow or shrink it, soften it). */
  flip: boolean; bright: number; contrast: number; sat: number; edge: number; soft: number;
  /** The original photo (before the background was removed), so the cut-out can be redone. */
  src: string;
};
/* ------------------------------------------------------------------ elements: text, cards, shapes, icons, badges and pictures placed on top */
export type TextStyle = "plain" | "sticker" | "tiles" | "flap" | "neon" | "chrome" | "outline" | "retro" | "gradient";
export const TEXT_STYLES: { id: TextStyle; label: string; hint: string }[] = [
  { id: "sticker", label: "Sticker", hint: "Cut-out letters with a thick white edge" },
  { id: "tiles", label: "Letter blocks", hint: "Every letter on its own tile" },
  { id: "flap", label: "Flip board", hint: "Split-flap letters, like a stadium board" },
  { id: "neon", label: "Neon", hint: "Glowing tube lettering" },
  { id: "chrome", label: "Chrome", hint: "Polished metal" },
  { id: "retro", label: "Retro 3D", hint: "Deep extruded lettering" },
  { id: "gradient", label: "Gradient", hint: "Two-colour fade" },
  { id: "outline", label: "Outline", hint: "Hollow lettering" },
  { id: "plain", label: "Plain", hint: "Solid colour" },
];
export const FONTS = [
  { id: "anton", label: "Impact (Anton)" },
  { id: "oswald", label: "Condensed (Oswald)" },
  { id: "saira", label: "Sporty (Saira)" },
  { id: "inter", label: "Clean (Inter)" },
] as const;
export type FontId = (typeof FONTS)[number]["id"];
export const BLENDS = ["normal", "screen", "multiply", "overlay"] as const;
export type Blend = (typeof BLENDS)[number];

export type ElementKind =
  | "text" | "image"
  | "rect" | "rounded" | "circle" | "triangle" | "line" | "star" | "hexagon" | "diamond" | "shield" | "slant" | "burst" | "ring" | "chevrons" | "hatch" | "dots"
  | "score" | "versus" | "playercard" | "stat" | "panel" | "ticket" | "quote" | "lower" | "countdown" | "date"
  | "pill" | "ribbon" | "seal" | "frame" | "arrow" | "tag" | "bubble" | "sticker"
  | "ball" | "trophy" | "crown" | "bolt" | "flame" | "heart" | "check";
export type ElementGroup = "Text" | "Cards" | "Shapes" | "Icons" | "Badges";
export type ElementDef = { kind: ElementKind; label: string; group: ElementGroup; aspect: number; w: number; text?: string; text2?: string; text3?: string; labels?: [string?, string?, string?]; color2?: boolean; textStyle?: TextStyle };
export const ELEMENTS: ElementDef[] = [
  // Text
  { kind: "text", label: "Sticker word", group: "Text", aspect: 0.3, w: 520, text: "GOAL!", labels: ["Words"], textStyle: "sticker", color2: true },
  { kind: "text", label: "Letter blocks", group: "Text", aspect: 0.2, w: 560, text: "MATCHDAY", labels: ["Words"], textStyle: "tiles", color2: true },
  { kind: "text", label: "Flip board", group: "Text", aspect: 0.2, w: 560, text: "FULL TIME", labels: ["Words"], textStyle: "flap", color2: true },
  { kind: "text", label: "Neon sign", group: "Text", aspect: 0.3, w: 560, text: "LIVE", labels: ["Words"], textStyle: "neon", color2: true },
  { kind: "text", label: "Chrome title", group: "Text", aspect: 0.3, w: 640, text: "CHAMPIONS", labels: ["Words"], textStyle: "chrome", color2: true },
  { kind: "text", label: "Retro 3D", group: "Text", aspect: 0.3, w: 600, text: "DERBY DAY", labels: ["Words"], textStyle: "retro", color2: true },
  { kind: "text", label: "Gradient title", group: "Text", aspect: 0.3, w: 600, text: "THE FINAL", labels: ["Words"], textStyle: "gradient", color2: true },
  { kind: "text", label: "Outline title", group: "Text", aspect: 0.3, w: 640, text: "NEXT UP", labels: ["Words"], textStyle: "outline", color2: true },
  { kind: "text", label: "Plain text", group: "Text", aspect: 0.2, w: 520, text: "YOUR TEXT HERE", labels: ["Words"], textStyle: "plain", color2: true },
  // Cards
  { kind: "score", label: "Score strap", group: "Cards", aspect: 0.2, w: 780, text: "LIONS", text2: "ROVERS", text3: "3 – 1", labels: ["Home team", "Away team", "Score"], color2: true },
  { kind: "versus", label: "Versus card", group: "Cards", aspect: 0.5, w: 760, text: "LIONS", text2: "ROVERS", text3: "VS", labels: ["Home team", "Away team", "Between"], color2: true },
  { kind: "playercard", label: "Player card", group: "Cards", aspect: 1.4, w: 300, text: "88", text2: "ST", text3: "MWALE", labels: ["Rating", "Position", "Name"], color2: true },
  { kind: "stat", label: "Stat block", group: "Cards", aspect: 0.7, w: 330, text: "12", text2: "GOALS THIS SEASON", labels: ["Big number", "Label"] },
  { kind: "panel", label: "Info panel", group: "Cards", aspect: 0.4, w: 640, text: "KICK-OFF 15:00", text2: "HEROES STADIUM", labels: ["Title", "Line under"], color2: true },
  { kind: "ticket", label: "Ticket stub", group: "Cards", aspect: 0.4, w: 700, text: "K50", text2: "ADMIT ONE", text3: "SAT 14 MAR", labels: ["Price", "Label", "Date"], color2: true },
  { kind: "quote", label: "Quote slab", group: "Cards", aspect: 0.5, w: 700, text: "WE GO AGAIN.", text2: "— THE CAPTAIN", labels: ["Quote", "Who said it"], color2: true },
  { kind: "lower", label: "Name bar", group: "Cards", aspect: 0.17, w: 640, text: "CHANDA MWALE", text2: "STRIKER", labels: ["Name", "Role"], color2: true },
  { kind: "countdown", label: "Countdown", group: "Cards", aspect: 0.5, w: 640, text: "03", text2: "12", text3: "45", labels: ["Days", "Hours", "Minutes"], color2: true },
  { kind: "date", label: "Date badge", group: "Cards", aspect: 1.15, w: 240, text: "MAR", text2: "14", text3: "SAT", labels: ["Month", "Day", "Weekday"], color2: true },
  // Shapes
  { kind: "rounded", label: "Rounded box", group: "Shapes", aspect: 0.55, w: 360 },
  { kind: "rect", label: "Box", group: "Shapes", aspect: 0.55, w: 360 },
  { kind: "circle", label: "Circle", group: "Shapes", aspect: 1, w: 240 },
  { kind: "ring", label: "Ring", group: "Shapes", aspect: 1, w: 300 },
  { kind: "triangle", label: "Triangle", group: "Shapes", aspect: 0.9, w: 240 },
  { kind: "diamond", label: "Diamond", group: "Shapes", aspect: 1.2, w: 220 },
  { kind: "hexagon", label: "Hexagon", group: "Shapes", aspect: 0.88, w: 260 },
  { kind: "star", label: "Star", group: "Shapes", aspect: 1, w: 220 },
  { kind: "shield", label: "Shield", group: "Shapes", aspect: 1.2, w: 240 },
  { kind: "slant", label: "Slanted bar", group: "Shapes", aspect: 0.2, w: 560 },
  { kind: "chevrons", label: "Chevrons", group: "Shapes", aspect: 0.5, w: 300 },
  { kind: "burst", label: "Sunburst", group: "Shapes", aspect: 1, w: 420 },
  { kind: "hatch", label: "Stripes", group: "Shapes", aspect: 0.4, w: 420 },
  { kind: "dots", label: "Halftone dots", group: "Shapes", aspect: 0.6, w: 420 },
  { kind: "line", label: "Line", group: "Shapes", aspect: 0.02, w: 500 },
  // Icons
  { kind: "ball", label: "Football", group: "Icons", aspect: 1, w: 200 },
  { kind: "trophy", label: "Trophy", group: "Icons", aspect: 1.1, w: 220 },
  { kind: "crown", label: "Crown", group: "Icons", aspect: 0.75, w: 240 },
  { kind: "bolt", label: "Lightning", group: "Icons", aspect: 1.4, w: 160 },
  { kind: "flame", label: "Flame", group: "Icons", aspect: 1.25, w: 180 },
  { kind: "heart", label: "Heart", group: "Icons", aspect: 0.92, w: 200 },
  { kind: "check", label: "Tick badge", group: "Icons", aspect: 1, w: 180 },
  // Badges
  { kind: "sticker", label: "Burst sticker", group: "Badges", aspect: 1, w: 300, text: "NEW", text2: "SIGNING", labels: ["Big text", "Small text"], color2: true },
  { kind: "pill", label: "Pill", group: "Badges", aspect: 0.28, w: 280, text: "LIVE", labels: ["Text"] },
  { kind: "ribbon", label: "Ribbon", group: "Badges", aspect: 0.2, w: 620, text: "MATCH DAY", labels: ["Text"] },
  { kind: "seal", label: "Round seal", group: "Badges", aspect: 1, w: 260, text: "NEW", text2: "SIGNING", labels: ["Big text", "Small text"] },
  { kind: "tag", label: "Price tag", group: "Badges", aspect: 0.42, w: 300, text: "K50", text2: "TICKET", labels: ["Price", "Label"], color2: true },
  { kind: "bubble", label: "Speech bubble", group: "Badges", aspect: 0.6, w: 420, text: "WHAT A GOAL!", labels: ["Words"] },
  { kind: "frame", label: "Corner frame", group: "Badges", aspect: 0.7, w: 700 },
  { kind: "arrow", label: "Arrow", group: "Badges", aspect: 0.4, w: 260 },
];
export const elementDef = (k: string) => ELEMENTS.find((e) => e.kind === k);
export type DesignElement = {
  id: string; kind: ElementKind;
  /** Centre, in thousandths of the picture's width and height. */
  x: number; y: number;
  /** Width in thousandths of the picture's width. */
  w: number; rot: number; color: string; color2: string; a: number;
  text: string; text2: string; text3: string;
  font: FontId; style: TextStyle; tracking: number;
  /** Picture layers: a stored png. */
  img: string;
  flip: boolean; blend: Blend; hide: boolean; lock: boolean; behind: boolean;
  /** Picture adjustments: brightness, contrast and colour (0 to 2, 1 = as is), blur 0 to 1. */
  bright: number; contrast: number; sat: number; blur: number;
  /** A soft shadow under the element, 0 to 1. */
  shadow: number;
  /** Text: left, centre or right; line height; slanted. */
  align: "left" | "center" | "right"; lineHeight: number; italic: boolean;
  /** Shapes: fade from the colour to the second colour; an outline; corner roundness (boxes). */
  grad: boolean; gradAngle: number; stroke: number; strokeColor: string; radius: number;
  /** Pictures: a one-click look, a crop (fractions cut from each side) and a shape to cut the picture to. */
  filter: PictureFilter; crop: { l: number; t: number; r: number; b: number }; mask: PictureMask;
};
export type PictureFilter = "none" | "bw" | "warm" | "cool" | "vivid" | "fade" | "duotone";
export const PICTURE_FILTERS: { id: PictureFilter; label: string }[] = [{ id: "none", label: "Original" }, { id: "bw", label: "Black and white" }, { id: "warm", label: "Warm" }, { id: "cool", label: "Cool" }, { id: "vivid", label: "Vivid" }, { id: "fade", label: "Faded" }, { id: "duotone", label: "Team colours" }];
export type PictureMask = "none" | "circle" | "rounded" | "hexagon" | "diamond" | "star" | "shield";
export const PICTURE_MASKS: { id: PictureMask; label: string }[] = [{ id: "none", label: "None" }, { id: "rounded", label: "Rounded" }, { id: "circle", label: "Circle" }, { id: "hexagon", label: "Hexagon" }, { id: "diamond", label: "Diamond" }, { id: "star", label: "Star" }, { id: "shield", label: "Shield" }];
export const MAX_ELEMENTS = 40;
/** A fresh element of a library entry, coloured from the design's palette. */
export function newElement(def: ElementDef, primary: string, secondary: string, id = Math.random().toString(36).slice(2, 8)): DesignElement {
  let color = primary, color2 = "#101010";
  const st = def.textStyle;
  if (st === "sticker" || st === "tiles") color2 = "#ffffff";
  else if (st === "flap") { color = "#ffffff"; color2 = "#1b1e26"; }
  else if (st === "chrome") { color = "#c8d2e0"; color2 = "#1a1a1a"; }
  else if (st === "retro") color2 = toHex(mix(rgb(primary), [0, 0, 0], 0.55));
  else if (st === "gradient") color2 = secondary;
  else if (st === "outline" || st === "plain") color = "#ffffff";
  else if (["score", "versus", "playercard", "ticket", "countdown", "lower", "panel"].includes(def.kind)) color2 = secondary;
  else if (def.kind === "ball") { color = "#ffffff"; color2 = "#111111"; }
  else if (def.kind === "check") color2 = "#ffffff";
  return {
    id, kind: def.kind, x: 500, y: 500, w: def.w, rot: 0, color, color2, a: 1, text: def.text ?? "", text2: def.text2 ?? "", text3: def.text3 ?? "",
    font: "anton", style: st ?? "plain", tracking: st === "tiles" || st === "flap" ? 0 : 0.02, img: "", flip: false, blend: "normal", hide: false, lock: false, behind: false,
    bright: 1, contrast: 1, sat: 1, blur: 0, shadow: def.kind === "text" ? 0.4 : 0.5,
    align: "center", lineHeight: 1.05, italic: false, grad: false, gradAngle: 90, stroke: 0, strokeColor: "#ffffff", radius: 0.18,
    filter: "none", crop: { l: 0, t: 0, r: 0, b: 0 }, mask: "none",
  };
}
const FONT_IDS = FONTS.map((f) => f.id) as string[];
const STYLE_IDS = TEXT_STYLES.map((t) => t.id) as string[];
const IMG = /^[0-9a-f-]{36}\.png$/;
function normElements(raw: unknown): DesignElement[] {
  if (!Array.isArray(raw)) return [];
  const out: DesignElement[] = [];
  const str = (v: unknown, d: string, n = 60) => (typeof v === "string" ? v.slice(0, n) : d);
  const hex = (v: unknown, d: string) => (typeof v === "string" && HEX.test(v) ? v : d);
  for (const r of raw.slice(0, MAX_ELEMENTS)) {
    const o = (r && typeof r === "object" ? r : {}) as Record<string, unknown>, d = elementDef(String(o.kind)) ?? (o.kind === "image" ? { kind: "image" as const, label: "Picture", group: "Shapes" as const, aspect: 1, w: 400 } : null);
    if (!d) continue;
    const img = typeof o.img === "string" && IMG.test(o.img) ? o.img : "";
    if (d.kind === "image" && !img) continue;
    out.push({
      id: typeof o.id === "string" && /^[a-z0-9]{4,12}$/.test(o.id) ? o.id : Math.random().toString(36).slice(2, 8),
      kind: d.kind, x: clamp(o.x, -200, 1200, 500), y: clamp(o.y, -200, 1200, 500), w: clamp(o.w, 20, 2400, d.w), rot: clamp(o.rot, -180, 180, 0),
      color: hex(o.color, "#ffffff"), color2: hex(o.color2, "#101010"), a: clamp(o.a, 0.05, 1, 1),
      text: str(o.text, ("text" in d && d.text) || "", d.kind === "text" ? 120 : 60), text2: str(o.text2, ("text2" in d && d.text2) || ""), text3: str(o.text3, ("text3" in d && d.text3) || ""),
      font: (FONT_IDS.includes(String(o.font)) ? o.font : "anton") as FontId,
      style: (STYLE_IDS.includes(String(o.style)) ? o.style : ("textStyle" in d && d.textStyle) || "plain") as TextStyle,
      tracking: clamp(o.tracking, -0.1, 0.6, 0.02), img, flip: o.flip === true,
      blend: ((BLENDS as readonly string[]).includes(String(o.blend)) ? o.blend : "normal") as Blend, hide: o.hide === true, lock: o.lock === true, behind: o.behind === true,
      bright: clamp(o.bright, 0.2, 2, 1), contrast: clamp(o.contrast, 0.2, 2, 1), sat: clamp(o.sat, 0, 2, 1), blur: clamp(o.blur, 0, 1, 0), shadow: clamp(o.shadow, 0, 1, d.kind === "text" || d.kind === "image" ? 0 : 0.5),
      align: (["left", "center", "right"].includes(String(o.align)) ? o.align : "center") as DesignElement["align"], lineHeight: clamp(o.lineHeight, 0.7, 2, 1.05), italic: o.italic === true,
      grad: o.grad === true, gradAngle: clamp(o.gradAngle, 0, 360, 90), stroke: clamp(o.stroke, 0, 1, 0), strokeColor: hex(o.strokeColor, "#ffffff"), radius: clamp(o.radius, 0, 1, 0.18),
      filter: (PICTURE_FILTERS.some((f) => f.id === o.filter) ? o.filter : "none") as PictureFilter, mask: (PICTURE_MASKS.some((m) => m.id === o.mask) ? o.mask : "none") as PictureMask,
      crop: ((c) => ({ l: clamp(c.l, 0, 0.45, 0), t: clamp(c.t, 0, 0.45, 0), r: clamp(c.r, 0, 0.45, 0), b: clamp(c.b, 0, 0.45, 0) }))((o.crop && typeof o.crop === "object" ? o.crop : {}) as Record<string, unknown>),
    });
  }
  return out;
}

export type Background = { mode: "template" | "solid" | "gradient" | "photo"; color: string; color2: string; angle: number; key: string; dim: number };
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
  /** The backdrop: the template's own look, a colour, a gradient or a picture (with a darkening veil). */
  bg: Background;
  /** Words typed into fields the current template does not have, kept so switching templates never loses them. */
  memo: Record<string, string>;
  /** Text, cards, shapes, icons, badges and pictures placed over the design, bottom first. */
  elements: DesignElement[];
};

const HEX = /^#[0-9a-f]{6}$/i;
const KEY = /^[0-9a-f-]{36}\.png$/;
const clamp = (n: unknown, lo: number, hi: number, d: number) => (typeof n === "number" && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d);
const photo = (p: unknown): PhotoPlacement => {
  const o = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
  const k = typeof o.key === "string" && (KEY.test(o.key) || /^sample-[12]$/.test(o.key)) ? o.key : "";
  return {
    key: k, dx: clamp(o.dx, -600, 600, 0), dy: clamp(o.dy, -600, 600, 0), scale: clamp(o.scale, 0.3, 2.6, 1), flip: o.flip === true,
    bright: clamp(o.bright, 0.5, 1.6, 1), contrast: clamp(o.contrast, 0.5, 1.6, 1), sat: clamp(o.sat, 0, 2, 1), edge: clamp(o.edge, -1, 1, 0), soft: clamp(o.soft, 0, 1, 0),
    src: typeof o.src === "string" && /^[0-9a-f-]{36}\.(png|jpg|webp)$/.test(o.src) ? o.src : "",
  };
};

/** Fills in anything missing and drops anything unsafe, so a stored or client-sent spec can always be rendered. */
export function normalizeSpec(raw: unknown): GraphicSpec {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const t = templateById(String(o.template)) ?? templateById(DEFAULT_TEMPLATE)!;
  const fmt = FORMATS.find((f) => f.id === o.format)?.id ?? "post";
  const text: Record<string, string> = {};
  const given = (o.text && typeof o.text === "object" ? o.text : {}) as Record<string, unknown>;
  for (const f of t.fields) text[f.key] = typeof given[f.key] === "string" ? String(given[f.key]).slice(0, f.max) : t.sample[f.key];
  const memo: Record<string, string> = {};
  const mraw = (o.memo && typeof o.memo === "object" ? o.memo : {}) as Record<string, unknown>;
  for (const k of Object.keys({ ...mraw, ...given }).slice(0, 24)) { const v = given[k] ?? mraw[k]; if (/^[a-z0-9]{1,12}$/.test(k) && typeof v === "string") memo[k] = v.slice(0, 60); }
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
    memo, elements: normElements(o.elements),
    bg: ((b) => ({ mode: (["template", "solid", "gradient", "photo"].includes(String(b.mode)) ? b.mode : "template") as Background["mode"], color: typeof b.color === "string" && HEX.test(b.color) ? b.color : "#10131c", color2: typeof b.color2 === "string" && HEX.test(b.color2) ? b.color2 : t.colors[1], angle: clamp(b.angle, 0, 360, 180), key: typeof b.key === "string" && /^[0-9a-f-]{36}\.png$/.test(b.key) ? b.key : "", dim: clamp(b.dim, 0, 0.9, 0.35) }))((o.bg && typeof o.bg === "object" ? o.bg : {}) as Record<string, unknown>),
  };
}

export function defaultSpec(templateId: string, format: FormatId = "post", club?: { name?: string; accent?: string | null }): GraphicSpec {
  const t = templateById(templateId) ?? templateById(DEFAULT_TEMPLATE)!;
  const text = { ...t.sample };
  if (club?.name && "club" in text) text.club = club.name.toUpperCase().slice(0, 30);
  return normalizeSpec({ template: t.id, format, text, colors: { primary: club?.accent && HEX.test(club.accent) ? club.accent : t.colors[0], secondary: t.colors[1] } });
}

export const MAX_SPEC_BYTES = 40 * 1024;
export function specProblem(raw: unknown): string | null {
  try { if (JSON.stringify(raw).length > MAX_SPEC_BYTES) return "That design is too large."; } catch { return "That design could not be read."; }
  if (!raw || typeof raw !== "object") return "That design could not be read.";
  return null;
}

/* ---------------------------------------------------------------- colour maths (shared by the compositor and the page) */
export const rgb = (hex: string): [number, number, number] => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const toHex = (c: number[]) => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
export const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
