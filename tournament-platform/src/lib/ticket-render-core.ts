import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import QRCode from "qrcode";
import { FONTS } from "../vendor/lumio/design/fonts.ts";
import type { DesignDoc, PageBackground, PageData, SerializedObject } from "../vendor/lumio/design/types.ts";
import { fillPage, hasCrestPlaceholder, placeCrest, QR_SAMPLE, QR_SAMPLE_PX, type FieldKey } from "./ticket-studio-design/index.ts";

/**
 * Core of the ticket renderer (no Next.js or storage imports, so tests can run it).
 *
 * Renders ticket designs on the server with the same engine the studio edits them with (Fabric.js, through its
 * Node build on node-canvas), so the club website, the ticket marketplace and every issued ticket show exactly what
 * the club designed: the same fonts, the data filled in, and a real QR code on each issued ticket.
 */

/* ------------------------------------------------------------------ fonts */

/** WOFF 1.0 to a plain sfnt (TTF/OTF): node-canvas registers font files, and Fontsource ships web fonts. */
function woffToSfnt(buf: Buffer): Buffer {
  if (buf.readUInt32BE(0) !== 0x774f4646) throw new Error("Not a WOFF file");
  const flavor = buf.readUInt32BE(4), numTables = buf.readUInt16BE(12);
  const entrySelector = Math.floor(Math.log2(numTables)), searchRange = 2 ** entrySelector * 16;
  const header = Buffer.alloc(12 + numTables * 16);
  header.writeUInt32BE(flavor, 0); header.writeUInt16BE(numTables, 4); header.writeUInt16BE(searchRange, 6);
  header.writeUInt16BE(entrySelector, 8); header.writeUInt16BE(numTables * 16 - searchRange, 10);
  const parts: Buffer[] = [header];
  let offset = header.length;
  for (let i = 0; i < numTables; i++) {
    const o = 44 + i * 20;
    const tag = buf.readUInt32BE(o), at = buf.readUInt32BE(o + 4), compLength = buf.readUInt32BE(o + 8), origLength = buf.readUInt32BE(o + 12), checksum = buf.readUInt32BE(o + 16);
    const raw = buf.subarray(at, at + compLength);
    const data = compLength < origLength ? zlib.inflateSync(raw) : raw;
    const h = 12 + i * 16;
    header.writeUInt32BE(tag, h); header.writeUInt32BE(checksum, h + 4); header.writeUInt32BE(offset, h + 8); header.writeUInt32BE(origLength, h + 12);
    const pad = (4 - (data.length % 4)) % 4;
    parts.push(Buffer.from(data), Buffer.alloc(pad));
    offset += data.length + pad;
  }
  return Buffer.concat(parts);
}

type Canvas = typeof import("canvas");
type Fabric = typeof import("fabric/node");
let engine: Promise<{ canvas: Canvas; fabric: Fabric }> | null = null;

/** Loads node-canvas, registers every studio font, then loads Fabric. Once per process. */
function load() {
  engine ??= (async () => {
    const canvas = (await import("canvas")) as unknown as Canvas;
    const dir = path.join(os.tmpdir(), "gsn-ticket-fonts");
    fs.mkdirSync(dir, { recursive: true });
    const root = path.join(/*turbopackIgnore: true*/ process.cwd(), "node_modules", "@fontsource");
    for (const f of FONTS) {
      const faces: [string, "normal" | "italic"][] = [["400", "normal"]];
      if (f.bold) faces.push(["700", "normal"]);
      if (f.italic) faces.push(["400", "italic"]);
      if (f.bold && f.italic) faces.push(["700", "italic"]);
      for (const [weight, style] of faces) {
        const src = path.join(root, f.pkg, "files", `${f.pkg}-latin-${weight}-${style}.woff`);
        const out = path.join(dir, `${f.pkg}-${weight}-${style}.ttf`);
        try {
          if (!fs.existsSync(out)) fs.writeFileSync(out, woffToSfnt(fs.readFileSync(src)));
          canvas.registerFont(out, { family: f.family, weight: weight === "700" ? "bold" : "normal", style });
        } catch (err) {
          console.warn(`ticket fonts: could not register ${f.family} ${weight} ${style}`, err);
        }
      }
    }
    const fabric = (await import("fabric/node")) as Fabric;
    return { canvas, fabric };
  })();
  return engine;
}

/* ------------------------------------------------------------------ images */

