/**
 * The club website builder's document: a theme, a header and footer, and pages made of sections.
 * Pure (no server imports) so the editor, the live preview, the public site and the tests all share it.
 * Everything that reaches the database or the public page goes through normalizeDoc, which only keeps what the
 * section catalogue below allows, so an edited or hostile document can never put scripts, odd links or huge data on a page.
 */

export const MAX_PAGES = 12, MAX_SECTIONS = 40, MAX_DOC_BYTES = 200 * 1024, MAX_ITEMS = 12;

export type FontId = "inter" | "geist" | "display" | "serif" | "wide" | "tech" | "oswald" | "montserrat" | "poppins" | "grotesk" | "bebas" | "lora" | "anton";
export const FONTS: { id: FontId; label: string; css: string; display?: boolean }[] = [
  { id: "inter", label: "Inter (clean)", css: "var(--font-inter), system-ui, sans-serif" },
  { id: "geist", label: "Geist (modern)", css: "var(--font-geist-sans), system-ui, sans-serif" },
  { id: "montserrat", label: "Montserrat", css: "var(--font-montserrat), system-ui, sans-serif" },
  { id: "poppins", label: "Poppins (friendly)", css: "var(--font-poppins), system-ui, sans-serif" },
  { id: "grotesk", label: "Space Grotesk", css: "var(--font-grotesk), system-ui, sans-serif" },
  { id: "serif", label: "Playfair (classic)", css: "var(--font-serif), Georgia, serif", display: true },
  { id: "lora", label: "Lora (editorial)", css: "var(--font-lora), Georgia, serif" },
  { id: "display", label: "Barlow Condensed (sport)", css: "var(--font-display), 'Arial Narrow', sans-serif", display: true },
  { id: "oswald", label: "Oswald (tall)", css: "var(--font-oswald), 'Arial Narrow', sans-serif", display: true },
  { id: "bebas", label: "Bebas Neue (poster)", css: "var(--font-bebas), Impact, sans-serif", display: true },
  { id: "anton", label: "Anton (heavy)", css: "var(--font-anton), Impact, sans-serif", display: true },
  { id: "wide", label: "Archivo (wide)", css: "var(--font-wide), system-ui, sans-serif", display: true },
  { id: "tech", label: "Unbounded (tech)", css: "var(--font-tech), system-ui, sans-serif", display: true },
];
const FONT_IDS = FONTS.map((f) => f.id);
export const fontCss = (id: FontId) => (FONTS.find((f) => f.id === id) ?? FONTS[0]).css;

export type Theme = {
  mode: "dark" | "light" | "accent"; accent: string; ground: string; heading: FontId; body: FontId;
  headingCase: "normal" | "upper"; radius: "sharp" | "soft" | "round"; button: "solid" | "outline" | "pill";
  header: "solid" | "overlay" | "centered"; spacing: "tight" | "normal" | "airy";
};
export type Link = { label: string; to: string };
export type SectionStyle = {
  bg: "default" | "alt" | "accent" | "dark" | "light" | "custom"; color: string; pad: "s" | "m" | "l" | "xl";
  width: "narrow" | "normal" | "wide" | "full"; align: "left" | "center" | "right"; hide: boolean;
};
export type Section = { id: string; type: SectionType; props: Record<string, unknown>; style: SectionStyle };
export type Page = { id: string; slug: string; title: string; seoTitle: string; seoDescription: string; sections: Section[] };
export type SiteDoc = {
  v: 1; theme: Theme; nav: Link[]; cta: Link | null;
  footer: { text: string; newsletter: boolean; socials: boolean; columns: { title: string; links: Link[] }[] };
  pages: Page[];
};

/* ---------------------------------------------------------------- the section catalogue */

export type FieldKind = "text" | "area" | "image" | "images" | "select" | "number" | "bool" | "link" | "color" | "items" | "video";
export type FieldDef = {
  key: string; label: string; kind: FieldKind; options?: [string, string][]; min?: number; max?: number; step?: number; hint?: string;
  maxLen?: number; items?: FieldDef[]; itemLabel?: string; maxItems?: number; inline?: boolean;
};
export type SectionType =
  | "hero" | "text" | "split" | "gallery" | "cards" | "stats" | "quote" | "faq" | "cta" | "video" | "contact" | "newsletter" | "spacer"
  | "news" | "fixtures" | "results" | "team" | "shop" | "events" | "donate" | "sponsors" | "countdown";
