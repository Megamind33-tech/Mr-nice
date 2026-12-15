/**
 * The club website builder's document: a theme, a header and footer, and pages made of sections.
 * Pure (no server imports) so the editor, the live preview, the public site and the tests all share it.
 * Everything that reaches the database or the public page goes through normalizeDoc, which only keeps what the
 * section catalogue below allows, so an edited or hostile document can never put scripts, odd links or huge data on a page.
 */
import { isStockKey } from "./stock.ts";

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
  /** A second brand colour for gradients and glows ("" = derived from the main one). */
  accent2: string; track: "tight" | "normal" | "wide"; grain: boolean; motion: boolean;
};
export type Link = { label: string; to: string };
export type SectionStyle = {
  bg: "default" | "alt" | "accent" | "dark" | "light" | "custom"; color: string; pad: "s" | "m" | "l" | "xl";
  width: "narrow" | "normal" | "wide" | "full"; align: "left" | "center" | "right"; hide: boolean;
  /** Background photo, its darkening, and how far it drifts as you scroll (0 = still). */
  bgImage: string; bgOverlay: number; parallax: number;
  /** A gradient or glowing mesh behind the content. g1/g2 "" = the theme colours. */
  grad: "none" | "linear" | "radial" | "mesh"; g1: string; g2: string; gAngle: number;
  /** Exact space above and below in px; -1 = use `pad`. */
  padTop: number; padBottom: number;
  anim: "none" | "fade" | "rise" | "left" | "right" | "zoom" | "blur"; stagger: boolean;
  show: "all" | "desktop" | "mobile"; scale: number; minH: number; shape: "none" | "slant" | "curve" | "arc";
  anchor: string; grain: boolean; glow: boolean;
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
  | "marquee" | "bento" | "timeline" | "tiers" | "testimonials" | "story" | "features"
  | "roster" | "bench" | "fanwall" | "news" | "fixtures" | "results" | "team" | "shop" | "events" | "donate" | "sponsors" | "countdown";
export type SectionDef = { type: SectionType; label: string; group: "Start" | "Showcase" | "Content" | "Club data" | "Action"; blurb: string; fields: FieldDef[]; defaults: Record<string, unknown>; data?: boolean };

export const ICON_IDS = ["trophy", "users", "shield", "heart", "star", "zap", "target", "calendar", "map", "ticket", "shirt", "camera", "flag", "medal", "dumbbell", "handshake", "graduation", "globe"] as const;
const ICONS_OPT: [string, string][] = ICON_IDS.map((i) => [i, i[0].toUpperCase() + i.slice(1)]);
const yesno: [string, string][] = [["yes", "Show"], ["no", "Hide"]];
const link = (key: string, label: string): FieldDef => ({ key, label, kind: "link", maxLen: 300 });

export const SECTIONS: SectionDef[] = [
  { type: "hero", label: "Hero banner", group: "Start", blurb: "Big photo or video with your headline and buttons.", fields: [
    { key: "variant", label: "Layout", kind: "select", options: [["classic", "Classic"], ["cinematic", "Cinematic"], ["split", "Split"]] },
    { key: "kicker", label: "Small label above", kind: "text", maxLen: 40 },
    { key: "title", label: "Headline", kind: "text", maxLen: 120, hint: "Cinematic: a second line is drawn as outline type." }, { key: "text", label: "Sub-heading", kind: "area", maxLen: 300 },
    { key: "image", label: "Background photo", kind: "image" }, { key: "video", label: "Background video (YouTube or MP4 link)", kind: "video", hint: "Plays muted behind the headline." },
    { key: "overlay", label: "Darken the photo", kind: "number", min: 0, max: 0.9, step: 0.05 },
    { key: "height", label: "Height", kind: "select", options: [["s", "Short"], ["m", "Medium"], ["l", "Tall"], ["full", "Full screen"]] },
    link("btn1Link", "Button 1 goes to"), { key: "btn1", label: "Button 1 text", kind: "text", maxLen: 30 },
    link("btn2Link", "Button 2 goes to"), { key: "btn2", label: "Button 2 text", kind: "text", maxLen: 30 },
    { key: "ticker", label: "Scrolling strip (cinematic)", kind: "text", maxLen: 200, hint: "Words separated by commas, like: Fixtures, Tickets, Shop." },
    { key: "kenburns", label: "Slow zoom on the photo", kind: "bool" },
    { key: "showLogo", label: "Show the club crest", kind: "bool" },
  ], defaults: { variant: "classic", kicker: "", ticker: "", kenburns: false, title: "Welcome to the club", text: "Fixtures, tickets, news and the shop, all in one place.", image: "", video: "", overlay: 0.45, height: "l", btn1: "Get tickets", btn1Link: "/tickets", btn2: "Latest news", btn2Link: "/news", showLogo: false } },

  { type: "marquee", label: "Scrolling banner", group: "Showcase", blurb: "A big strip of words that scrolls forever.", fields: [
    { key: "items", label: "Words", kind: "items", itemLabel: "Word", maxItems: 12, items: [{ key: "text", label: "Text", kind: "text", maxLen: 40 }] },
    { key: "look", label: "Look", kind: "select", options: [["solid", "Solid"], ["outline", "Outline"], ["accent", "Club colour"]] },
    { key: "size", label: "Size", kind: "select", options: [["m", "Medium"], ["l", "Large"], ["xl", "Huge"]] },
    { key: "sep", label: "Between words", kind: "select", options: [["star", "Star"], ["dot", "Dot"], ["slash", "Slash"]] },
    { key: "speed", label: "Seconds per loop (slower = bigger)", kind: "number", min: 8, max: 90, step: 1 }, { key: "tilt", label: "Tilt the banner", kind: "bool" },
  ], defaults: { items: [{ text: "Matchday" }, { text: "Tickets" }, { text: "Join the club" }, { text: "Live now" }], look: "solid", size: "l", sep: "star", speed: 28, tilt: false } },
  { type: "bento", label: "Bento grid", group: "Showcase", blurb: "A mosaic of big and small tiles: photos, numbers, words.", fields: [
    { key: "kicker", label: "Small label above", kind: "text", maxLen: 40 }, { key: "title", label: "Heading", kind: "text", maxLen: 120 },
    { key: "items", label: "Tiles", kind: "items", itemLabel: "Tile", maxItems: 10, items: [
      { key: "size", label: "Size", kind: "select", options: [["s", "Small"], ["w", "Wide"], ["t", "Tall"], ["b", "Big"]] },
      { key: "kind", label: "Kind", kind: "select", options: [["image", "Photo"], ["stat", "Big number"], ["text", "Words"], ["accent", "Club colour"]] },
      { key: "image", label: "Photo", kind: "image" }, { key: "value", label: "Big number", kind: "text", maxLen: 12 }, { key: "title", label: "Title", kind: "text", maxLen: 60 }, { key: "text", label: "Text", kind: "area", maxLen: 200 }, link("to", "Goes to") ] },
  ], defaults: { kicker: "Why us", title: "Built different", items: [
    { size: "b", kind: "image", image: "stock:celebrate", value: "", title: "Every match is an event", text: "", to: "/tickets" },
    { size: "s", kind: "stat", image: "", value: "12", title: "Titles", text: "", to: "" },
    { size: "s", kind: "accent", image: "", value: "", title: "Open to everyone", text: "Trials every month.", to: "/events" },
    { size: "w", kind: "text", image: "", value: "", title: "A family on the terraces", text: "Supporters, players and volunteers, one club.", to: "" },
    { size: "w", kind: "image", image: "stock:training", value: "", title: "Academy", text: "From first kick to first team.", to: "" },
    { size: "s", kind: "stat", image: "", value: "5k", title: "Fans", text: "", to: "" },
    { size: "s", kind: "image", image: "stock:women", value: "", title: "Women's team", text: "", to: "" } ] } },
  { type: "features", label: "Feature list", group: "Showcase", blurb: "Icons with short headings: what makes you special.", fields: [
    { key: "kicker", label: "Small label above", kind: "text", maxLen: 40 }, { key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "text", label: "Intro", kind: "area", maxLen: 300 },
    { key: "columns", label: "Columns", kind: "select", options: [["3", "3"], ["2", "2"], ["4", "4"]] }, { key: "look", label: "Look", kind: "select", options: [["cards", "Cards"], ["plain", "Plain"], ["line", "With lines"]] },
    { key: "items", label: "Features", kind: "items", itemLabel: "Feature", maxItems: 9, items: [
      { key: "icon", label: "Icon", kind: "select", options: ICONS_OPT }, { key: "title", label: "Title", kind: "text", maxLen: 60 }, { key: "text", label: "Text", kind: "area", maxLen: 240 } ] },
  ], defaults: { kicker: "The club", title: "Everything in one place", text: "", columns: "3", look: "cards", items: [
    { icon: "trophy", title: "Competitive teams", text: "Every age group, every weekend." }, { icon: "graduation", title: "Academy pathway", text: "From first kick to first team." },
    { icon: "heart", title: "Community first", text: "Open days, charity matches, local roots." }, { icon: "ticket", title: "Easy tickets", text: "Buy online, show your QR at the gate." },
    { icon: "shirt", title: "Official kit", text: "Shirts and gear in the club shop." }, { icon: "camera", title: "Live and on demand", text: "Watch matches and highlights anywhere." } ] } },
  { type: "story", label: "Scrolling story", group: "Showcase", blurb: "Words stay put while big photos scroll past.", fields: [
    { key: "kicker", label: "Small label above", kind: "text", maxLen: 40 }, { key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "text", label: "Text", kind: "area", maxLen: 600 },
    link("btnLink", "Button goes to"), { key: "btn", label: "Button text", kind: "text", maxLen: 30 },
    { key: "items", label: "Photos", kind: "items", itemLabel: "Photo", maxItems: 6, items: [{ key: "image", label: "Photo", kind: "image" }, { key: "title", label: "Caption", kind: "text", maxLen: 80 }] },
  ], defaults: { kicker: "Our story", title: "Built by the community", text: "Start with the people. A club is the players, the volunteers and everyone who turns up in the rain.", btn: "", btnLink: "", items: [
    { image: "stock:striker", title: "The game" }, { image: "stock:stands", title: "The stands" }, { image: "stock:goal", title: "The moments" } ] } },
  { type: "timeline", label: "Timeline", group: "Showcase", blurb: "Your history, year by year.", fields: [
    { key: "kicker", label: "Small label above", kind: "text", maxLen: 40 }, { key: "title", label: "Heading", kind: "text", maxLen: 120 },
    { key: "items", label: "Moments", kind: "items", itemLabel: "Moment", maxItems: 10, items: [{ key: "year", label: "Year", kind: "text", maxLen: 12 }, { key: "title", label: "Title", kind: "text", maxLen: 80 }, { key: "text", label: "Text", kind: "area", maxLen: 240 }, { key: "image", label: "Photo", kind: "image" }] },
  ], defaults: { kicker: "Since the start", title: "Our journey", items: [
    { year: "1998", title: "Founded", text: "A few friends and one ball.", image: "" }, { year: "2008", title: "First league title", text: "The town came out to celebrate.", image: "" },
    { year: "2016", title: "Academy opens", text: "A pathway for every young player.", image: "" }, { year: "Today", title: "A club for everyone", text: "Teams, fans and partners growing together.", image: "" } ] } },
  { type: "tiers", label: "Membership plans", group: "Showcase", blurb: "Price cards for memberships or season passes.", fields: [
    { key: "kicker", label: "Small label above", kind: "text", maxLen: 40 }, { key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "text", label: "Intro", kind: "area", maxLen: 300 },
    { key: "items", label: "Plans", kind: "items", itemLabel: "Plan", maxItems: 4, items: [
      { key: "name", label: "Name", kind: "text", maxLen: 40 }, { key: "price", label: "Price", kind: "text", maxLen: 20 }, { key: "period", label: "Per", kind: "text", maxLen: 20 },
      { key: "perks", label: "What they get (one per line)", kind: "area", maxLen: 400 }, { key: "featured", label: "Highlight this plan", kind: "bool" }, { key: "btn", label: "Button text", kind: "text", maxLen: 30 }, link("to", "Button goes to") ] },
  ], defaults: { kicker: "Join us", title: "Pick your seat", text: "", items: [
    { name: "Fan", price: "Free", period: "", perks: "Club news by email\nMatch alerts", featured: false, btn: "Join free", to: "/register" },
    { name: "Supporter", price: "10", period: "month", perks: "Members-only content\nTicket priority\nClub scarf", featured: true, btn: "Become a supporter", to: "/members" },
    { name: "Season pass", price: "120", period: "year", perks: "Every home match\nSeat reserved\nShop discount", featured: false, btn: "Get the pass", to: "/tickets" } ] } },
  { type: "testimonials", label: "Fan voices", group: "Showcase", blurb: "Quotes from players, parents and fans.", fields: [
    { key: "kicker", label: "Small label above", kind: "text", maxLen: 40 }, { key: "title", label: "Heading", kind: "text", maxLen: 120 },
    { key: "items", label: "Quotes", kind: "items", itemLabel: "Quote", maxItems: 6, items: [{ key: "text", label: "Quote", kind: "area", maxLen: 280 }, { key: "by", label: "Name", kind: "text", maxLen: 50 }, { key: "role", label: "Who they are", kind: "text", maxLen: 50 }, { key: "image", label: "Photo", kind: "image" }] },
  ], defaults: { kicker: "In their words", title: "Why people love it here", items: [
    { text: "My daughter found her confidence here. The coaches care.", by: "Amara", role: "Parent", image: "" }, { text: "Best matchday atmosphere in the league.", by: "Kofi", role: "Season-ticket holder", image: "" }, { text: "I came for the football and stayed for the people.", by: "Lerato", role: "Volunteer", image: "" } ] } },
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
    { key: "look", label: "Look", kind: "select", options: [["plain", "Plain"], ["outline", "Outline"], ["cards", "Cards"]] }, { key: "count", label: "Count up when scrolled into view", kind: "bool" },
    { key: "items", label: "Numbers", kind: "items", itemLabel: "Number", maxItems: 6, items: [{ key: "value", label: "Number", kind: "text", maxLen: 12 }, { key: "label", label: "Label", kind: "text", maxLen: 40 }] },
  ], defaults: { title: "", look: "plain", count: true, items: [{ value: "1998", label: "Founded" }, { value: "42", label: "Players" }, { value: "7", label: "Titles" }, { value: "5k", label: "Fans" }] } },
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
  { type: "cta", label: "Call to action", group: "Action", blurb: "A bold banner with one button.", fields: [{ key: "kicker", label: "Small label above", kind: "text", maxLen: 40 }, { key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "text", label: "Text", kind: "area", maxLen: 300 }, { key: "btn", label: "Button text", kind: "text", maxLen: 30 }, link("btnLink", "Button goes to")],
    defaults: { kicker: "", title: "Back the club", text: "Your support keeps the team on the pitch.", btn: "Support us", btnLink: "/support" } },
  { type: "spacer", label: "Spacer and line", group: "Content", blurb: "Breathing room or a thin divider.", fields: [{ key: "size", label: "Height", kind: "select", options: [["s", "Small"], ["m", "Medium"], ["l", "Large"]] }, { key: "line", label: "Line", kind: "select", options: [["no", "No line"], ["yes", "Show a line"]] }], defaults: { size: "m", line: "no" } },
  { type: "news", label: "Latest news", group: "Club data", data: true, blurb: "Your newest stories, automatically.", fields: [
    { key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "count", label: "How many", kind: "number", min: 1, max: 12, step: 1 },
    { key: "layout", label: "Layout", kind: "select", options: [["grid", "Grid"], ["feature", "One big, rest small"], ["list", "List"], ["rail", "Swipe row"]] },
  ], defaults: { title: "Latest news", count: 4, layout: "grid" } },
  { type: "fixtures", label: "Fixtures and tickets", group: "Club data", data: true, blurb: "Upcoming matches with ticket buttons.", fields: [{ key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "count", label: "How many", kind: "number", min: 1, max: 9, step: 1 }], defaults: { title: "Fixtures and tickets", count: 3 } },
  { type: "results", label: "Results", group: "Club data", data: true, blurb: "Recent scores.", fields: [{ key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "count", label: "How many", kind: "number", min: 1, max: 12, step: 1 }], defaults: { title: "Results", count: 6 } },
  { type: "roster", label: "Meet the squad", group: "Club data", data: true, blurb: "Every player, grouped by position, straight from your squad list.", fields: [
    { key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "kicker", label: "Small line above", kind: "text", maxLen: 60 },
    { key: "side", label: "Which side", kind: "select", options: [["all", "Everyone"], ["first", "Men's team"], ["women", "Women's team"], ["academy", "Academy"]] },
    { key: "layout", label: "Layout", kind: "select", options: [["lineup", "By position"], ["spotlight", "Spotlight + grid"], ["tiles", "Number wall"]] },
  ], defaults: { title: "Meet the squad", kicker: "Season squad", side: "all", layout: "lineup" } },
  { type: "bench", label: "Meet our bench", group: "Club data", data: true, blurb: "Coaches and team managers from your staff list.", fields: [
    { key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "kicker", label: "Small line above", kind: "text", maxLen: 60 },
    { key: "layout", label: "Layout", kind: "select", options: [["cards", "Big cards"], ["strip", "Compact strip"]] },
  ], defaults: { title: "The bench", kicker: "Technical area", layout: "cards" } },
  { type: "fanwall", label: "Fan wall", group: "Club data", data: true, blurb: "Your members' names and the latest fan chatter, live.", fields: [
    { key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "kicker", label: "Small line above", kind: "text", maxLen: 60 },
    { key: "layout", label: "Layout", kind: "select", options: [["both", "Names + chatter"], ["names", "Names only"], ["voices", "Chatter only"]] },
  ], defaults: { title: "The fan wall", kicker: "12th man", layout: "both" } },
  { type: "team", label: "The squad", group: "Club data", data: true, blurb: "Player cards from your squad.", fields: [{ key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "count", label: "How many", kind: "number", min: 1, max: 24, step: 1 }, { key: "layout", label: "Layout", kind: "select", options: [["grid", "Grid"], ["rail", "Swipe row"]] }], defaults: { title: "The team", count: 5, layout: "grid" } },
  { type: "shop", label: "Shop", group: "Club data", data: true, blurb: "Products from your club shop.", fields: [{ key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "count", label: "How many", kind: "number", min: 1, max: 12, step: 1 }], defaults: { title: "Club shop", count: 4 } },
  { type: "events", label: "Club events", group: "Club data", data: true, blurb: "Training days, fan days and socials people can RSVP to.", fields: [{ key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "count", label: "How many", kind: "number", min: 1, max: 9, step: 1 }], defaults: { title: "Upcoming events", count: 3 } },
  { type: "donate", label: "Support the club", group: "Club data", data: true, blurb: "Your current donation campaign.", fields: [{ key: "title", label: "Heading (optional)", kind: "text", maxLen: 120 }], defaults: { title: "" } },
  { type: "sponsors", label: "Sponsor logos", group: "Club data", data: true, blurb: "Your partners' logos.", fields: [{ key: "title", label: "Heading", kind: "text", maxLen: 120 }, { key: "layout", label: "Layout", kind: "select", options: [["row", "Row"], ["marquee", "Scrolling"]] }], defaults: { title: "Our partners", layout: "row" } },
  { type: "countdown", label: "Next match countdown", group: "Club data", data: true, blurb: "Days, hours and minutes to kick-off.", fields: [{ key: "title", label: "Heading", kind: "text", maxLen: 120 }], defaults: { title: "Next match" } },
];
export const sectionDef = (t: string) => SECTIONS.find((s) => s.type === t);

