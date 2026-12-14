import path from "node:path";
import sharp from "sharp";
import type { Canvas, CanvasRenderingContext2D as Ctx, Image } from "canvas";
import { canvasWithFonts } from "../ticket-render-core.ts";
import { drawElement, type Pics } from "./elements.ts";
import { boxBlur } from "./pixels.ts";
import { ELEMENTS, newElement, formatById, mix, normalizeSpec, rgb, templateById, type GraphicSpec, type PhotoPlacement } from "./spec.ts";

/**
 * Composites a graphic the way a retoucher would: photographic smoke, sparks and light on a dark base, the player lit
 * from the side with rim lights and a glow, chrome lettering, a vignette and film grain. Everything is drawn in design
 * units (the format's width and height) and scaled to the output width.
 */

export type ReadMedia = (key: string) => Promise<Buffer | null>;
type Rgb = [number, number, number];
type Layer = { c: Canvas; x: Ctx };

const PUBLIC = path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "graphics");
const FONT = { anton: '"Anton"', sans: '"Saira Condensed"', oswald: '"Oswald"', inter: '"Inter"' };
const css = (c: number[], a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/* ------------------------------------------------------------------ assets */

const images = new Map<string, Promise<Image>>();
async function cached(key: string, make: () => Promise<Buffer>): Promise<Image> {
  let hit = images.get(key);
  if (!hit) { hit = (async () => (await canvasWithFonts()).loadImage(await make()))(); images.set(key, hit); hit.catch(() => images.delete(key)); }
  return hit;
}
/** A built-in photographic texture as greyscale: tinted with the club's colours when drawn. */
const fx = (name: "smoke" | "embers") => cached(`gray:${name}`, () => sharp(path.join(PUBLIC, "fx", `${name}.jpg`)).greyscale().png().toBuffer());
const sample = (n: 1 | 2) => cached(`sample:${n}`, () => sharp(path.join(PUBLIC, "samples", `player-${n}.webp`)).png().toBuffer());

/** Applies a photo's look (brightness, contrast, colour) and tidies the cut-out's edge (grow or shrink, soften). */
async function tidy(bytes: Buffer, p: Pick<PhotoPlacement, "bright" | "contrast" | "sat" | "edge" | "soft">): Promise<Buffer> {
  let img = sharp(bytes).ensureAlpha();
  if (p.bright !== 1 || p.contrast !== 1 || p.sat !== 1) img = img.modulate({ brightness: p.bright, saturation: p.sat }).linear([p.contrast, p.contrast, p.contrast, 1], [128 * (1 - p.contrast), 128 * (1 - p.contrast), 128 * (1 - p.contrast), 0]);
  if (p.edge === 0 && p.soft === 0) return img.png().toBuffer();
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height, a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = data[i * 4 + 3] / 255;
  const r = Math.max(1, Math.round((p.soft * 0.012 + Math.abs(p.edge) * 0.01) * info.width));
  // A blurred matte pushed through a steep curve: moving its midpoint grows (+) or shrinks (-) the cut-out, and the gain sets how soft the edge is.
  const b = boxBlur(a, info.width, info.height, r), mid = 0.5 - p.edge * 0.3, gain = 2 + (1 - p.soft) * 8;
  for (let i = 0; i < n; i++) data[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, (b[i] - mid) * gain + 0.5)) * 255);
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}
async function playerImage(p: PhotoPlacement, fallback: 1 | 2, read: ReadMedia): Promise<Image> {
  const look = { bright: p.bright, contrast: p.contrast, sat: p.sat, edge: p.edge, soft: p.soft };
  const plain = look.bright === 1 && look.contrast === 1 && look.sat === 1 && look.edge === 0 && look.soft === 0;
  if (/^sample-[12]$/.test(p.key)) { const n = Number(p.key.slice(7)) as 1 | 2; return plain ? sample(n) : cached(`sample:${n}:${JSON.stringify(look)}`, async () => tidy(await sharp(path.join(PUBLIC, "samples", `player-${n}.webp`)).png().toBuffer(), look)); }
  if (p.key) {
    const bytes = await read(p.key).catch(() => null);
    if (bytes) return cached(`${p.key}:${JSON.stringify(look)}`, () => tidy(bytes, look));
  }
  return plain ? sample(fallback) : cached(`sample:${fallback}:${JSON.stringify(look)}`, async () => tidy(await sharp(path.join(PUBLIC, "samples", `player-${fallback}.webp`)).png().toBuffer(), look));
}

/* ------------------------------------------------------------------ canvas helpers */

type Env = { canvas: typeof import("canvas"); W: number; H: number; s: number; behind?: (c: Ctx) => void };

function layer(e: Env, w = e.W, h = e.H): Layer {
  const c = e.canvas.createCanvas(Math.max(1, Math.round(w * e.s)), Math.max(1, Math.round(h * e.s)));
  const x = c.getContext("2d"); x.scale(e.s, e.s); return { c, x };
}
const png = (c: Canvas) => c.toBuffer("image/png", { compressionLevel: 1 });