export type SectionDef = { type: SectionType; label: string; group: "Start" | "Content" | "Club data" | "Action"; blurb: string; fields: FieldDef[]; defaults: Record<string, unknown>; data?: boolean };

const yesno: [string, string][] = [["yes", "Show"], ["no", "Hide"]];
const link = (key: string, label: string): FieldDef => ({ key, label, kind: "link", maxLen: 300 });

export const SECTIONS: SectionDef[] = [
  { type: "hero", label: "Hero banner", group: "Start", blurb: "Big photo or video with your headline and buttons.", fields: [
    { key: "title", label: "Headline", kind: "text", maxLen: 120 }, { key: "text", label: "Sub-heading", kind: "area", maxLen: 300 },
    { key: "image", label: "Background photo", kind: "image" }, { key: "video", label: "Background video (YouTube or MP4 link)", kind: "video", hint: "Plays muted behind the headline." },
    { key: "overlay", label: "Darken the photo", kind: "number", min: 0, max: 0.9, step: 0.05 },
    { key: "height", label: "Height", kind: "select", options: [["s", "Short"], ["m", "Medium"], ["l", "Tall"], ["full", "Full screen"]] },
    link("btn1Link", "Button 1 goes to"), { key: "btn1", label: "Button 1 text", kind: "text", maxLen: 30 },
    link("btn2Link", "Button 2 goes to"), { key: "btn2", label: "Button 2 text", kind: "text", maxLen: 30 },
    { key: "showLogo", label: "Show the club crest", kind: "bool" },
  ], defaults: { title: "Welcome to the club", text: "Fixtures, tickets, news and the shop, all in one place.", image: "", video: "", overlay: 0.45, height: "l", btn1: "Get tickets", btn1Link: "/tickets", btn2: "Latest news", btn2Link: "/news", showLogo: false } },
  { type: "text", label: "Text", group: "Content", blurb: "A heading and paragraphs.", fields: [
    { key: "kicker", label: "Small label above", kind: "text", maxLen: 40 }, { key: "title", label: "Heading", kind: "text", maxLen: 120 },
    { key: "body", label: "Text", kind: "area", maxLen: 4000, hint: "A blank line starts a new paragraph." }, link("btnLink", "Button goes to"), { key: "btn", label: "Button text", kind: "text", maxLen: 30 },
  ], defaults: { kicker: "", title: "Our story", body: "Tell fans who you are, where you play and what you stand for.", btn: "", btnLink: "" } },
  { type: "split", label: "Image and text", group: "Content", blurb: "A photo beside a story, left or right.", fields: [
    { key: "kicker", label: "Small label above", kind: "text", maxLen: 40 }, { key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "body", label: "Text", kind: "area", maxLen: 3000 },
    { key: "image", label: "Photo", kind: "image" }, { key: "side", label: "Photo on the", kind: "select", options: [["left", "Left"], ["right", "Right"]] },
    { key: "shape", label: "Photo shape", kind: "select", options: [["rect", "Rectangle"], ["round", "Rounded"], ["tall", "Tall"], ["circle", "Circle"]] },
    link("btnLink", "Button goes to"), { key: "btn", label: "Button text", kind: "text", maxLen: 30 },
  ], defaults: { kicker: "About us", title: "More than a club", body: "Say what makes your club special: the history, the community, the next generation.", image: "", side: "right", shape: "rounded", btn: "", btnLink: "" } },
  { type: "gallery", label: "Photo gallery", group: "Content", blurb: "A grid of your photos.", fields: [
    { key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "images", label: "Photos", kind: "images", maxItems: 24 },
    { key: "columns", label: "Columns", kind: "select", options: [["2", "2"], ["3", "3"], ["4", "4"]] }, { key: "gap", label: "Gap", kind: "select", options: [["0", "None"], ["s", "Small"], ["m", "Medium"]] },
  ], defaults: { title: "Gallery", images: [], columns: "3", gap: "s" } },
  { type: "cards", label: "Feature cards", group: "Content", blurb: "Three or four cards: programmes, teams, values.", fields: [
    { key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "text", label: "Intro", kind: "area", maxLen: 400 },
    { key: "columns", label: "Columns", kind: "select", options: [["2", "2"], ["3", "3"], ["4", "4"]] },
    { key: "items", label: "Cards", kind: "items", itemLabel: "Card", maxItems: 8, items: [
      { key: "image", label: "Photo", kind: "image" }, { key: "title", label: "Title", kind: "text", maxLen: 80 }, { key: "text", label: "Text", kind: "area", maxLen: 300 }, link("to", "Goes to") ] },
  ], defaults: { title: "What we offer", text: "", columns: "3", items: [{ image: "", title: "Youth academy", text: "Coaching for every age, on and off the pitch.", to: "" }, { image: "", title: "Women's team", text: "Competing and growing every season.", to: "" }, { image: "", title: "Community days", text: "Open training and fan events all year.", to: "/events" }] } },
  { type: "stats", label: "Numbers", group: "Content", blurb: "Big figures: titles, players, years.", fields: [
    { key: "title", label: "Heading", kind: "text", maxLen: 120 },
    { key: "items", label: "Numbers", kind: "items", itemLabel: "Number", maxItems: 6, items: [{ key: "value", label: "Number", kind: "text", maxLen: 12 }, { key: "label", label: "Label", kind: "text", maxLen: 40 }] },
  ], defaults: { title: "", items: [{ value: "1998", label: "Founded" }, { value: "42", label: "Players" }, { value: "7", label: "Titles" }, { value: "5k", label: "Fans" }] } },
  { type: "quote", label: "Quote", group: "Content", blurb: "A line from a captain, coach or fan.", fields: [{ key: "text", label: "Quote", kind: "area", maxLen: 400 }, { key: "by", label: "Who said it", kind: "text", maxLen: 60 }, { key: "image", label: "Photo", kind: "image" }],
    defaults: { text: "We play for the badge and for everyone who stands behind it.", by: "The captain", image: "" } },
  { type: "faq", label: "Questions and answers", group: "Content", blurb: "Answers fans ask often.", fields: [
    { key: "title", label: "Heading", kind: "text", maxLen: 120 },
    { key: "items", label: "Questions", kind: "items", itemLabel: "Question", maxItems: 12, items: [{ key: "q", label: "Question", kind: "text", maxLen: 140 }, { key: "a", label: "Answer", kind: "area", maxLen: 600 }] },
  ], defaults: { title: "Good to know", items: [{ q: "Where do we play?", a: "Our home ground. Directions are on the contact page." }, { q: "How do I join?", a: "Come to an open training day, or message us." }] } },
  { type: "video", label: "Video", group: "Content", blurb: "A YouTube video or your own clip.", fields: [{ key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "url", label: "Video link", kind: "video", hint: "A YouTube, Vimeo or MP4 link." }],
    defaults: { title: "Match highlights", url: "" } },
  { type: "contact", label: "Contact", group: "Action", blurb: "Address, phone, email and your social links.", fields: [
    { key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "text", label: "Text", kind: "area", maxLen: 400 }, { key: "mapLink", label: "Map link", kind: "link", hint: "Paste a Google Maps link." },
    { key: "form", label: "Contact form", kind: "select", options: yesno },
  ], defaults: { title: "Find us", text: "Come and watch a match, or get in touch.", mapLink: "", form: "yes" } },
  { type: "newsletter", label: "Email sign-up", group: "Action", blurb: "Fans join your mailing list.", fields: [{ key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "text", label: "Text", kind: "area", maxLen: 300 }], defaults: { title: "Never miss a match", text: "Get fixtures, news and offers by email." } },
  { type: "cta", label: "Call to action", group: "Action", blurb: "A bold banner with one button.", fields: [{ key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "text", label: "Text", kind: "area", maxLen: 300 }, { key: "btn", label: "Button text", kind: "text", maxLen: 30 }, link("btnLink", "Button goes to")],
    defaults: { title: "Back the club", text: "Your support keeps the team on the pitch.", btn: "Support us", btnLink: "/support" } },
  { type: "spacer", label: "Spacer and line", group: "Content", blurb: "Breathing room or a thin divider.", fields: [{ key: "size", label: "Height", kind: "select", options: [["s", "Small"], ["m", "Medium"], ["l", "Large"]] }, { key: "line", label: "Line", kind: "select", options: [["no", "No line"], ["yes", "Show a line"]] }], defaults: { size: "m", line: "no" } },
  { type: "news", label: "Latest news", group: "Club data", data: true, blurb: "Your newest stories, automatically.", fields: [
    { key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "count", label: "How many", kind: "number", min: 1, max: 12, step: 1 },
    { key: "layout", label: "Layout", kind: "select", options: [["grid", "Grid"], ["feature", "One big, rest small"], ["list", "List"]] },
  ], defaults: { title: "Latest news", count: 4, layout: "grid" } },
  { type: "fixtures", label: "Fixtures and tickets", group: "Club data", data: true, blurb: "Upcoming matches with ticket buttons.", fields: [{ key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "count", label: "How many", kind: "number", min: 1, max: 9, step: 1 }], defaults: { title: "Fixtures and tickets", count: 3 } },
  { type: "results", label: "Results", group: "Club data", data: true, blurb: "Recent scores.", fields: [{ key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "count", label: "How many", kind: "number", min: 1, max: 12, step: 1 }], defaults: { title: "Results", count: 6 } },
  { type: "team", label: "The squad", group: "Club data", data: true, blurb: "Player cards from your squad.", fields: [{ key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "count", label: "How many", kind: "number", min: 1, max: 24, step: 1 }], defaults: { title: "The team", count: 5 } },
  { type: "shop", label: "Shop", group: "Club data", data: true, blurb: "Products from your club shop.", fields: [{ key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "count", label: "How many", kind: "number", min: 1, max: 12, step: 1 }], defaults: { title: "Club shop", count: 4 } },
  { type: "events", label: "Club events", group: "Club data", data: true, blurb: "Training days, fan days and socials people can RSVP to.", fields: [{ key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "count", label: "How many", kind: "number", min: 1, max: 9, step: 1 }], defaults: { title: "Upcoming events", count: 3 } },
  { type: "donate", label: "Support the club", group: "Club data", data: true, blurb: "Your current donation campaign.", fields: [{ key: "title", label: "Heading (optional)", kind: "text", maxLen: 120 }], defaults: { title: "" } },
  { type: "sponsors", label: "Sponsor logos", group: "Club data", data: true, blurb: "Your partners' logos.", fields: [{ key: "title", label: "Heading", kind: "text", maxLen: 120 }], defaults: { title: "Our partners" } },
  { type: "countdown", label: "Next match countdown", group: "Club data", data: true, blurb: "Days, hours and minutes to kick-off.", fields: [{ key: "title", label: "Heading", kind: "text", maxLen: 120 }], defaults: { title: "Next match" } },
];
export const sectionDef = (t: string) => SECTIONS.find((s) => s.type === t);