const MEDIA = /^(?:https?:\/\/[^/]+)?\/media\/([0-9a-f-]{36}\.(jpg|png|webp))$/;
const MIME = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;

/** Reads a stored club image by its storage key. Supplied by the caller (the app reads its file storage). */
export type ReadMedia = (key: string) => Promise<Buffer | null>;

/** Built-in sample photos shipped with the app (graphics templates), read from public/. */
const SAMPLE_PHOTO = /^\/graphics\/samples\/([a-z0-9-]+\.webp)$/;

const samples = new Map<string, string>();

/** node-canvas reads PNG and JPEG only: WebP is converted to PNG first. */
async function asDataUrl(bytes: Buffer, ext: keyof typeof MIME) {
  if (ext !== "webp") return `data:${MIME[ext]};base64,${bytes.toString("base64")}`;
  const sharp = (await import("sharp")).default;
  return `data:image/png;base64,${(await sharp(bytes).png().toBuffer()).toString("base64")}`;
}

async function mediaDataUrl(src: string, readMedia: ReadMedia): Promise<string | null> {
  const sample = SAMPLE_PHOTO.exec(src);
  if (sample) {
    const hit = samples.get(sample[1]);
    if (hit) return hit;
    try { const url = await asDataUrl(await fs.promises.readFile(path.join(process.cwd(), "public", "graphics", "samples", sample[1])), "webp"); samples.set(sample[1], url); return url; } catch { return null; }
  }
  const m = MEDIA.exec(src);
  if (!m) return null;
  const bytes = await readMedia(m[1]);
  return bytes ? asDataUrl(bytes, m[2] as keyof typeof MIME) : null;
}

/** Points club images at inline data so Fabric can load them in Node. Missing images are left out. */
async function inlineMedia(objects: SerializedObject[], readMedia: ReadMedia): Promise<SerializedObject[]> {
  const out: SerializedObject[] = [];
  for (const o of objects) {
    const next = { ...o };
    if (typeof next.src === "string" && (MEDIA.test(next.src) || SAMPLE_PHOTO.test(next.src))) {
      const data = await mediaDataUrl(next.src, readMedia);
      if (!data) continue;
      next.src = data;
    }
    if (Array.isArray(next.objects)) next.objects = await inlineMedia(next.objects as SerializedObject[], readMedia);
    if (next.clipPath && typeof next.clipPath === "object") next.clipPath = (await inlineMedia([next.clipPath as SerializedObject], readMedia))[0];
    out.push(next);
  }
  return out;
}

/* ------------------------------------------------------------------ render */

function background(fabric: Fabric, bg: PageBackground, width: number, height: number) {
  if (typeof bg === "string") return bg;
  const rad = ((bg.angle - 90) * Math.PI) / 180;
  const cx = width / 2, cy = height / 2;
  const half = (Math.abs(width * Math.cos(rad)) + Math.abs(height * Math.sin(rad))) / 2;
  return new fabric.Gradient({
    type: "linear", gradientUnits: "pixels",
    coords: { x1: cx - Math.cos(rad) * half, y1: cy - Math.sin(rad) * half, x2: cx + Math.cos(rad) * half, y2: cy + Math.sin(rad) * half },
    colorStops: bg.stops.map((s) => ({ offset: s.offset, color: s.color })),
  });
}

/**
 * Text that grew when its placeholders were filled keeps the box the designer drew: the font steps down until the
 * text fits in as many lines as were typed, and the box keeps its top edge.
 */
type Fit = { fitLines?: number; fitWidth?: number; fitTop?: number };

/**
 * Marks text with placeholders with the line count, width and top edge the designer gave it, before filling.
 * Documents saved by the editor carry the typed height; template objects carry an estimate (see builders.text).
 */
function markFit(objects: SerializedObject[]): SerializedObject[] {
  return objects.map((o) => {
    if (typeof o.text !== "string" || !/\{\{\s*[a-z]+\s*\}\}/.test(o.text)) return o;
    const lines = o.text.split("\n").length;
    const fs = Number(o.fontSize ?? 40), lh = Number(o.lineHeight ?? 1.16), sy = Math.abs(Number(o.scaleY ?? 1));
    const typed = (typeof o.height === "number" ? o.height : fs * 1.13 + (lines - 1) * fs * lh * 1.13) * sy;
    const oy = o.originY === "top" ? 0 : o.originY === "bottom" ? 1 : 0.5;
    return { ...o, fitLines: Math.max(lines, Number(o.maxLines) || 0), fitWidth: Number(o.width ?? 0), fitTop: Number(o.top ?? 0) - typed * oy };
  });
}

