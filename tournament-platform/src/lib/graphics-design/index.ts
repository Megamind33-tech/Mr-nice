/**
 * Club graphics (match day posts, results, signings, champions, line-ups...) made in the graphics studio, which runs
 * on the same Lumio editor as the ticket studio. Pure: shared by the studio, server actions, renderer and tests.
 *
 * A graphic is a Lumio document. Templates write the club's real data into it as ordinary text, so everything stays
 * editable. Player photos go into photo slots: a placeholder shape named PHOTO_NAME (or "… 2") that the studio swaps
 * for a cut-out of the photo, fitted to the slot and standing on its bottom edge.
 */
import { parseDesignDoc, type DesignDoc, type PageData, type SerializedObject } from "../../vendor/lumio/design/types.ts";

export const FORMATS = [
  { id: "post", name: "Instagram post", width: 1080, height: 1350, hint: "4:5 · Instagram, Facebook" },
  { id: "story", name: "Story / Reel", width: 1080, height: 1920, hint: "9:16 · Stories, Status, TikTok" },
  { id: "square", name: "Square", width: 1080, height: 1080, hint: "1:1 · any feed" },
  { id: "wide", name: "Landscape", width: 1600, height: 900, hint: "16:9 · X, Facebook, website news" },
  { id: "thumb", name: "Video thumbnail", width: 1280, height: 720, hint: "16:9 · YouTube" },
  { id: "banner", name: "Website banner", width: 1920, height: 600, hint: "16:5 · your site's header" },
] as const;
export type FormatId = (typeof FORMATS)[number]["id"];
export const DEFAULT_FORMAT: FormatId = "post";
export const formatById = (id: string) => FORMATS.find((f) => f.id === id);

export const PHOTO_NAME = "Player photo";
export const PHOTO_HINT_NAME = "Photo hint";
/** Slot names: "Player photo", "Player photo 2", ... */
export const photoSlotName = (n = 1) => (n === 1 ? PHOTO_NAME : `${PHOTO_NAME} ${n}`);

export type GraphicDesign = { engine: "lumio"; doc: DesignDoc };
export const MAX_GRAPHIC_BYTES = 2_000_000;

export function parseGraphicDesign(raw: unknown): GraphicDesign | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (r.engine !== "lumio") return null;
  const doc = parseDesignDoc(r.doc);
  if (!doc.ok || JSON.stringify(doc.value).length > MAX_GRAPHIC_BYTES) return null;
  return { engine: "lumio", doc: doc.value };
}

/** Why a document cannot be stored, or null. */
export function graphicProblem(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return "That design could not be read. Reload the page and try again.";
  const doc = parseDesignDoc((raw as Record<string, unknown>).doc);
  if (!doc.ok) return `That design could not be saved: ${doc.error}`;
  if (JSON.stringify(doc.value).length > MAX_GRAPHIC_BYTES) return "The design is too large to save. Upload photos instead of pasting them, or remove some layers.";
  return null;
}

/* ------------------------------------------------------------------ the club's data a template can use */

export type Person = { name: string; detail?: string; number?: number | null };

export type GraphicContext = {
  club: string;
  /** Main brand colour, then a second one (falls back to a shade of the first). */
  accent: string;
  accent2?: string;
  /** Short place line under the crest, e.g. "Lusaka · Zambia". */
  place?: string;
  /** The website, shown small in footers. */
  site?: string;
  /** The player, or the person the graphic is about. */
  person?: Person;
  /** A second person (face-off). */
  person2?: Person;
  opponent?: string;
  /** Final or live score, from the club's side. */
  score?: { us: number; them: number; home: boolean };
  date?: string;
  time?: string;
  venue?: string;
  competition?: string;
  /** Rows: a line-up (names) or fixtures ("Sat 14 · Lions v Rovers · 15:00"). */
  rows?: string[];
  /** Free headline for the template's big words, when the club types its own. */
  headline?: string;
};

