/**
 * Tickets made in the ticket studio (the platform's fork of the Lumio design editor, see src/vendor/lumio).
 *
 * A ticket design is a Lumio document: Fabric.js objects on a page. Pure module (no React, no database) shared by
 * the editor, the server renderer, the server actions and the tests.
 *
 * - Data fields are written into text as {{field}} placeholders. The server fills them from the event (and, on an
 *   issued ticket, from the ticket) before it renders, so the layout is measured with the real text.
 * - The QR code is an image layer named QR_NAME. It shows a sample in the editor and becomes a QR of the ticket's own
 *   code on every issued ticket.
 * - The club crest is a placeholder layer named CREST_NAME that is swapped for the club's logo when one is set.
 */
import { parseDesignDoc, type DesignDoc, type PageData, type SerializedObject } from "../../vendor/lumio/design/types.ts";
import { QR_SAMPLE, QR_SAMPLE_PX } from "./qr-sample.ts";

export { QR_SAMPLE, QR_SAMPLE_PX };

/** Live data a design can show. Filled in from the event (and, on an issued ticket, from the ticket). */
export const FIELDS = {
  event: "Event name",
  fixture: "Club v opponent",
  opponent: "Opponent",
  club: "Club name",
  date: "Date",
  time: "Kick-off time",
  venue: "Venue",
  price: "Price",
  holder: "Ticket holder",
  seat: "Ticket number",
  code: "Ticket code",
} as const;
export type FieldKey = keyof typeof FIELDS;
export const FIELD_KEYS = Object.keys(FIELDS) as FieldKey[];
/** Fields that differ on each issued ticket. Everything else is the same for the whole event. */
export const PER_TICKET: FieldKey[] = ["holder", "seat", "code"];

export const QR_NAME = "Ticket QR code";
export const CREST_NAME = "Club crest";
export const CREST_INITIALS_NAME = "Club crest initials";

/** Ticket formats offered in the studio. All sizes are in design pixels at print quality. */
export const TICKET_SIZES = [
  { id: "match", name: "Match ticket with stub", width: 2100, height: 750, group: "Tickets" },
  { id: "wide", name: "Wide event ticket", width: 2400, height: 800, group: "Tickets" },
  { id: "pass", name: "VIP lanyard pass", width: 1000, height: 1500, group: "Passes" },
  { id: "card", name: "Season card", width: 1050, height: 660, group: "Passes" },
  { id: "mobile", name: "Mobile ticket", width: 1080, height: 1920, group: "Mobile" },
] as const;
export const DEFAULT_SIZE = TICKET_SIZES[0];

export type StudioDesign = { engine: "lumio"; doc: DesignDoc };

/** Reads a stored design. Null when it is missing, from the retired editor, or fails Lumio's document checks. */
export function parseStudioDesign(raw: unknown): StudioDesign | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (r.engine !== "lumio") return null;
  const doc = parseDesignDoc(r.doc);
  if (!doc.ok) return null;
  if (JSON.stringify(doc.value).length > MAX_DESIGN_BYTES) return null;
  return { engine: "lumio", doc: doc.value };
}

/** Stored designs keep images as links to the club image store, so a design stays small. Inline images are capped. */
export const MAX_DESIGN_BYTES = 1_500_000;

/** Why a document cannot be stored, or null. */
export function designProblem(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return "That design could not be read. Reload the page and try again.";
  const doc = parseDesignDoc((raw as Record<string, unknown>).doc);
  if (!doc.ok) return `That design could not be read (${doc.error}). Reload the page and try again.`;
  if (JSON.stringify(doc.value).length > MAX_DESIGN_BYTES) return "The design is too large. Upload photos instead of pasting them, or remove some.";
  return null;
}

/* ------------------------------------------------------------------ objects */

function walk(objects: SerializedObject[], visit: (o: SerializedObject) => void) {
  for (const o of objects) {
    visit(o);
    if (Array.isArray(o.objects)) walk(o.objects as SerializedObject[], visit);
  }
}

const isText = (o: SerializedObject) => ["textbox", "itext", "i-text", "text"].includes(String(o.type).toLowerCase());
const isImage = (o: SerializedObject) => String(o.type).toLowerCase() === "image";

/** The QR layers of a page (top level only: a QR inside a group is still found, but checked with its group). */
export function qrLayers(page: PageData): SerializedObject[] {
  const out: SerializedObject[] = [];
  walk(page.objects, (o) => { if (isImage(o) && o.name === QR_NAME) out.push(o); });
  return out;
}

/** Placeholders used anywhere in a page's text. */
export function fieldsUsed(page: PageData): Set<FieldKey> {
  const out = new Set<FieldKey>();
  walk(page.objects, (o) => {
    if (!isText(o) || typeof o.text !== "string") return;
    for (const m of o.text.matchAll(/\{\{\s*([a-z]+)\s*\}\}/g)) if (m[1] in FIELDS) out.add(m[1] as FieldKey);
  });
  return out;
}

/** The box an object covers on the page (center origin, Fabric 7), ignoring rotation. */
export function boxOf(o: SerializedObject): { x: number; y: number; w: number; h: number } {
  const sx = Math.abs(Number(o.scaleX ?? 1)), sy = Math.abs(Number(o.scaleY ?? 1));
  const w = Number(o.width ?? (o.radius ? Number(o.radius) * 2 : 0)) * sx;
  const h = Number(o.height ?? (o.radius ? Number(o.radius) * 2 : 0)) * sy;
  const ox = o.originX === "left" ? 0 : o.originX === "right" ? 1 : 0.5;
  const oy = o.originY === "top" ? 0 : o.originY === "bottom" ? 1 : 0.5;
  return { x: Number(o.left ?? 0) - w * ox, y: Number(o.top ?? 0) - h * oy, w, h };
}