/* ---------------------------------------------------------------- defaults */

const HEX = /^#[0-9a-f]{6}$/i;
const IMG = /^[0-9a-f-]{36}\.(jpg|png|webp)$/i;
const id8 = () => Math.random().toString(36).slice(2, 10);
const DEFAULT_STYLE: SectionStyle = { bg: "default", color: "#111111", pad: "m", width: "normal", align: "left", hide: false };
export const defaultTheme = (accent = "#c9f53b"): Theme => ({ mode: "dark", accent, ground: "", heading: "display", body: "inter", headingCase: "upper", radius: "soft", button: "solid", header: "solid", spacing: "normal" });

export function newSection(type: SectionType, id = id8()): Section {
  const d = sectionDef(type)!;
  return { id, type, props: structuredClone(d.defaults), style: { ...DEFAULT_STYLE, ...(type === "hero" ? { pad: "s" as const, width: "full" as const, align: "center" as const } : type === "cta" ? { bg: "accent" as const, align: "center" as const } : {}) } };
}
export const blankPage = (slug: string, title: string): Page => ({ id: id8(), slug, title, seoTitle: "", seoDescription: "", sections: [] });
const sec = (type: SectionType, props: Record<string, unknown> = {}, style: Partial<SectionStyle> = {}): Section => { const s = newSection(type); return { ...s, props: { ...s.props, ...props }, style: { ...s.style, ...style } }; };