/** Sample data for thumbnails and empty clubs: a believable football club. */
export const SAMPLE: Required<Omit<GraphicContext, "accent" | "accent2" | "headline">> = {
  club: "Lusaka Lions FC",
  place: "Lusaka · Zambia",
  site: "lusakalions.gsn.club",
  person: { name: "Chanda Mwale", detail: "Striker", number: 9 },
  person2: { name: "Joseph Banda", detail: "Copperbelt Rovers", number: 10 },
  opponent: "Copperbelt Rovers",
  score: { us: 3, them: 1, home: true },
  date: "Sat 14 March",
  time: "15:00",
  venue: "Heroes Stadium",
  competition: "Super League",
  rows: ["Mwansa", "Phiri", "Tembo", "Zulu", "Daka", "Mulenga", "Sakala", "Banda", "Mwale", "Chola", "Kapata"],
};

export function withSample(ctx: GraphicContext): GraphicContext & typeof SAMPLE {
  const pick = <K extends keyof typeof SAMPLE>(k: K) => (ctx[k] ?? SAMPLE[k]) as (typeof SAMPLE)[K];
  return {
    ...ctx,
    club: ctx.club || SAMPLE.club,
    place: pick("place"), site: pick("site"), person: pick("person"), person2: pick("person2"), opponent: pick("opponent"),
    score: pick("score"), date: pick("date"), time: pick("time"), venue: pick("venue"), competition: pick("competition"),
    rows: ctx.rows?.length ? ctx.rows : SAMPLE.rows,
  };
}

/* ------------------------------------------------------------------ photo slots */

function isImage(o: SerializedObject) { return String(o.type).toLowerCase() === "image"; }

/** The box an object covers, in page coordinates (Fabric centre origin unless told otherwise). */
export function boxOf(o: SerializedObject): { x: number; y: number; w: number; h: number } {
  const w = Number(o.width ?? 0) * Math.abs(Number(o.scaleX ?? 1));
  const h = Number(o.height ?? 0) * Math.abs(Number(o.scaleY ?? 1));
  const ox = o.originX === "left" ? 0 : o.originX === "right" ? 1 : 0.5;
  const oy = o.originY === "top" ? 0 : o.originY === "bottom" ? 1 : 0.5;
  return { x: Number(o.left ?? 0) - w * ox, y: Number(o.top ?? 0) - h * oy, w, h };
}

/** The slots on a page that still show the placeholder, in order (slot 1 first). */
export function emptySlots(page: PageData): string[] {
  return page.objects.filter((o) => typeof o.name === "string" && o.name.startsWith(PHOTO_NAME) && !isImage(o)).map((o) => String(o.name)).sort();
}

/**
 * The image that fills a slot: the photo scaled to the slot's height (or width, if that is the tighter side), centred
 * across it and standing on its bottom edge, the way a cut-out player stands in a poster.
 */
export function slotImage(slot: SerializedObject, src: string, nw: number, nh: number): SerializedObject {
  const b = boxOf(slot);
  const s = Math.min(b.h / nh, (b.w * 1.25) / nw);
  const h = nh * s;
  return {
    type: "Image", version: "7.4.0", src, crossOrigin: null, left: b.x + b.w / 2, top: b.y + b.h - h / 2, width: nw, height: nh,
    scaleX: s, scaleY: s, angle: 0, opacity: 1, cropX: 0, cropY: 0, name: slot.name, flipX: false, flipY: false,
    ...(w > 0 ? {} : {}),
  };
}

/** Puts a photo into the named slot (same layer position) and drops that slot's hint. */
export function placePhoto(page: PageData, slotName: string, photo: { src: string; width: number; height: number }): PageData {
  const objects: SerializedObject[] = [];
  const n = slotName === PHOTO_NAME ? "" : slotName.slice(PHOTO_NAME.length);
  for (const o of page.objects) {
    if (o.name === `${PHOTO_HINT_NAME}${n}`) continue;
    if (o.name === slotName && !isImage(o)) objects.push(slotImage(o, photo.src, photo.width, photo.height));
    else objects.push(o);
  }
  return { ...page, objects };
}