/** Gaussian blur (sigma in design units) of a layer, returned as a new layer. */
async function blurred(e: Env, l: Layer, sigma: number, w = e.W, h = e.H): Promise<Layer> {
  const out = layer(e, w, h);
  const img = await e.canvas.loadImage(await sharp(png(l.c)).blur(Math.max(0.3, sigma * e.s)).png({ compressionLevel: 1 }).toBuffer());
  out.x.drawImage(img, 0, 0, w, h); return out;
}
function blend(dst: Ctx, src: Canvas | Image, w: number, h: number, mode: GlobalCompositeOperation, alpha = 1, x = 0, y = 0) {
  if (alpha <= 0) return;
  dst.save(); dst.globalCompositeOperation = mode; dst.globalAlpha = clamp01(alpha); dst.drawImage(src, x, y, w, h); dst.restore();
}
/** Covers the whole picture with an image (like CSS object-fit: cover). */
function cover(x: Ctx, img: Image, W: number, H: number, fx = 0.5, fy = 0.5) {
  const r = Math.max(W / img.width, H / img.height), w = img.width * r, h = img.height * r;
  x.drawImage(img, (W - w) * fx, (H - h) * fy, w, h);
}
/** Greyscale photo × colour = the photo in that colour on black (a gradient map from black to the colour). */
function tinted(e: Env, img: Image, color: Rgb, fxp = 0.5, fyp = 0.5, flip = false): Layer {
  const l = layer(e);
  if (flip) { l.x.translate(e.W, 0); l.x.scale(-1, 1); }
  cover(l.x, img, e.W, e.H, fxp, fyp);
  if (flip) { l.x.setTransform(e.s, 0, 0, e.s, 0, 0); }
  l.x.globalCompositeOperation = "multiply"; l.x.fillStyle = css(color); l.x.fillRect(0, 0, e.W, e.H);
  return l;
}
function radial(x: Ctx, cx: number, cy: number, r: number, color: number[], a = 1) {
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, css(color, a)); g.addColorStop(0.5, css(color, a * 0.35)); g.addColorStop(1, css(color, 0));
  x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
}

/* ------------------------------------------------------------------ text */

type TextOpts = { family: string; weight?: "normal" | "bold"; x: number; y: number; maxW: number; maxH: number; align?: CanvasTextAlign; spacing?: number; skew?: number };
function setFont(x: Ctx, o: { family: string; weight?: string }, size: number) { x.font = `${o.weight ?? "normal"} ${size}px ${o.family}`; }
function width(x: Ctx, text: string, spacing: number) { return x.measureText(text).width + spacing * Math.max(0, text.length - 1); }
/** The largest font size at which the text fits the box. */
function fitSize(x: Ctx, text: string, o: TextOpts) {
  setFont(x, o, 100);
  const w100 = Math.max(1, width(x, text, 0) + (o.spacing ?? 0) * Math.max(0, text.length - 1) * 0.0);
  const sp = o.spacing ?? 0;
  let size = Math.min(o.maxH, (100 * (o.maxW - sp * Math.max(0, text.length - 1))) / w100);
  size = Math.max(8, size); setFont(x, o, size); return size;
}
function put(x: Ctx, text: string, px: number, py: number, spacing: number, how: "fill" | "stroke") {
  const draw = (t: string, tx: number) => (how === "fill" ? x.fillText(t, tx, py) : x.strokeText(t, tx, py));
  if (!spacing) { draw(text, px); return; }
  for (const ch of text) { draw(ch, px); px += x.measureText(ch).width + spacing; }
}
/**
 * Draws fitted text with a given paint. The text box is top-anchored (y is the top of the capitals).
 * Returns the top and bottom of the glyphs so callers can stack lines.
 */
function drawText(x: Ctx, text: string, o: TextOpts, paint: (top: number, bottom: number, size: number) => { fill?: CanvasGradient | string; stroke?: string; lineWidth?: number; shadow?: { color: string; blur: number; dx?: number; dy?: number; px?: number } }, scale: number) {
  const size = fitSize(x, text, o), sp = o.spacing ?? 0;
  const m = x.measureText("H"); const capH = m.actualBoundingBoxAscent || size * 0.72;
  const total = width(x, text, sp);
  const left = o.align === "center" ? o.x - total / 2 : o.align === "right" ? o.x - total : o.x;
  const base = o.y + capH;
  const p = paint(o.y, base, size);
  x.save(); x.textAlign = "left"; x.textBaseline = "alphabetic";
  if (o.skew) x.transform(1, 0, o.skew, 1, -o.skew * base, 0);
  if (p.shadow) { x.shadowColor = p.shadow.color; x.shadowBlur = p.shadow.blur * scale; x.shadowOffsetX = (p.shadow.dx ?? 0) * scale; x.shadowOffsetY = (p.shadow.dy ?? 0) * scale; }
  if (p.stroke) { x.strokeStyle = p.stroke; x.lineWidth = p.lineWidth ?? 3; x.lineJoin = "round"; put(x, text, left, base, sp, "stroke"); }
  if (p.fill) { x.fillStyle = p.fill; put(x, text, left, base, sp, "fill"); }
  x.restore();
  return { top: o.y, bottom: base, size, width: total, left };
}

function chromeGradient(x: Ctx, top: number, bottom: number): CanvasGradient {
  const g = x.createLinearGradient(0, top, 0, bottom), h = bottom - top;
  const stops: [number, string][] = [[0, "#46464c"], [0.05, "#fafafc"], [0.46, "#9698a0"], [0.5, "#3c3e46"], [0.8, "#c8cad2"], [1, "#ffffff"]];
  for (const [t, c] of stops) g.addColorStop(Math.min(1, Math.max(0, t + 0 * h)), c);
  return g;
}
function colourGradient(x: Ctx, top: number, bottom: number, a: string, b: string): CanvasGradient {
  const g = x.createLinearGradient(0, top, 0, bottom); g.addColorStop(0, "#ffffff"); g.addColorStop(0.55, a); g.addColorStop(1, b); return g;
}

