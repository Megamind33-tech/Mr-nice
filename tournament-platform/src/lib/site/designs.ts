/** Ready-made websites and ready-made blocks. Pure, like spec.ts: starters are documents, so they go through the same sanitising as anything a club saves. */
import { CORE_NAV, baseFooter, blankPage, defaultTheme, newSection, type Section, type SectionStyle, type SectionType, type SiteDoc } from "./spec.ts";

const sec = (type: SectionType, props: Record<string, unknown> = {}, style: Partial<SectionStyle> = {}): Section => { const s = newSection(type); return { ...s, props: { ...s.props, ...props }, style: { ...s.style, ...style } }; };

export const STARTERS = [
  { id: "cinematic", name: "Cinematic", blurb: "Full-screen hero with giant type, scrolling banner, bento tiles, counters and a swipe row." },
  { id: "neon", name: "Neon night", blurb: "Dark with glowing gradients, glass-soft cards, round buttons and outline numbers." },
  { id: "editorial", name: "Editorial", blurb: "Light, serif, magazine layout: split hero, story, gallery and a timeline." },
  { id: "heritage", name: "Heritage", blurb: "Warm paper tones, classic serif, sharp corners, history and quotes." },
  { id: "fanhub", name: "Fan hub", blurb: "Club-colour ground, next-match countdown, news swipe row and events." },
  { id: "minimal", name: "Studio", blurb: "Quiet and confident: one bold hero, clean features and a clear call to act." },
] as const;
export type StarterId = (typeof STARTERS)[number]["id"];