/* ---------------------------------------------------------------- defaults */

const HEX = /^#[0-9a-f]{6}$/i;
const IMG = /^[0-9a-f-]{36}\.(jpg|png|webp)$/i;
export const isImageKey = (k: unknown): k is string => typeof k === "string" && (IMG.test(k) || isStockKey(k));
const id8 = () => Math.random().toString(36).slice(2, 10);
export const DEFAULT_STYLE: SectionStyle = {
  bg: "default", color: "#111111", pad: "m", width: "normal", align: "left", hide: false, bgImage: "", bgOverlay: 0.5, parallax: 0, grad: "none", g1: "", g2: "", gAngle: 135,
  padTop: -1, padBottom: -1, anim: "none", stagger: false, show: "all", scale: 1, minH: 0, shape: "none", anchor: "", grain: false, glow: false,
};
export const defaultTheme = (accent = "#c9f53b"): Theme => ({ mode: "dark", accent, ground: "", heading: "display", body: "inter", headingCase: "upper", radius: "soft", button: "solid", header: "solid", spacing: "normal", accent2: "", track: "normal", grain: false, motion: true });

export const defaultStyle = (over: Partial<SectionStyle> = {}): SectionStyle => ({ ...DEFAULT_STYLE, ...over });
export function newSection(type: SectionType, id = id8()): Section {
  const d = sectionDef(type)!;
  return { id, type, props: structuredClone(d.defaults), style: { ...DEFAULT_STYLE, ...(type === "hero" ? { pad: "s" as const, width: "full" as const, align: "center" as const } : type === "cta" ? { bg: "accent" as const, align: "center" as const, anim: "rise" as const } : type === "spacer" || type === "marquee" ? {} : { anim: "rise" as const, stagger: ["roster", "bench", "cards", "stats", "bento", "features", "tiers", "testimonials", "news", "fixtures", "team", "shop", "events", "results", "gallery"].includes(type) }) } };
}
export const blankPage = (slug: string, title: string): Page => ({ id: id8(), slug, title, seoTitle: "", seoDescription: "", sections: [] });
export const CORE_NAV: Link[] = [{ label: "Home", to: "/" }, { label: "News", to: "/news" }, { label: "Events", to: "/events" }, { label: "Team", to: "/team" }, { label: "Tickets", to: "/tickets" }, { label: "Shop", to: "/shop" }, { label: "Contact", to: "/contact" }];
export const baseFooter = (): SiteDoc["footer"] => ({ text: "", newsletter: true, socials: true, columns: [{ title: "Club", links: [{ label: "News", to: "/news" }, { label: "The team", to: "/team" }, { label: "Contact", to: "/contact" }] }, { title: "Fans", links: [{ label: "Tickets", to: "/tickets" }, { label: "Events", to: "/events" }, { label: "Club shop", to: "/shop" }, { label: "Support us", to: "/support" }] }] });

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
    case "image": return isImageKey(v) ? v : "";
    case "images": return Array.isArray(v) ? v.filter(isImageKey).slice(0, f.maxItems ?? 24) : [];
    case "select": { const ids = (f.options ?? []).map((o) => o[0]); return oneOf(v, ids, typeof fallback === "string" && ids.includes(fallback) ? fallback : String(ids[0] ?? "")); }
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
    bgImage: isImageKey(s.bgImage) ? s.bgImage : "", bgOverlay: num(s.bgOverlay, 0, 0.95, 0.5), parallax: num(s.parallax, 0, 0.6, 0),
    grad: oneOf(s.grad, ["none", "linear", "radial", "mesh"] as const, "none"), g1: s.g1 === "" ? "" : hex(s.g1, ""), g2: s.g2 === "" ? "" : hex(s.g2, ""), gAngle: Math.round(num(s.gAngle, 0, 360, 135)),
    padTop: Math.round(num(s.padTop, -1, 400, -1)), padBottom: Math.round(num(s.padBottom, -1, 400, -1)),
    anim: oneOf(s.anim, ["none", "fade", "rise", "left", "right", "zoom", "blur"] as const, "none"), stagger: s.stagger === true,
    show: oneOf(s.show, ["all", "desktop", "mobile"] as const, "all"), scale: num(s.scale, 0.6, 1.8, 1), minH: Math.round(num(s.minH, 0, 100, 0)),
    shape: oneOf(s.shape, ["none", "slant", "curve", "arc"] as const, "none"), anchor: str(s.anchor, 30).toLowerCase().replace(/[^a-z0-9-]/g, ""), grain: s.grain === true, glow: s.glow === true,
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
    accent2: t.accent2 === "" || t.accent2 === undefined ? "" : hex(t.accent2, ""), track: oneOf(t.track, ["tight", "normal", "wide"] as const, d.track), grain: t.grain === true, motion: t.motion !== false,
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