/* ------------------------------------------------------------------ the player: relight, rim, glow */

/**
 * 2.5D relighting: surface normals are estimated from the blurred silhouette, so the body rounds off at its edges;
 * a main light, a coloured fill and a soft specular are then applied, and the photo is graded to sit in the scene.
 */
function relight(img: { width: number; height: number; data: Uint8ClampedArray }, spec: GraphicSpec, key: Rgb, fill: Rgb, pxScale: number) {
  const { width: w, height: h, data } = img, n = w * h;
  const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = data[i * 4 + 3] / 255;
  const m = Math.max(w, h), hgt = new Float32Array(n);
  for (const [r, wt] of [[0.006, 0.2], [0.017, 0.35], [0.046, 0.45]] as const) { const b = boxBlur(a, w, h, r * m); for (let i = 0; i < n; i++) hgt[i] += b[i] * wt; }
  const ang = (spec.light.angle * Math.PI) / 180;
  let lx = Math.sin(ang), ly = -0.5, lz = 0.65; const ln = Math.hypot(lx, ly, lz); lx /= ln; ly /= ln; lz /= ln;
  const k = 60 * (m / 1040), keyK = 1.1 * spec.light.key;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = i * 4;
    if (data[o + 3] === 0) continue;
    const gx = (hgt[y * w + Math.min(w - 1, x + 1)] - hgt[y * w + Math.max(0, x - 1)]) / 2, gy = (hgt[Math.min(h - 1, y + 1) * w + x] - hgt[Math.max(0, y - 1) * w + x]) / 2;
    let nx = -gx * k, ny = -gy * k, nz = 1; const nn = Math.hypot(nx, ny, nz); nx /= nn; ny /= nn; nz /= nn;
    const d = Math.max(0, nx * lx + ny * ly + nz * lz), back = Math.max(0, nx * -lx + ny * ly + nz * lz);
    const spc = 0.35 * Math.pow(d, 8) * spec.light.key;
    for (let c = 0; c < 3; c++) {
      let v = data[o + c] / 255;
      v = (v - 0.5) * 1.15 + 0.5; const lum = 0.5; v = lum + (v - lum) * 0.92;
      const kc = key[c] / 255, fc = fill[c] / 255;
      const light = 0.55 * (0.6 + 0.4 * fc) + keyK * d * kc + 0.35 * back * fc * 0.7;
      data[o + c] = Math.round(clamp01(v * light + spc * kc) * 255);
    }
  }
  void pxScale;
}

async function drawPlayer(e: Env, main: Layer, img: Image, spec: GraphicSpec, place: PhotoPlacement, box: { cx: number; bottom: number; h: number }, hot: Rgb, spark: Rgb, mirror = false) {
  mirror = mirror || place.flip;
  if (e.behind) { const f = e.behind; e.behind = undefined; f(main.x as Ctx); }
  const ph = box.h * place.scale, pw = (img.width / img.height) * ph;
  const x = box.cx - pw / 2 + (place.dx / 1000) * e.W, y = box.bottom - ph + (place.dy / 1000) * e.H;
  const pl = layer(e, pw, ph);
  if (mirror) { pl.x.translate(pw, 0); pl.x.scale(-1, 1); }
  pl.x.drawImage(img, 0, 0, pw, ph);
  if (mirror) pl.x.setTransform(e.s, 0, 0, e.s, 0, 0);
  const data = pl.x.getImageData(0, 0, pl.c.width, pl.c.height);
  const keyCol: Rgb = [255, 238, 218], fillCol = mix(hot, [255, 255, 255], 0.25) as Rgb;
  relight(data, spec, keyCol, fillCol, e.s); pl.x.putImageData(data, 0, 0);

  // Floor shadow, then the glow behind the player, then the player itself.
  const sh = layer(e); sh.x.fillStyle = "rgba(0,0,0,0.85)"; sh.x.beginPath(); sh.x.ellipse(x + pw / 2, y + ph - 4, pw * 0.42, ph * 0.025, 0, 0, Math.PI * 2); sh.x.fill();
  blend(main.x, (await blurred(e, sh, ph * 0.02)).c, e.W, e.H, "source-over", 0.9);
  const sil = layer(e); sil.x.drawImage(pl.c, x, y, pw, ph); sil.x.globalCompositeOperation = "source-in"; sil.x.fillStyle = css(hot); sil.x.fillRect(0, 0, e.W, e.H);
  blend(main.x, (await blurred(e, sil, ph * 0.04)).c, e.W, e.H, "lighter", 0.5 * spec.light.glow);
  main.x.drawImage(pl.c, x, y, pw, ph);

  // Rim lights: the strip of the silhouette facing each light, in the light's colour.
  const rimLight = async (color: Rgb, dx: number, dy: number, soft: number, amount: number) => {
    if (amount <= 0) return;
    const r = layer(e, pw, ph); r.x.drawImage(pl.c, 0, 0, pw, ph);
    r.x.globalCompositeOperation = "destination-out"; r.x.drawImage(pl.c, dx * (ph / 1040), dy * (ph / 1040), pw, ph);
    r.x.globalCompositeOperation = "source-in"; r.x.fillStyle = css(color); r.x.fillRect(0, 0, pw, ph);
    const b = await blurred(e, r, soft * (ph / 1040), pw, ph);
    for (let i = 0; i < 2; i++) blend(main.x, b.c, pw, ph, "lighter", Math.min(1, amount), x, y);
  };
  const side = Math.sign(Math.sin((spec.light.angle * Math.PI) / 180)) || -1;
  await rimLight(spark, -9 * side * -1, 3, 4, 0.9 * spec.light.rim);
  await rimLight([255, 240, 220], 7 * side * -1, 2, 3, 0.35 * spec.light.rim);
  return { x, y, w: pw, h: ph };
}