/** A complete site for a club to start from. The photos are built-in stock until the club uploads its own. */
export function starterDoc(kind: StarterId, club: { name: string; accent: string; tagline?: string | null }): SiteDoc {
  const t = defaultTheme(club.accent), tag = club.tagline || `Welcome to ${club.name}`, n = club.name;
  const doc: SiteDoc = { v: 1, theme: t, nav: CORE_NAV, cta: { label: "Get tickets", to: "/tickets" }, footer: baseFooter(), pages: [] };
  const home = blankPage("home", "Home");
  const bgPhoto = (image: string, bgOverlay = 0.6, parallax = 0.25): Partial<SectionStyle> => ({ bgImage: image, bgOverlay, parallax });
  if (kind === "cinematic") {
    doc.theme = { ...t, heading: "anton", headingCase: "upper", header: "overlay", grain: true, track: "normal" };
    home.sections = [
      sec("hero", { variant: "cinematic", kicker: "Official club website", title: n, text: tag, image: "stock:matchday", height: "full", kenburns: true, showLogo: true, ticker: "Fixtures, Tickets, Live, Shop, Join the club", btn1: "Get tickets", btn2: "Watch live", btn2Link: "/live" }, { align: "left" }),
      sec("marquee", { look: "accent", size: "l", tilt: true, items: [{ text: "Matchday" }, { text: "One club" }, { text: "Wear the badge" }, { text: "Play loud" }, { text: "Never walk alone" }] }, { width: "full", pad: "s", padTop: 56, padBottom: 56, anim: "none" }),
      sec("fixtures", { title: "Next up" }, { padTop: 96 }),
      sec("bento", { kicker: "This is us", title: "More than ninety minutes" }, {}),
      sec("stats", { look: "outline", count: true, title: "", items: [{ value: "24", label: "Trophies" }, { value: "180", label: "Players through the academy" }, { value: "5,200", label: "Fans every matchday" }, { value: "26", label: "Years strong" }] }, { grad: "mesh", glow: true, pad: "xl" }),
      sec("story", { kicker: "Our story", title: "Built by the people on the terraces", text: "Every club has a beginning. Ours is a pitch, a borrowed ball and a few friends who would not stop playing. Tell the story in your own words." }, { padTop: 96 }),
      sec("news", { title: "Latest news", layout: "rail", count: 6 }, { bg: "alt" }),
      sec("roster", { layout: "spotlight" }, { bg: "dark" }),
      sec("bench", {}, {}),
      sec("fanwall", {}, { bg: "alt" }),
      sec("testimonials", {}, { bg: "alt" }),
      sec("tiers", {}, {}),
      sec("sponsors", { title: "Proudly backed by", layout: "marquee" }, { pad: "s" }),
      sec("cta", { kicker: "Matchday", title: `Be part of ${n}`, text: "Get your seat, wear the badge and make some noise.", btn: "Get tickets", btnLink: "/tickets" }, { ...bgPhoto("stock:crowd", 0.62), pad: "xl" }),
    ];
  }
  if (kind === "neon") {
    doc.theme = { ...t, heading: "grotesk", body: "inter", headingCase: "normal", radius: "round", button: "pill", header: "centered", accent2: "#7c3aed", grain: true, track: "tight" };
    home.sections = [
      sec("hero", { variant: "classic", kicker: "Welcome", title: n, text: tag, image: "stock:stands", height: "full", overlay: 0.55, kenburns: true, btn1: "Get tickets", btn2: "Join the club", btn2Link: "/members" }, { grad: "radial" }),
      sec("marquee", { look: "outline", size: "xl", sep: "dot", speed: 40, items: [{ text: "Play" }, { text: "Cheer" }, { text: "Belong" }, { text: "Repeat" }] }, { padTop: 40, padBottom: 40 }),
      sec("features", { kicker: "Why us", title: "A club that feels like home", look: "cards" }, { grad: "mesh", pad: "xl" }),
      sec("stats", { look: "outline", count: true, items: [{ value: "12", label: "Teams" }, { value: "400", label: "Members" }, { value: "9", label: "Cups" }, { value: "1", label: "Family" }] }, {}),
      sec("fixtures", { title: "Upcoming matches" }, { bg: "alt" }),
      sec("news", { title: "From the club", layout: "feature", count: 4 }),
      sec("events", {}, { bg: "alt" }),
      sec("team", { layout: "rail", count: 8 }),
      sec("cta", { kicker: "Join us", title: "There is a place for you here", text: "Players, volunteers, supporters: everyone starts as a fan.", btn: "Join the club", btnLink: "/members" }, { grad: "linear", g1: "", g2: "", gAngle: 120, pad: "xl", bg: "default" }),
    ];
  }
  if (kind === "editorial") {
    doc.theme = { ...t, mode: "light", heading: "serif", body: "inter", headingCase: "normal", radius: "soft", header: "solid", spacing: "airy", track: "tight" };
    home.sections = [
      sec("hero", { variant: "split", kicker: "The home of local football", title: n, text: tag, image: "stock:women", height: "l", overlay: 0.1, kenburns: true, btn1: "Get tickets", btn2: "Our story", btn2Link: "/p/about" }, {}),
      sec("text", { kicker: "Who we are", title: "A club the whole town can call its own", body: "We are volunteers, parents, players and fans who believe local sport changes lives. Tell visitors what you stand for in two honest paragraphs.\n\nThen invite them in: to a match, a training session, a Saturday morning with a cup of tea on the touchline." }, { width: "narrow", align: "center", pad: "xl" }),
      sec("gallery", { title: "", images: ["stock:training", "stock:girl", "stock:team", "stock:celebrate"], columns: "4", gap: "s" }, { width: "wide", pad: "s" }),
      sec("split", { kicker: "On the pitch", title: "Football with a point of view", body: "From under-sevens to the first team, we coach the person as much as the player. Show your philosophy here.", image: "stock:team", side: "left", shape: "tall" }, {}),
      sec("timeline", {}, { bg: "alt" }),
      sec("news", { title: "Latest stories", layout: "feature", count: 4 }),
      sec("testimonials", {}, { bg: "alt" }),
      sec("newsletter", {}, {}),
      sec("contact", {}, { bg: "alt" }),
    ];
  }
  if (kind === "heritage") {
    doc.theme = { ...t, mode: "light", ground: "#f4efe6", heading: "lora", body: "serif", headingCase: "normal", radius: "sharp", button: "outline", header: "centered", spacing: "airy", track: "normal" };
    home.sections = [
      sec("hero", { variant: "classic", kicker: "Founded in the community", title: n, text: tag, image: "stock:team", height: "l", overlay: 0.5, btn1: "Our history", btn1Link: "/p/history", btn2: "Fixtures", btn2Link: "/tickets" }, { align: "center" }),
      sec("quote", { text: "A club is not the ground or the kit. It is everyone who ever walked through the gate with hope.", by: "The chairman" }, { width: "narrow", pad: "xl", align: "center" }),
      sec("timeline", { kicker: "Since the beginning", title: "A history worth telling" }, { bg: "alt" }),
      sec("split", { kicker: "The ground", title: "Where it all happens", body: "Describe the stadium, the stand everybody loves, the corner where the drums live.", image: "stock:pitch", side: "right", shape: "rect" }, {}),
      sec("stats", { look: "plain", count: true }, { bg: "alt" }),
      sec("news", { title: "From the archive and the present", layout: "list", count: 5 }),
      sec("gallery", { title: "Gallery", images: ["stock:crowd", "stock:goal", "stock:fanshirt", "stock:stands", "stock:training", "stock:player"], columns: "3", gap: "m" }, { bg: "alt" }),
      sec("cta", { title: "Join our supporters", text: "Membership keeps the club going.", btn: "Become a member", btnLink: "/members" }, {}),
    ];
  }
  if (kind === "fanhub") {
    doc.theme = { ...t, mode: "accent", heading: "oswald", header: "centered", grain: false };
    home.sections = [
      sec("countdown", {}, { grad: "mesh", pad: "xl" }),
      sec("marquee", { look: "outline", size: "l", speed: 32, items: [{ text: "Matchday" }, { text: "Tickets on sale" }, { text: "Shop the kit" }] }, { padTop: 24, padBottom: 24 }),
      sec("news", { layout: "feature", count: 5 }),
      sec("results", {}, {}),
      sec("fixtures", {}, { bg: "alt" }),
      sec("bento", { kicker: "Fan zone", title: "Everything for supporters" }, {}),
      sec("events", {}, { bg: "alt" }),
      sec("roster", { layout: "lineup" }),
      sec("fanwall", {}, { bg: "dark" }),
      sec("bench", { layout: "strip" }, { bg: "alt" }),
      sec("shop", {}, { bg: "alt" }),
      sec("donate", {}),
      sec("sponsors", { layout: "marquee" }),
    ];
  }
  if (kind === "minimal") {
    doc.theme = { ...t, mode: "light", heading: "grotesk", headingCase: "normal", radius: "round", button: "pill", header: "centered", spacing: "airy", track: "tight" };
    home.sections = [
      sec("hero", { variant: "split", kicker: "Welcome", title: n, text: tag, image: "stock:girl", height: "m", overlay: 0.05, btn2: "" }, {}),
      sec("features", { kicker: "", title: "What we do", look: "line", columns: "3" }, {}),
      sec("fixtures", { title: "Next matches" }, { bg: "alt" }),
      sec("news", { count: 3, layout: "grid" }),
      sec("cta", { title: "Come and see us", text: "Matches, training days, a warm welcome.", btn: "Find us", btnLink: "/contact" }, { grad: "linear", pad: "xl" }),
    ];
  }
  doc.pages = [home];
  return doc;
}