/** Why the first page cannot be sold as a ticket, or null. Every ticket must carry a scannable QR code. */
export function publishProblem(design: StudioDesign): string | null {
  const { doc } = design;
  const page = doc.pages[0];
  if (!page.objects.length) return "The ticket is empty. Start from a template, or add the event name, the date and a QR code.";
  const qrs = qrLayers(page);
  if (!qrs.length) return "Add the ticket QR code (Ticket details panel). Stewards scan it at the gate.";
  if (qrs.length > 1) return "Keep one ticket QR code on the ticket.";
  const qr = qrs[0];
  if (qr.visible === false || Number(qr.opacity ?? 1) < 0.95) return "The QR code is hidden or faded. Make it fully visible.";
  if (Math.abs(Number(qr.angle ?? 0)) % 90 > 0.5) return "Keep the QR code straight (rotate it back to 0°).";
  const b = boxOf(qr);
  const min = Math.max(120, Math.min(doc.width, doc.height) * 0.18);
  if (Math.min(b.w, b.h) < min - 0.5) return `Make the QR code at least ${Math.round(min)} px wide so phones can scan it.`;
  if (b.x < -1 || b.y < -1 || b.x + b.w > doc.width + 1 || b.y + b.h > doc.height + 1) return "Keep the whole QR code on the ticket.";
  return null;
}

/* ------------------------------------------------------------------ filling a design */

export type TicketData = {
  club: string; title: string; opponent?: string | null; startsAt: Date | string; venue?: string | null;
  price?: string; holder?: string; seat?: string; code?: string;
};

export function fieldValues(t: TicketData): Record<FieldKey, string> {
  const at = new Date(t.startsAt);
  const ok = !Number.isNaN(at.getTime());
  return {
    event: t.title,
    fixture: t.opponent ? `${t.club} v ${t.opponent}` : t.club,
    opponent: t.opponent || "Opponent to be confirmed",
    club: t.club,
    date: ok ? at.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "",
    time: ok ? at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) : "",
    venue: t.venue || "Venue to be confirmed",
    price: t.price ?? "",
    holder: t.holder ?? "Ticket holder",
    seat: t.seat ?? "Ticket 1 of 1",
    code: t.code ?? "TKT-SAMPLE",
  };
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 3).toUpperCase() || "FC";
}

/** Text with every {{field}} replaced. Unknown placeholders are left as typed. */
export function fillText(text: string, values: Record<FieldKey, string>): string {
  return text.replace(/\{\{\s*([a-z]+)\s*\}\}/g, (all, key: string) => (key in FIELDS ? values[key as FieldKey] : all));
}

/**
 * A copy of the page ready to render: placeholders filled, per-character styles kept only where the text did not
 * change (Fabric indexes them by character), the QR layer pointing at `qrSrc`.
 */
export function fillPage(page: PageData, values: Record<FieldKey, string>, qrSrc: string = QR_SAMPLE): PageData {
  const copy = structuredClone(page);
  const emptied = new Set<string>();
  walk(copy.objects, (o) => {
    if (isText(o) && typeof o.text === "string") {
      let next = fillText(o.text, values);
      if (next !== o.text) {
        // A field left empty (holder, seat and code on public artwork) takes its separators with it, or the line goes.
        next = next.replace(/^[\s·|,-]+|[\s·|,-]+$/g, "").replace(/(\s*·\s*){2,}/g, " · ");
        o.text = next; o.styles = [];
        if (!next.trim()) { o.visible = false; if (typeof o.name === "string") emptied.add(o.name); }
      }
    }
    if (isImage(o) && o.name === QR_NAME) o.src = qrSrc;
  });
  // Labels drawn above an emptied value ("HOLDER" over a blank name) go too.
  if (emptied.size) walk(copy.objects, (o) => { if (isText(o) && typeof o.name === "string" && emptied.has(o.name.replace(/ label$/, "")) && o.name.endsWith(" label")) o.visible = false; });
  return copy;
}

/**
 * The serialized image that replaces a crest placeholder: the logo scaled to fit inside the placeholder's box,
 * centred on it, on the same layer. `nw`/`nh` are the logo's natural size.
 */
export function crestImage(placeholder: SerializedObject, src: string, nw: number, nh: number): SerializedObject {
  const b = boxOf(placeholder);
  const s = Math.min(b.w / nw, b.h / nh);
  return {
    type: "Image", version: "7.4.0", src, crossOrigin: null, left: b.x + b.w / 2, top: b.y + b.h / 2, width: nw, height: nh,
    scaleX: s, scaleY: s, angle: 0, opacity: Number(placeholder.opacity ?? 1), cropX: 0, cropY: 0, name: CREST_NAME,
    id: typeof placeholder.id === "string" ? placeholder.id : undefined,
  };
}

/** Swaps crest placeholders for the club logo (top level of the page), and drops the initials drawn for clubs without one. */
export function placeCrest(page: PageData, logo: { src: string; width: number; height: number } | null): PageData {
  if (!logo) return page;
  const objects: SerializedObject[] = [];
  for (const o of page.objects) {
    if (o.name === CREST_INITIALS_NAME) continue;
    if (o.name === CREST_NAME && !isImage(o)) objects.push(crestImage(o, logo.src, logo.width, logo.height));
    else objects.push(o);
  }
  return { ...page, objects };
}

/** Whether the page still has a crest placeholder to fill. */
export function hasCrestPlaceholder(page: PageData) {
  return page.objects.some((o) => o.name === CREST_NAME && !isImage(o));
}