const CORE_NAV: Link[] = [{ label: "Home", to: "/" }, { label: "News", to: "/news" }, { label: "Events", to: "/events" }, { label: "Team", to: "/team" }, { label: "Tickets", to: "/tickets" }, { label: "Shop", to: "/shop" }, { label: "Contact", to: "/contact" }];
const baseFooter = (): SiteDoc["footer"] => ({ text: "", newsletter: true, socials: true, columns: [{ title: "Club", links: [{ label: "News", to: "/news" }, { label: "The team", to: "/team" }, { label: "Contact", to: "/contact" }] }, { title: "Fans", links: [{ label: "Tickets", to: "/tickets" }, { label: "Events", to: "/events" }, { label: "Club shop", to: "/shop" }, { label: "Support us", to: "/support" }] }] });

export const STARTERS = [
  { id: "stadium", name: "Stadium", blurb: "Dark, bold, full-screen hero and big type." },
  { id: "editorial", name: "Editorial", blurb: "Light, airy, magazine-style with large photos." },
  { id: "fanhub", name: "Fan hub", blurb: "Club colour ground, news mosaic and next-match focus." },
  { id: "minimal", name: "Minimal", blurb: "A quiet one-page site: story, fixtures, contact." },
] as const;
export type StarterId = (typeof STARTERS)[number]["id"];