/* ---------------------------------------------------------------- ready-made blocks */

export type Preset = { id: string; name: string; blurb: string; swatch: [string, string]; make: () => Section; /** Which theme the thumbnail is drawn on. */ tone?: "dark" | "light"; group?: "Heroes" | "Banners" | "Showcase" | "Club data" | "Calls to action" };
/** Image shown in the library for a ready-made block (made by scripts/preset-thumbs.mjs). */
export const presetThumb = (id: string) => `/presets/${id}.jpg`;
const mk = (type: SectionType, props: Record<string, unknown>, style: Partial<SectionStyle>) => () => sec(type, props, style);
export const PRESETS: Preset[] = [
  { id: "hero-cinematic", group: "Heroes", name: "Cinematic hero", blurb: "Full screen, giant stacked type, scrolling strip.", swatch: ["#0b0b0f", "#c9f53b"], make: mk("hero", { variant: "cinematic", kicker: "Official club website", title: "Wear the badge", image: "stock:matchday", height: "full", kenburns: true, ticker: "Fixtures, Tickets, Live, Shop", showLogo: true }, { align: "left" }) },
  { id: "hero-split", group: "Heroes", tone: "light", name: "Split hero", blurb: "Words on one side, a cut photo on the other.", swatch: ["#f4efe6", "#222"], make: mk("hero", { variant: "split", kicker: "Welcome", title: "Our club, our home", image: "stock:team", height: "l", overlay: 0.1 }, {}) },
  { id: "banner-marquee", group: "Banners", name: "Club-colour banner", blurb: "A tilted band of words, always moving.", swatch: ["#c9f53b", "#111"], make: mk("marquee", { look: "accent", size: "l", tilt: true, items: [{ text: "Matchday" }, { text: "Tickets" }, { text: "Live" }, { text: "Join" }] }, { width: "full", pad: "s", padTop: 56, padBottom: 56, anim: "none" }) },
  { id: "banner-outline", group: "Banners", name: "Outline banner", blurb: "Huge outlined type gliding across the page.", swatch: ["#111", "#fff"], make: mk("marquee", { look: "outline", size: "xl", sep: "dot", speed: 42, items: [{ text: "Play" }, { text: "Cheer" }, { text: "Belong" }] }, { width: "full", pad: "s", padTop: 32, padBottom: 32, anim: "none" }) },
  { id: "bento", group: "Showcase", name: "Bento mosaic", blurb: "Photos, numbers and words in a tiled grid.", swatch: ["#1b1b22", "#c9f53b"], make: mk("bento", {}, {}) },
  { id: "stats-glow", group: "Showcase", name: "Glowing numbers", blurb: "Outline counters over a glowing gradient.", swatch: ["#3b0a63", "#c9f53b"], make: mk("stats", { look: "outline", count: true }, { grad: "mesh", glow: true, pad: "xl", align: "center" }) },
  { id: "story-scroll", group: "Showcase", name: "Scrolling story", blurb: "Words stay while big photos scroll past.", swatch: ["#222", "#888"], make: mk("story", {}, { padTop: 96 }) },
  { id: "features-icons", group: "Showcase", name: "Icon features", blurb: "Six reasons to join, with icons.", swatch: ["#16161c", "#9fc4ff"], make: mk("features", {}, {}) },
  { id: "tiers", group: "Showcase", name: "Membership plans", blurb: "Three price cards, one highlighted.", swatch: ["#c9f53b", "#fff"], make: mk("tiers", {}, {}) },
  { id: "timeline", group: "Showcase", tone: "light", name: "History timeline", blurb: "Your story in years.", swatch: ["#e8e0d0", "#222"], make: mk("timeline", {}, {}) },
  { id: "voices", group: "Showcase", name: "Fan voices", blurb: "Quotes from players, parents and supporters.", swatch: ["#1b1b22", "#fff"], make: mk("testimonials", {}, {}) },
  { id: "cta-photo", group: "Calls to action", name: "Photo call to action", blurb: "A bold ask over a drifting photo.", swatch: ["#000", "#c9f53b"], make: mk("cta", { kicker: "Matchday", title: "Be part of the noise", text: "Get your seat and make yourself heard.", btn: "Get tickets", btnLink: "/tickets" }, { bgImage: "stock:crowd", bgOverlay: 0.6, parallax: 0.25, pad: "xl", bg: "dark" }) },
  { id: "cta-gradient", group: "Calls to action", name: "Gradient call to action", blurb: "A glowing gradient banner.", swatch: ["#7c3aed", "#c9f53b"], make: mk("cta", { title: "There is a place for you here", text: "Players, volunteers, supporters.", btn: "Join the club", btnLink: "/members" }, { grad: "linear", gAngle: 120, pad: "xl", bg: "default" }) },
  { id: "quote-photo", group: "Showcase", name: "Quote on a photo", blurb: "A big line from your captain over a photo.", swatch: ["#223", "#fff"], make: mk("quote", { text: "We play for the badge and for everyone who stands behind it.", by: "The captain" }, { bgImage: "stock:team", bgOverlay: 0.65, parallax: 0.2, pad: "xl", align: "center" }) },
  { id: "hero-classic-dark", name: "Poster hero", blurb: "Centred headline over a darkened crowd photo.", swatch: ["#000", "#fff"], group: "Heroes", make: mk("hero", { variant: "classic", kicker: "Season opener", title: "Saturday. Home. Be there.", text: "Kick-off at three. Bring everyone.", image: "stock:stands", height: "l", overlay: 0.6, kenburns: true, btn1: "Get tickets", btn2: "Fixtures" }, { align: "center" }) },
  { id: "hero-women", name: "Women's game hero", blurb: "Cinematic hero built around the women's team.", swatch: ["#111", "#f472b6"], group: "Heroes", make: mk("hero", { variant: "cinematic", kicker: "Women's team", title: "Fearless", image: "stock:women", height: "full", kenburns: true, ticker: "Fixtures, Results, Squad, Tickets", showLogo: true }, { align: "left" }) },
  { id: "hero-academy", name: "Academy hero", blurb: "Split hero that invites young players to trials.", swatch: ["#e8e0d0", "#222"], tone: "light", group: "Heroes", make: mk("hero", { variant: "split", kicker: "Academy", title: "Where the next one starts", text: "Trials every month. All abilities welcome.", image: "stock:girl", height: "l", overlay: 0.05, btn1: "Book a trial" }, {}) },
  { id: "hero-basketball", name: "Court hero", blurb: "Full-screen hero for basketball and indoor clubs.", swatch: ["#1b1b22", "#f97316"], group: "Heroes", make: mk("hero", { variant: "cinematic", kicker: "Game night", title: "Run the court", image: "stock:basketball", height: "full", kenburns: true, ticker: "Tip-off, Tickets, Shop", showLogo: true }, { align: "left" }) },
  { id: "banner-fixture", name: "Matchday ticker", blurb: "A band that shouts the next game.", swatch: ["#111", "#c9f53b"], group: "Banners", make: mk("marquee", { look: "solid", size: "l", sep: "slash", speed: 30, items: [{ text: "Next home game" }, { text: "Saturday 15:00" }, { text: "Tickets on sale" }] }, { width: "full", pad: "s", padTop: 40, padBottom: 40, anim: "none" }) },
  { id: "banner-values", name: "Values banner", blurb: "Your club's words on a slow loop.", swatch: ["#fff", "#111"], tone: "light", group: "Banners", make: mk("marquee", { look: "outline", size: "xl", sep: "star", speed: 50, items: [{ text: "Respect" }, { text: "Hunger" }, { text: "Community" }, { text: "Pride" }] }, { width: "full", pad: "s", padTop: 36, padBottom: 36, anim: "none" }) },
  { id: "stats-cards", name: "Number cards", blurb: "Four big numbers in tidy cards.", swatch: ["#16161c", "#c9f53b"], group: "Showcase", make: mk("stats", { look: "cards", count: true, items: [{ value: "12", label: "Teams" }, { value: "480", label: "Members" }, { value: "31", label: "Trophies" }, { value: "9", label: "Countries on the shirt" }] }, { align: "center", pad: "l" }) },
  { id: "split-story", name: "Photo and words", blurb: "A rounded photo beside your story.", swatch: ["#e8e0d0", "#222"], tone: "light", group: "Showcase", make: mk("split", { kicker: "Our home", title: "A pitch, a crowd, a town", body: "Tell fans why this ground matters. Who built it, who plays here, and what it sounds like on a Saturday.", image: "stock:pitch", side: "left", shape: "round", btn: "Visit the ground" }, {}) },
  { id: "gallery-wall", name: "Photo wall", blurb: "Four edge-to-edge match photos.", swatch: ["#222", "#888"], group: "Showcase", make: mk("gallery", { title: "On the pitch", images: ["stock:celebrate", "stock:goal", "stock:fanshirt", "stock:matchday"], columns: "4", gap: "0" }, { width: "full", pad: "s", padTop: 0, padBottom: 0 }) },
  { id: "cards-programmes", name: "Programme cards", blurb: "Photo cards for teams, camps or programmes.", swatch: ["#16161c", "#9fc4ff"], group: "Showcase", make: mk("cards", { title: "Our programmes", columns: "3", items: [{ image: "stock:training", title: "Youth", text: "Weekly sessions for every age.", to: "" }, { image: "stock:women", title: "Women", text: "Train, play, compete.", to: "" }, { image: "stock:team", title: "First team", text: "Saturday league football.", to: "" }] }, { stagger: true }) },
  { id: "faq-dark", name: "Questions", blurb: "Answers fans keep asking.", swatch: ["#16161c", "#fff"], group: "Showcase", make: mk("faq", { title: "Good questions" }, { width: "narrow" }) },
  { id: "roster-lineup", name: "Squad by position", blurb: "Every player, grouped, from your squad list.", swatch: ["#16161c", "#c9f53b"], group: "Club data", make: mk("roster", { layout: "lineup" }, {}) },
  { id: "roster-spotlight", name: "Squad spotlight", blurb: "One star player large, the rest around.", swatch: ["#16161c", "#c9f53b"], group: "Club data", make: mk("roster", { layout: "spotlight", kicker: "First team" }, {}) },
  { id: "roster-numbers", name: "Number wall", blurb: "Shirt numbers as a dense wall.", swatch: ["#16161c", "#c9f53b"], group: "Club data", make: mk("roster", { layout: "tiles", kicker: "Shirt numbers", title: "Who wears what" }, {}) },
  { id: "bench-cards", name: "Meet the bench", blurb: "Coaches and managers on big cards.", swatch: ["#16161c", "#c9f53b"], group: "Club data", make: mk("bench", { layout: "cards" }, {}) },
  { id: "bench-strip", name: "Staff list", blurb: "A clean list of your technical team.", swatch: ["#16161c", "#c9f53b"], group: "Club data", make: mk("bench", { layout: "strip", title: "Behind the team" }, {}) },
  { id: "fanwall-both", name: "Fan wall", blurb: "Member names scrolling, with fan quotes.", swatch: ["#16161c", "#c9f53b"], group: "Club data", make: mk("fanwall", { layout: "both" }, { grad: "mesh", pad: "xl" }) },
  { id: "fanwall-names", name: "Member names", blurb: "Just the names, as a scrolling wall.", swatch: ["#16161c", "#c9f53b"], group: "Club data", make: mk("fanwall", { layout: "names", title: "Founders and members" }, {}) },
  { id: "news-rail", name: "News swipe row", blurb: "Latest stories as a swipe row.", swatch: ["#16161c", "#fff"], group: "Club data", make: mk("news", { layout: "rail", count: 6, title: "Latest" }, {}) },
  { id: "news-feature", name: "News feature", blurb: "One big story, the rest beside it.", swatch: ["#16161c", "#fff"], group: "Club data", make: mk("news", { layout: "feature", count: 4 }, {}) },
  { id: "fixtures-mesh", name: "Fixtures glow", blurb: "Upcoming matches over a mesh gradient.", swatch: ["#3b0a63", "#c9f53b"], group: "Club data", make: mk("fixtures", {}, { grad: "mesh", glow: true, pad: "xl" }) },
  { id: "countdown-dark", name: "Kick-off countdown", blurb: "A live clock to the next match.", swatch: ["#000", "#c9f53b"], group: "Club data", make: mk("countdown", {}, { bgImage: "stock:stands", bgOverlay: 0.72, pad: "xl", align: "center" }) },
  { id: "cta-newsletter", name: "Newsletter banner", blurb: "A bold sign-up over club colour.", swatch: ["#c9f53b", "#111"], group: "Calls to action", make: mk("newsletter", { title: "Never miss a match", text: "Fixtures and news, straight to your inbox." }, { bg: "accent", align: "center", pad: "l" }) },
  { id: "cta-members", name: "Join the 12th man", blurb: "A call to become a member, over a roaring crowd.", swatch: ["#000", "#c9f53b"], group: "Calls to action", make: mk("cta", { kicker: "Membership", title: "Join the 12th man", text: "A number, a place on the wall, and every home game at your feet.", btn: "Become a member", btnLink: "/members" }, { bgImage: "stock:fanshirt", bgOverlay: 0.62, parallax: 0.2, pad: "xl", bg: "dark", align: "center" }) },
];