/* ------------------------------------------------------------------ finishing */

function beams(e: Env, color: Rgb, origins: [number, number, number][], spread = 0.1): Layer {
  const l = layer(e), R = Math.hypot(e.W, e.H) * 1.3;
  for (const [ox, oy, ang] of origins) for (const k of [1, 2]) {
    const a1 = ang - spread * k, a2 = ang + spread * k;
    const g = l.x.createLinearGradient(ox, oy, ox + Math.cos(ang) * R, oy + Math.sin(ang) * R);
    g.addColorStop(0, css(color, 0.5 / k)); g.addColorStop(0.7, css(color, 0.08 / k)); g.addColorStop(1, css(color, 0));
    l.x.fillStyle = g; l.x.beginPath(); l.x.moveTo(ox, oy); l.x.lineTo(ox + Math.cos(a1) * R, oy + Math.sin(a1) * R); l.x.lineTo(ox + Math.cos(a2) * R, oy + Math.sin(a2) * R); l.x.closePath(); l.x.fill();
  }
  return l;
}
function flare(x: Ctx, cx: number, cy: number, r: number, color: Rgb) {
  radial(x, cx, cy, r * 4, color, 0.9); radial(x, cx, cy, r, [255, 255, 255], 1);
  const g = x.createLinearGradient(cx - r * 9, cy, cx + r * 9, cy); g.addColorStop(0, css(color, 0)); g.addColorStop(0.5, css(color, 0.9)); g.addColorStop(1, css(color, 0));
  x.fillStyle = g; x.fillRect(cx - r * 9, cy - r * 0.07, r * 18, r * 0.14);
}
function finish(e: Env, main: Layer, spec: GraphicSpec, vig: number) {
  const { W, H } = e, x = main.x;
  x.save(); x.globalCompositeOperation = "multiply";
  const g = x.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.3, W / 2, H * 0.5, Math.max(W, H) * 0.78);
  g.addColorStop(0, "#fff"); g.addColorStop(1, css([255 * (1 - vig), 255 * (1 - vig), 255 * (1 - vig)])); x.fillStyle = g; x.fillRect(0, 0, W, H); x.restore();
  if (spec.fx.grain > 0) {
    const n = layer(e), d = n.x.getImageData(0, 0, n.c.width, n.c.height); let seed = 1234567;
    for (let i = 0; i < d.data.length; i += 4) { seed = (seed * 1664525 + 1013904223) >>> 0; const v = 128 + ((seed >>> 24) - 128) * 0.7; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    n.x.putImageData(d, 0, 0); blend(x, n.c, W, H, "overlay", 0.38 * spec.fx.grain);
  }
}
async function crest(e: Env, main: Layer, spec: GraphicSpec, read: ReadMedia, box: { x: number; y: number; s: number }) {
  if (!spec.crest) return;
  const bytes = await read(spec.crest).catch(() => null); if (!bytes) return;
  const img = await e.canvas.loadImage(await sharp(bytes).png().toBuffer()), r = Math.min(box.s / img.width, box.s / img.height);
  main.x.save(); main.x.shadowColor = "rgba(0,0,0,0.6)"; main.x.shadowBlur = 12 * e.s; main.x.drawImage(img, box.x, box.y, img.width * r, img.height * r); main.x.restore();
}

/* ------------------------------------------------------------------ Fight Night (players) */