/** A complete, good-looking site for a club to start from. */
export function starterDoc(kind: StarterId, club: { name: string; accent: string; tagline?: string | null }): SiteDoc {
  const t = defaultTheme(club.accent), tag = club.tagline || `Welcome to ${club.name}`;
  const doc: SiteDoc = { v: 1, theme: t, nav: CORE_NAV, cta: { label: "Get tickets", to: "/tickets" }, footer: baseFooter(), pages: [] };
  const home = blankPage("home", "Home");
  if (kind === "stadium") home.sections = [sec("hero", { title: club.name, text: tag, height: "full", btn1: "Get tickets", btn2: "Shop" }, { bg: "dark" }), sec("fixtures"), sec("news", { layout: "feature", count: 4 }, { bg: "alt" }), sec("team"), sec("results", {}, { bg: "alt" }), sec("shop"), sec("cta", { title: `Back ${club.name}`, text: "Every donation, ticket and shirt keeps the club on the pitch.", btn: "Support us" }), sec("sponsors")];
  if (kind === "editorial") { doc.theme = { ...t, mode: "light", heading: "serif", headingCase: "normal", radius: "soft", header: "solid", spacing: "airy" }; home.sections = [sec("hero", { title: club.name, text: tag, height: "l", overlay: 0.35 }), sec("split", { kicker: "The club", title: "Our story", side: "left" }), sec("news", { layout: "grid" }), sec("gallery", { title: "Matchday" }), sec("fixtures", {}, { bg: "alt" }), sec("events"), sec("newsletter"), sec("sponsors")]; }
  if (kind === "fanhub") { doc.theme = { ...t, mode: "accent", heading: "oswald", header: "centered" }; home.sections = [sec("countdown"), sec("news", { layout: "feature", count: 5 }), sec("results"), sec("fixtures", {}, { bg: "alt" }), sec("events"), sec("team"), sec("shop"), sec("donate"), sec("sponsors")]; }
  if (kind === "minimal") { doc.theme = { ...t, mode: "light", heading: "grotesk", headingCase: "normal", radius: "round", button: "pill", header: "centered", spacing: "airy" }; home.sections = [sec("hero", { title: club.name, text: tag, height: "m", overlay: 0.25, btn2: "" }), sec("text", { title: "About us", body: "" }, { width: "narrow", align: "center" }), sec("fixtures"), sec("contact")]; }
  doc.pages = [home];
  return doc;
}