/**
 * Text that grew when its placeholders were filled keeps the box the designer drew: the font steps down until the
 * text fits in as many lines as were typed and in the typed width, and the text keeps its top edge.
 */
function fitFilledText(fabric: Fabric, objects: InstanceType<Fabric["FabricObject"]>[]) {
  for (const obj of objects) {
    const want = obj as unknown as Fit;
    if (!(obj instanceof fabric.Textbox) || !want.fitLines || !want.fitWidth || want.fitTop === undefined) continue;
    const min = obj.fontSize * 0.4;
    let guard = 0;
    while ((obj.textLines.length > want.fitLines || obj.width > want.fitWidth + 0.5) && obj.fontSize > min && guard++ < 60) {
      obj.set({ fontSize: obj.fontSize * 0.95, width: want.fitWidth });
      obj.initDimensions();
    }
    const oy = obj.originY === "top" ? 0 : obj.originY === "bottom" ? 1 : 0.5;
    obj.set({ top: want.fitTop + obj.height * obj.scaleY * oy });
    obj.setCoords();
  }
}

export type RenderInput = {
  doc: DesignDoc;
  values: Record<FieldKey, string>;
  /** The issued ticket's code. Without it the sample QR stays, so a preview can't be used to get in. */
  qr?: string | null;
  /** Club logo storage key, for crest placeholders. */
  logoKey?: string | null;
  /** Output width in pixels (height follows). */
  width?: number;
};

const cache = new Map<string, Buffer>();
const CACHE_MAX = 200;

/** The ticket's first page as a PNG. */
export async function renderTicketPng(input: RenderInput, readMedia: ReadMedia): Promise<Buffer> {
  const { doc, values } = input;
  const outW = Math.round(Math.min(Math.max(input.width ?? doc.width, 200), 2400));
  const key = createHash("sha256").update(JSON.stringify([doc.width, doc.height, doc.pages[0], values, input.qr ?? null, input.logoKey ?? null, outW])).digest("hex");
  const hit = cache.get(key);
  if (hit) { cache.delete(key); cache.set(key, hit); return hit; }

  const { canvas, fabric } = await load();
  const qrSrc = input.qr ? await QRCode.toDataURL(input.qr, { margin: 1, width: QR_SAMPLE_PX, errorCorrectionLevel: "M" }) : QR_SAMPLE;
  let page: PageData = fillPage({ ...doc.pages[0], objects: markFit(doc.pages[0].objects) }, values, qrSrc);
  if (input.logoKey && hasCrestPlaceholder(page)) {
    const bytes = await readMedia(input.logoKey);
    if (bytes) {
      try {
        const img = await canvas.loadImage(bytes);
        const ext = input.logoKey.split(".").pop() as keyof typeof MIME;
        page = placeCrest(page, { src: `data:${MIME[ext] ?? "image/png"};base64,${bytes.toString("base64")}`, width: img.width, height: img.height });
      } catch { /* an unreadable logo keeps the initials */ }
    }
  }
  const objectsIn = await inlineMedia(page.objects, readMedia);

  const sc = new fabric.StaticCanvas(undefined, { width: doc.width, height: doc.height, enableRetinaScaling: false, renderOnAddRemove: false });
  try {
    const results = await Promise.allSettled(objectsIn.map((o) => fabric.util.enlivenObjects([o])));
    const objs: InstanceType<Fabric["FabricObject"]>[] = [];
    for (const r of results) if (r.status === "fulfilled" && r.value.length) objs.push(r.value[0] as InstanceType<Fabric["FabricObject"]>);
    fitFilledText(fabric, objs);
    sc.add(...objs);
    sc.backgroundColor = background(fabric, page.background, doc.width, doc.height);
    const scale = outW / doc.width;
    sc.setDimensions({ width: outW, height: Math.round(doc.height * scale) });
    sc.setZoom(scale);
    sc.renderAll();
    const png = (sc.getNodeCanvas() as unknown as { toBuffer(mime: "image/png"): Buffer }).toBuffer("image/png");
    cache.set(key, png);
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
    return png;
  } finally {
    sc.dispose();
  }
}