async function fight(e: Env, spec: GraphicSpec, read: ReadMedia) {
  const { W, H } = e, T = spec.text, main = layer(e), x = main.x;
  const hot = rgb(spec.colors.primary) as Rgb, deep = rgb(spec.colors.secondary) as Rgb, spark = mix(hot, [255, 235, 190], 0.55) as Rgb;
  const ratio = H / W, wide = ratio < 0.95, sq = ratio >= 0.95 && ratio < 1.2;
  const img = await playerImage(spec.photo, 1, read);
  const asp = img.width / img.height;
  const ph = wide ? H * 0.98 : Math.min(H * (sq ? 0.78 : 0.77), (W * 0.95) / asp);
  const pcx = wide ? W * 0.73 : W / 2, bottom = wide ? H * 1.0 : H - H * (sq ? 0.1 : 0.089);
  const u = Math.min(W, H * (wide ? 1.5 : 0.8));

  x.fillStyle = css(deep.map((v) => v * 0.05)); x.fillRect(0, 0, W, H);
  const custom = await paintBackground(e, x, spec, read);
  if (!custom) radial(x, pcx, H * 0.42, Math.max(W, H) * 0.6, deep, 1);
  const smoke = tinted(e, await fx("smoke"), hot, wide ? 0.5 : 0.5, 0.5); blend(x, smoke.c, W, H, "screen", spec.fx.smoke * 1.35);
  const bm = await blurred(e, beams(e, hot, [[pcx - W * 0.35, -H * 0.06, 1.25], [pcx + W * 0.35, -H * 0.06, 1.89], [pcx, -H * 0.09, 1.57]]), H * 0.03);
  blend(x, bm.c, W, H, "screen", 0.8 * spec.fx.beams * 1.4);
  const emb = await fx("embers"), em = tinted(e, emb, spark, 0.4, 0.5); blend(x, em.c, W, H, "screen", spec.fx.embers);
  const ring = layer(e); ring.x.strokeStyle = css(hot, 0.95); ring.x.lineWidth = u * 0.01; ring.x.shadowColor = css(hot, 1); ring.x.shadowBlur = u * 0.03 * e.s;
  ring.x.beginPath(); ring.x.arc(pcx, H * (wide ? 0.5 : 0.41), Math.min(W, H) * (wide ? 0.42 : 0.37), 0, Math.PI * 2); ring.x.stroke(); blend(x, ring.c, W, H, "lighter", 0.9);

  if (wide) { x.save(); x.globalCompositeOperation = "multiply"; const g = x.createLinearGradient(0, 0, W * 0.62, 0); g.addColorStop(0, "#0a0606"); g.addColorStop(0.7, "#7a6a64"); g.addColorStop(1, "#fff"); x.fillStyle = g; x.fillRect(0, 0, W * 0.62, H); x.restore(); }
  // The big word, in chrome, with a glow in the primary colour.
  const word = T.word || "";
  const wb = wide ? { x: W * 0.05, y: H * 0.1, w: W * 0.5, h: H * 0.34, align: "left" as const } : { x: W / 2, y: H * (sq ? 0.03 : 0.03), w: W * 0.92, h: H * (sq ? 0.27 : 0.24), align: "center" as const };
  const wopts: TextOpts = { family: FONT.anton, x: wb.x, y: wb.y, maxW: wb.w, maxH: wb.h, align: wb.align };
  const glow = layer(e); drawText(glow.x, word, wopts, () => ({ fill: css(hot), stroke: css(hot), lineWidth: u * 0.02 }), e.s);
  blend(x, (await blurred(e, glow, u * 0.03)).c, W, H, "screen", 0.9);
  drawText(x, word, wopts, (t, b) => ({ stroke: "#14141a", lineWidth: u * 0.012, shadow: { color: "rgba(0,0,0,0.8)", blur: u * 0.014, dy: u * 0.01 }, fill: chromeGradient(x, t, b) }), e.s);

  await drawPlayer(e, main, img, spec, spec.photo, { cx: pcx, bottom, h: ph }, hot, spark);
  const fl = layer(e); flare(fl.x, pcx - W * (wide ? 0.2 : 0.35), H * 0.05, u * 0.04, hot); flare(fl.x, pcx + W * (wide ? 0.2 : 0.35), H * 0.05, u * 0.04, hot);
  blend(x, fl.c, W, H, "lighter", 0.9);
  blend(x, tinted(e, emb, spark, 0.6, 0.5, true).c, W, H, "screen", 0.22 * spec.fx.embers);

  // The name block sits on a shade that fades the player's legs into black.
  const bot = H * 0.68;
  if (!wide) { x.save(); x.globalCompositeOperation = "multiply"; const g = x.createLinearGradient(0, bot, 0, H); g.addColorStop(0, "#fff"); g.addColorStop(0.2, "#281410"); g.addColorStop(1, "#0a0606"); x.fillStyle = g; x.fillRect(0, bot, W, H - bot); x.restore(); }
  const nx = wide ? W * 0.05 : W / 2, align = wide ? "left" as const : "center" as const;
  const nameY = wide ? H * 0.52 : H * 0.79 - u * 0.05;
  const nm = drawText(x, T.name || "", { family: FONT.anton, x: nx, y: nameY, maxW: wide ? W * 0.43 : W * 0.88, maxH: u * (wide ? 0.13 : 0.1), align }, (t, b) => ({ shadow: { color: "rgba(0,0,0,0.9)", blur: u * 0.01, dy: u * 0.006 }, fill: colourGradient(x, t, b, "#ffffff", css(spark)) }), e.s);
  const barH = u * 0.045, barY = nm.bottom + u * 0.025, barW = Math.min(wide ? W * 0.42 : W * 0.54, 700 * (u / 1080));
  const bx = wide ? nx : W / 2 - barW / 2;
  x.save(); const bg = x.createLinearGradient(0, barY, 0, barY + barH); bg.addColorStop(0, css(hot)); bg.addColorStop(1, css(deep)); x.fillStyle = bg;
  x.beginPath(); x.moveTo(bx + barH * 0.4, barY); x.lineTo(bx + barW, barY); x.lineTo(bx + barW - barH * 0.4, barY + barH); x.lineTo(bx, barY + barH); x.closePath(); x.fill(); x.restore();
  drawText(x, T.line || "", { family: FONT.oswald, weight: "bold", x: bx + barW / 2, y: barY + barH * 0.2, maxW: barW * 0.86, maxH: barH * 0.6, align: "center", spacing: u * 0.003 }, () => ({ fill: "#fff" }), e.s);
  drawText(x, T.club || "", { family: FONT.oswald, x: wide ? nx : W / 2, y: barY + barH + u * 0.03, maxW: wide ? W * 0.42 : W * 0.6, maxH: u * 0.03, align, spacing: u * 0.009 }, () => ({ fill: "rgba(255,232,214,0.85)" }), e.s);
  await crest(e, main, spec, read, { x: W * 0.04, y: H * 0.04, s: u * 0.09 });
  finish(e, main, spec, 0.6);
  return main.c;
}