/* ---------------------------------------------------------------- sanitising */

const str = (v: unknown, max: number, fallback = "") => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, max) : fallback);
const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : fallback);
const num = (v: unknown, min: number, max: number, fallback: number) => { const n = typeof v === "number" ? v : Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback; };
const hex = (v: unknown, fallback: string) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : fallback);
const bool = (v: unknown, fallback = false) => (typeof v === "boolean" ? v : fallback);

/** Links stay on the club's own site (/news, /p/about) or go to https/mailto/tel: never javascript: or data:. */
export function safeLink(v: unknown, max = 300): string {
  const s = str(v, max).trim();
  if (!s) return "";
  if (s.startsWith("/") && !s.startsWith("//")) return s.replace(/[\s<>"']/g, "");
  if (/^(https:\/\/|http:\/\/|mailto:|tel:)/i.test(s)) return s.replace(/[\s<>"']/g, "");
  if (s.startsWith("#")) return s.replace(/[^#\w-]/g, "");
  return "";
}
/** Where a video can come from: YouTube, Vimeo, or a plain video file. */
export function videoEmbed(url: string): { kind: "youtube" | "vimeo" | "file"; src: string } | null {
  const u = safeLink(url, 400);
  if (!/^https?:/i.test(u)) return null;
  const yt = u.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/i);
  if (yt) return { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${yt[1]}` };
  const vm = u.match(/vimeo\.com\/(?:video\/)?(\d{6,12})/i);
  if (vm) return { kind: "vimeo", src: `https://player.vimeo.com/video/${vm[1]}` };
  if (/\.(mp4|webm)(\?|$)/i.test(u)) return { kind: "file", src: u };
  return null;
}

function field(f: FieldDef, v: unknown, fallback: unknown): unknown {
  switch (f.kind) {
    case "text": return str(v, f.maxLen ?? 200, typeof fallback === "string" ? fallback : "");
    case "area": return str(v, f.maxLen ?? 2000, typeof fallback === "string" ? fallback : "");
    case "image": return typeof v === "string" && IMG.test(v) ? v : "";
    case "images": return Array.isArray(v) ? v.filter((k) => typeof k === "string" && IMG.test(k)).slice(0, f.maxItems ?? 24) : [];
    case "select": return oneOf(v, (f.options ?? []).map((o) => o[0]), String((f.options ?? [["", ""]])[0][0]));
    case "number": return num(v, f.min ?? 0, f.max ?? 100, typeof fallback === "number" ? fallback : f.min ?? 0);
    case "bool": return bool(v, fallback === true);
    case "link": return safeLink(v, f.maxLen ?? 300);
    case "video": return typeof v === "string" && (v === "" || videoEmbed(v)) ? str(v, 400) : "";
    case "color": return hex(v, typeof fallback === "string" ? fallback : "#000000");
    case "items": {
      if (!Array.isArray(v)) return [];
      return v.slice(0, f.maxItems ?? MAX_ITEMS).map((it) => { const o = (it && typeof it === "object" ? it : {}) as Record<string, unknown>; return Object.fromEntries((f.items ?? []).map((sub) => [sub.key, field(sub, o[sub.key], "")])); });
    }
  }
}

function normSection(raw: unknown): Section | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>, def = sectionDef(String(o.type));
  if (!def) return null;
  const p = (o.props && typeof o.props === "object" ? o.props : {}) as Record<string, unknown>;
  const props = Object.fromEntries(def.fields.map((f) => [f.key, field(f, p[f.key], def.defaults[f.key])]));
  const s = (o.style && typeof o.style === "object" ? o.style : {}) as Record<string, unknown>;
  const style: SectionStyle = {
    bg: oneOf(s.bg, ["default", "alt", "accent", "dark", "light", "custom"] as const, "default"), color: hex(s.color, "#111111"),
    pad: oneOf(s.pad, ["s", "m", "l", "xl"] as const, "m"), width: oneOf(s.width, ["narrow", "normal", "wide", "full"] as const, "normal"),
    align: oneOf(s.align, ["left", "center", "right"] as const, "left"), hide: s.hide === true,
  };
  return { id: /^[\w-]{3,16}$/.test(String(o.id)) ? String(o.id) : id8(), type: def.type, props, style };
}

const slugOf = (v: unknown) => str(v, 40).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
const normLink = (v: unknown): Link | null => { const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>; const to = safeLink(o.to); const label = str(o.label, 30).trim(); return to && label ? { label, to } : null; };

export function normalizeDoc(input: unknown): SiteDoc {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const t = (o.theme && typeof o.theme === "object" ? o.theme : {}) as Record<string, unknown>, d = defaultTheme();
  const theme: Theme = {
    mode: oneOf(t.mode, ["dark", "light", "accent"] as const, d.mode), accent: hex(t.accent, d.accent), ground: t.ground === "" ? "" : hex(t.ground, ""),
    heading: oneOf(t.heading, FONT_IDS, d.heading), body: oneOf(t.body, FONT_IDS, d.body), headingCase: oneOf(t.headingCase, ["normal", "upper"] as const, d.headingCase),
    radius: oneOf(t.radius, ["sharp", "soft", "round"] as const, d.radius), button: oneOf(t.button, ["solid", "outline", "pill"] as const, d.button),
    header: oneOf(t.header, ["solid", "overlay", "centered"] as const, d.header), spacing: oneOf(t.spacing, ["tight", "normal", "airy"] as const, d.spacing),
  };
  const nav = (Array.isArray(o.nav) ? o.nav : []).map(normLink).filter((x): x is Link => !!x).slice(0, 10);
  const f = (o.footer && typeof o.footer === "object" ? o.footer : {}) as Record<string, unknown>;
  const footer: SiteDoc["footer"] = {
    text: str(f.text, 300), newsletter: bool(f.newsletter, true), socials: bool(f.socials, true),
    columns: (Array.isArray(f.columns) ? f.columns : []).slice(0, 3).map((c) => { const co = (c && typeof c === "object" ? c : {}) as Record<string, unknown>; return { title: str(co.title, 30), links: (Array.isArray(co.links) ? co.links : []).map(normLink).filter((x): x is Link => !!x).slice(0, 8) }; }),
  };
  const seen = new Set<string>();
  let pages: Page[] = (Array.isArray(o.pages) ? o.pages : []).slice(0, MAX_PAGES).map((p) => {
    const po = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
    let slug = slugOf(po.slug) || "page"; while (seen.has(slug)) slug += "-2"; seen.add(slug);
    return { id: /^[\w-]{3,16}$/.test(String(po.id)) ? String(po.id) : id8(), slug, title: str(po.title, 60).trim() || "Page", seoTitle: str(po.seoTitle, 70), seoDescription: str(po.seoDescription, 170), sections: (Array.isArray(po.sections) ? po.sections : []).map(normSection).filter((s): s is Section => !!s).slice(0, MAX_SECTIONS) };
  });
  if (!pages.some((p) => p.slug === "home")) pages = [{ ...blankPage("home", "Home") }, ...pages].slice(0, MAX_PAGES);
  const cta = normLink(o.cta);
  return { v: 1, theme, nav: nav.length ? nav : CORE_NAV, cta: o.cta === null ? null : cta, footer, pages };
}

export function docProblem(input: unknown): string | null {
  try { if (JSON.stringify(input).length > MAX_DOC_BYTES * 2) return "This page design is too big. Remove some sections or photos."; } catch { return "This design could not be read."; }
  return null;
}
export const docBytes = (d: SiteDoc) => JSON.stringify(d).length;
export const pagePath = (slug: string) => (slug === "home" ? "" : `/p/${slug}`);
/** Resolve a stored link to a real URL for this club. */
export const resolveLink = (clubSlug: string, to: string) => (to.startsWith("/") ? `/clubs/${clubSlug}${to === "/" ? "" : to}` : to);