/* ------------------------------------------------------------------ Broadcast (match day) */

async function broadcast(e: Env, spec: GraphicSpec, read: ReadMedia) {
  const { W, H } = e, T = spec.text, main = layer(e), x = main.x, tpl = templateById(spec.template)!;
  const c1 = rgb(spec.colors.primary) as Rgb, c2 = rgb(spec.colors.secondary) as Rgb;
  const base = c1.map((v, i) => v * 0.06 + [4, 6, 24][i]) as Rgb;
  const ratio = H / W, wide = ratio < 0.95, sq = ratio >= 0.95 && ratio < 1.2;
  const two = tpl.players === 2;
  const u = Math.min(W, H * (wide ? 1.6 : 0.8));

  const bgG = x.createLinearGradient(0, 0, 0, H); bgG.addColorStop(0, css(base)); bgG.addColorStop(1, css(base.map((v) => v / 3))); x.fillStyle = bgG; x.fillRect(0, 0, W, H);
  const custom = await paintBackground(e, x, spec, read);
  if (!custom) radial(x, W / 2, H * 0.42, Math.max(W, H) * 0.62, c1.map((v, i) => v * 0.5 + [0, 0, 50][i]) as Rgb, 1);
  blend(x, tinted(e, await fx("smoke"), c1, 0.6, 0.5).c, W, H, "screen", spec.fx.smoke * 1.1);
  // Light streaks, with a second pass in the secondary colour offset to one side.
  const st = layer(e); st.x.fillStyle = "#fff";
  for (const [x0, w] of [[-0.18, 0.024], [-0.055, 0.008], [0.35, 0.013], [0.7, 0.006], [0.83, 0.02]] as const) {
    st.x.beginPath(); st.x.moveTo(x0 * W, H); st.x.lineTo((x0 + w) * W, H); st.x.lineTo((x0 + w) * W + H * 0.52, 0); st.x.lineTo(x0 * W + H * 0.52, 0); st.x.closePath(); st.x.fill();
  }
  const stc = layer(e); stc.x.drawImage(st.c, 0, 0, W, H); stc.x.globalCompositeOperation = "source-in"; stc.x.fillStyle = css(c1); stc.x.fillRect(0, 0, W, H);
  blend(x, stc.c, W, H, "screen", 0.5 * spec.fx.beams * 1.6);
  const std = layer(e); std.x.drawImage(st.c, 0, 0, W, H); std.x.globalCompositeOperation = "source-in"; std.x.fillStyle = css(c2); std.x.fillRect(0, 0, W, H);
  blend(x, (await blurred(e, std, u * 0.03)).c, W, H, "screen", 0.4 * spec.fx.beams * 1.6, u * 0.055, 0);
  blend(x, (await blurred(e, beams(e, c1, [[W * 0.13, -H * 0.04, 1.2], [W * 0.87, -H * 0.04, 1.95]]), H * 0.03)).c, W, H, "screen", 0.7 * spec.fx.beams * 1.4);
  // A perspective grid floor for depth.
  const gr = layer(e); gr.x.strokeStyle = "#fff"; gr.x.lineWidth = 2;
  const fy = H * (wide ? 0.82 : 0.71);
  for (let i = -12; i <= 12; i++) { gr.x.beginPath(); gr.x.moveTo(W / 2 + i * W * 0.028, fy); gr.x.lineTo(W / 2 + i * W * 0.24, H); gr.x.stroke(); }
  for (let k = 0; k < 8; k++) { const y = fy + Math.pow(k, 1.7) * (H - fy) * 0.07; gr.x.beginPath(); gr.x.moveTo(0, y); gr.x.lineTo(W, y); gr.x.stroke(); }
  gr.x.globalCompositeOperation = "source-in"; gr.x.fillStyle = css(c1); gr.x.fillRect(0, 0, W, H);
  gr.x.globalCompositeOperation = "destination-in"; const fade = gr.x.createLinearGradient(0, fy, 0, H); fade.addColorStop(0, "rgba(0,0,0,0)"); fade.addColorStop(1, "rgba(0,0,0,1)"); gr.x.fillStyle = fade; gr.x.fillRect(0, fy, W, H - fy);
  blend(x, gr.c, W, H, "screen", 0.7);

  // Words.
  const left = wide && !two;
  const topBox = wide ? { x: left ? W * 0.05 : W / 2, y: H * 0.08, w: left ? W * 0.56 : W * 0.42, h: H * 0.32, a: left ? "left" as const : "center" as const } : { x: W / 2, y: H * 0.022, w: W * 0.82, h: H * 0.22, a: "center" as const };
  const skew = -0.18;
  const topO: TextOpts = { family: FONT.sans, weight: "bold", x: topBox.x, y: topBox.y, maxW: topBox.w, maxH: topBox.h, align: topBox.a, skew };
  const gl = layer(e); drawText(gl.x, T.top || "", topO, () => ({ fill: css(c1), stroke: css(c1), lineWidth: u * 0.02 }), e.s);
  blend(x, (await blurred(e, gl, u * 0.03)).c, W, H, "screen", 0.8);
  const tm = drawText(x, T.top || "", topO, (t, b) => { const g = x.createLinearGradient(0, t, 0, b); g.addColorStop(0, "#fff"); g.addColorStop(0.25, "#e6f5ff"); g.addColorStop(0.5, css(c1)); g.addColorStop(1, css(c1)); return { fill: g }; }, e.s);
  drawText(x, T.bottom || "", { ...topO, x: topBox.x + (left ? 0 : u * 0.02), y: tm.bottom + H * 0.035, maxH: topBox.h * 0.95 }, () => ({ stroke: "#fff", lineWidth: Math.max(2, u * 0.004) }), e.s);

  // Players.
  const pcx = (n: number) => W * n;
  const hMax = H * (wide ? 0.97 : sq ? 0.62 : 0.667);
  if (two) {
    const a = await playerImage(spec.photo, 1, read), b = await playerImage(spec.photo2, 2, read);
    const fit = (img: Image, h: number) => Math.min(h, (W * (wide ? 0.34 : 0.5)) / (img.width / img.height));
    const h1 = fit(a, hMax), h2 = fit(b, hMax), bot = H * (wide ? 1.0 : 0.874);
    const w1 = (a.width / a.height) * h1 * spec.photo.scale, w2 = (b.width / b.height) * h2 * spec.photo2.scale;
    await drawPlayer(e, main, a, { ...spec, light: { ...spec.light, angle: spec.light.angle } }, spec.photo, { cx: wide ? W * 0.13 : w1 / 2 - W * 0.04, bottom: bot, h: h1 }, c1, c2);
    await drawPlayer(e, main, b, { ...spec, light: { ...spec.light, angle: -spec.light.angle } }, spec.photo2, { cx: wide ? W * 0.87 : W - w2 / 2 + W * 0.04, bottom: bot, h: h2 }, c2, c1);
  } else {
    const a = await playerImage(spec.photo, 2, read);
    const h1 = Math.min(wide ? H * 0.97 : H * 0.72, (W * (wide ? 0.4 : 0.9)) / (a.width / a.height));
    await drawPlayer(e, main, a, spec, spec.photo, { cx: wide ? W * 0.76 : W / 2, bottom: H * (wide ? 1.0 : 0.889), h: h1 }, c1, c2, false);
  }
  // The middle word (VS or the score).
  if (two && T.mid && !wide) {
    const mid: TextOpts = { family: FONT.sans, weight: "bold", x: W / 2, y: H * 0.46, maxW: W * 0.34, maxH: H * 0.15, align: "center", skew };
    const g = layer(e); drawText(g.x, T.mid, mid, () => ({ fill: "#fff", stroke: "#fff", lineWidth: u * 0.02 }), e.s); blend(x, (await blurred(e, g, u * 0.02)).c, W, H, "screen", 0.9);
    drawText(x, T.mid, mid, () => ({ fill: "#fff" }), e.s);
  }
  // The glass panel: the picture behind it blurred and darkened, a bright rim, the teams and the details.
  const pn = wide ? (left ? { x: W * 0.05, y: H * 0.7, w: W * 0.52, h: H * 0.22 } : { x: W * 0.25, y: H * 0.72, w: W * 0.5, h: H * 0.22 }) : { x: W * 0.055, y: H * (sq ? 0.79 : 0.8), w: W * 0.89, h: H * (sq ? 0.17 : 0.163) };
  const snap = await blurred(e, main, u * 0.025);
  x.save(); x.beginPath(); x.roundRect(pn.x, pn.y, pn.w, pn.h, u * 0.024); x.clip();
  x.drawImage(snap.c, 0, 0, W, H); x.globalCompositeOperation = "multiply"; x.fillStyle = "rgba(120,130,160,1)"; x.fillRect(pn.x, pn.y, pn.w, pn.h);
  x.globalCompositeOperation = "screen"; x.fillStyle = css(base.map((v) => v * 1.6), 0.7); x.fillRect(pn.x, pn.y, pn.w, pn.h); x.restore();
  x.save(); x.strokeStyle = css(c1, 0.85); x.lineWidth = Math.max(2, u * 0.003); x.beginPath(); x.roundRect(pn.x, pn.y, pn.w, pn.h, u * 0.024); x.stroke();
  x.fillStyle = css(c1); x.fillRect(pn.x + u * 0.024, pn.y, pn.w - u * 0.048, Math.max(3, u * 0.004)); x.restore();
  const th = pn.h * 0.36, ty = pn.y + pn.h * 0.1;
  const half = pn.w * 0.31;
  drawText(x, T.home || "", { family: FONT.sans, weight: "bold", x: pn.x + pn.w * 0.27, y: ty, maxW: half, maxH: th, align: "center" }, () => ({ fill: "#fff" }), e.s);
  drawText(x, T.away || "", { family: FONT.sans, weight: "bold", x: pn.x + pn.w * 0.73, y: ty, maxW: half, maxH: th, align: "center" }, () => ({ fill: "#fff" }), e.s);
  const midTxt = !two || wide ? T.mid || "" : tpl.id === "full-time" ? T.mid : T.mid ? "VS" : "";
  drawText(x, midTxt, { family: FONT.sans, weight: "bold", x: pn.x + pn.w / 2, y: ty, maxW: pn.w * 0.16, maxH: th, align: "center" }, () => ({ fill: css(c1) }), e.s);
  drawText(x, T.sub || "", { family: FONT.inter, weight: "bold", x: pn.x + pn.w / 2, y: pn.y + pn.h * 0.62, maxW: pn.w * 0.88, maxH: pn.h * 0.17, align: "center", spacing: u * 0.002 }, () => ({ fill: "rgba(214,232,255,0.95)" }), e.s);
  await crest(e, main, spec, read, { x: W * 0.04, y: H * 0.04, s: u * 0.09 });
  void pcx;
  finish(e, main, spec, 0.45);
  return main.c;
}

/* ------------------------------------------------------------------ entry */

/** Renders a spec to a PNG at `width` pixels wide (the height follows the format). */
export async function renderGraphic(input: unknown, read: ReadMedia, width?: number): Promise<Buffer> {
  const spec = normalizeSpec(input), f = formatById(spec.format), t = templateById(spec.template)!;
  const canvas = await canvasWithFonts();
  const w = Math.min(4000, Math.max(120, Math.round(width ?? f.w)));
  const e: Env = { canvas, W: f.w, H: f.h, s: w / f.w };
  // Pictures are loaded first; elements marked "behind the player" are drawn by drawPlayer just before the player.
  const pics: Pics = new Map();
  for (const el of spec.elements) if (el.kind === "image" && el.img && !el.hide) {
    const bytes = await read(el.img).catch(() => null);
    if (bytes) pics.set(el.id, await canvas.loadImage(await elementPicture(bytes, el, spec.colors.primary)));
  }
  const back = spec.elements.filter((el) => el.behind);
  if (back.length) e.behind = (c) => { c.save(); for (const el of back) drawElement(c, el, f.w, f.h, pics); c.restore(); };
  const out = t.family === "fight" ? await fight(e, spec, read) : await broadcast(e, spec, read);
  const front = spec.elements.filter((el) => !el.behind || e.behind);
  if (front.length) { const cx = out.getContext("2d") as Ctx; cx.save(); for (const el of front) drawElement(cx, el, f.w, f.h, pics); cx.restore(); }
  return png(out);
}

/** A picture layer's look: a one-click filter, then brightness, contrast, colour and blur (done once, in sharp, before drawing). */
async function elementPicture(bytes: Buffer, el: { bright: number; contrast: number; sat: number; blur: number; filter: string }, primary: string) {
  let img = sharp(bytes).ensureAlpha().resize({ width: 1600, withoutEnlargement: true });
  const [pr, pg, pb] = rgb(primary);
  if (el.filter === "bw") img = img.greyscale();
  else if (el.filter === "warm") img = img.recomb([[1.12, 0.04, 0], [0, 1, 0], [0, 0.02, 0.82]]);
  else if (el.filter === "cool") img = img.recomb([[0.86, 0, 0], [0, 1, 0.04], [0.02, 0.06, 1.18]]);
  else if (el.filter === "vivid") img = img.modulate({ saturation: 1.45 }).linear(1.12, -12);
  else if (el.filter === "fade") img = img.modulate({ saturation: 0.8 }).linear(0.82, 34);
  else if (el.filter === "duotone") img = img.greyscale().linear(1.15, -8).tint({ r: pr, g: pg, b: pb });
  if (el.bright !== 1 || el.sat !== 1) img = img.modulate({ brightness: el.bright, saturation: el.sat });
  if (el.contrast !== 1) img = img.linear([el.contrast, el.contrast, el.contrast, 1], [128 * (1 - el.contrast), 128 * (1 - el.contrast), 128 * (1 - el.contrast), 0]);
  if (el.blur > 0.02) img = img.blur(Math.max(0.3, el.blur * 12));
  return img.png().toBuffer();
}

/** Replaces the template's backdrop with a colour, a gradient or a picture. Returns true when it painted. */
async function paintBackground(e: Env, x: Ctx, spec: GraphicSpec, read: ReadMedia): Promise<boolean> {
  const b = spec.bg, { W, H } = e;
  if (b.mode === "solid") { x.fillStyle = b.color; x.fillRect(0, 0, W, H); return true; }
  if (b.mode === "gradient") {
    const a = (b.angle * Math.PI) / 180, dx = Math.sin(a), dy = -Math.cos(a), r = (Math.abs(dx * W) + Math.abs(dy * H)) / 2;
    const g = x.createLinearGradient(W / 2 - dx * r, H / 2 - dy * r, W / 2 + dx * r, H / 2 + dy * r); g.addColorStop(0, b.color); g.addColorStop(1, b.color2); x.fillStyle = g; x.fillRect(0, 0, W, H); return true;
  }
  if (b.mode === "photo" && b.key) {
    const bytes = await read(b.key).catch(() => null);
    if (bytes) { const img = await e.canvas.loadImage(await sharp(bytes).png().toBuffer()); cover(x, img, W, H); x.fillStyle = `rgba(0,0,0,${b.dim})`; x.fillRect(0, 0, W, H); return true; }
  }
  return false;
}

/** A small thumbnail of one element on a dark swatch, for the studio's element library. */
export async function renderElementPreview(index: number, color: string, secondary: string, width = 240): Promise<Buffer> {
  const d = ELEMENTS[index]; if (!d) throw new Error("unknown element");
  const canvas = await canvasWithFonts();
  const W = 600, H = 400, c = canvas.createCanvas(width, Math.round((width * H) / W)), x = c.getContext("2d");
  x.scale(width / W, width / W);
  x.fillStyle = "#1f1f1f"; x.fillRect(0, 0, W, H);
  const fit = Math.min(0.84 * W, (0.74 * H) / Math.max(d.aspect, 0.05)), el = { ...newElement(d, color, secondary, "p"), w: Math.min(1000, (fit / W) * 1000) };
  drawElement(x, el, W, H);
  return png(c);
}
