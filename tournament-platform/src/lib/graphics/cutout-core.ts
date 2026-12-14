import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { boxBlur } from "./pixels.ts";

/**
 * Background removal, run on our own server.
 *
 * Engine 1 is BiRefNet-lite (MIT licence, Hugging Face "onnx-community/BiRefNet_lite-ONNX"): it keeps hair, fingers, boots
 * and a ball whole. It is 114 MB, so it is not in git: it is fetched once into GRAPHICS_MODEL_DIR (default .data/models).
 * Engine 2 is MODNet (Apache-2.0, 6.6 MB, kept in models/modnet): used when BiRefNet cannot be loaded.
 * A clean-up pass then rebuilds the colour of every edge pixel from the person's own colours, so no green or blue fringe
 * from the old background survives against a dark poster.
 */

const ROOT = process.cwd();
const MODEL_DIR = process.env.GRAPHICS_MODEL_DIR ?? path.join(/*turbopackIgnore: true*/ ROOT, ".data", "models");
const HF = "https://huggingface.co/onnx-community/BiRefNet_lite-ONNX/resolve/main";
const FILES: [string, string, number][] = [["config.json", "config.json", 20], ["preprocessor_config.json", "preprocessor_config.json", 20], ["onnx/model_fp16.onnx", "onnx/model_fp16.onnx", 100e6]];

async function download(url: string, to: string, min: number) {
  if (fs.existsSync(to) && fs.statSync(to).size >= min) return;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok || !res.body) throw new Error(`model download failed: ${res.status}`);
  const tmp = `${to}.${process.pid}.part`;
  await fs.promises.writeFile(tmp, Buffer.from(await res.arrayBuffer()));
  if (fs.statSync(tmp).size < min) { fs.rmSync(tmp, { force: true }); throw new Error("model download was incomplete"); }
  fs.renameSync(tmp, to);
}

type Tf = typeof import("@huggingface/transformers");
type Engine = { kind: "birefnet" | "modnet"; run: (rgb: Buffer, w: number, h: number) => Promise<Uint8Array | Float32Array>; size: number };
const engines: Partial<Record<Quality, Promise<Engine>>> = {};
export type Quality = "best" | "fast";

async function loadEngine(quality: Quality = "best"): Promise<Engine> {
  const tf: Tf = await import("@huggingface/transformers");
  tf.env.allowRemoteModels = false;
  try {
    if (quality === "fast") throw new Error("fast requested");
    const dir = path.join(MODEL_DIR, "birefnet-lite");
    for (const [remote, local, min] of FILES) await download(`${HF}/${remote}`, path.join(dir, local), min);
    tf.env.localModelPath = `${MODEL_DIR}${path.sep}`;
    const model = await tf.AutoModel.from_pretrained("birefnet-lite", { dtype: "fp16" });
    const proc = await tf.AutoProcessor.from_pretrained("birefnet-lite");
    return {
      kind: "birefnet", size: 1024,
      async run(rgb, w, h) {
        const { pixel_values } = await proc(new tf.RawImage(new Uint8ClampedArray(rgb), w, h, 3));
        const out = await model({ input_image: pixel_values });
        return (out[Object.keys(out)[0]] as { sigmoid(): { mul(n: number): { to(t: string): { data: Uint8Array } } } }).sigmoid().mul(255).to("uint8").data;
      },
    };
  } catch (err) {
    if (quality !== "fast") console.warn("graphics: BiRefNet unavailable, using the basic cut-out model", err);
    tf.env.localModelPath = `${path.join(/*turbopackIgnore: true*/ ROOT, "models")}${path.sep}`;
    const pipe = await tf.pipeline("background-removal", "modnet", { dtype: "q8" });
    return {
      kind: "modnet", size: 0,
      async run(rgb, w, h) {
        const res = (await pipe(new tf.RawImage(new Uint8ClampedArray(rgb), w, h, 3))) as unknown as { channels: number; data: Uint8ClampedArray; width: number; height: number };
        const a = new Uint8Array(res.width * res.height); for (let i = 0; i < a.length; i++) a[i] = res.data[i * res.channels + res.channels - 1];
        return a;
      },
    };
  }
}

let queue: Promise<unknown> = Promise.resolve();
/** One cut-out at a time: each takes several seconds of CPU and about a gigabyte of memory. */
function exclusive<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job); queue = run.catch(() => undefined); return run;
}

/** Rebuilds the colour of semi-transparent edge pixels from nearby solid pixels (multi-scale), so no old background shows in the edge. */
function decontaminate(rgb: Float32Array, alpha: Float32Array, w: number, h: number) {
  const n = w * h, solid = new Float32Array(n);
  for (let i = 0; i < n; i++) solid[i] = alpha[i] > 0.95 ? 1 : 0;
  const out = Float32Array.from(rgb);
  const done = new Uint8Array(n);
  for (const r of [2, 4, 8, 16, 32]) {
    const den = boxBlur(solid, w, h, r), est: Float32Array[] = [];
    for (let c = 0; c < 3; c++) { const ch = new Float32Array(n); for (let i = 0; i < n; i++) ch[i] = rgb[i * 3 + c] * solid[i]; est.push(boxBlur(ch, w, h, r)); }
    for (let i = 0; i < n; i++) {
      if (alpha[i] >= 0.95 || done[i] || den[i] < 0.02 || alpha[i] <= 0.01) continue;
      for (let c = 0; c < 3; c++) out[i * 3 + c] = est[c][i] / den[i];
      done[i] = 1;
    }
    for (let i = 0; i < n; i++) if (done[i]) solid[i] = Math.max(solid[i], Math.min(1, den[i] * 4));
  }
  // Keep the original colour wherever the pixel is nearly opaque.
  for (let i = 0; i < n; i++) { const k = Math.min(1, Math.max(0, (alpha[i] - 0.85) / 0.15)); for (let c = 0; c < 3; c++) out[i * 3 + c] = out[i * 3 + c] * (1 - k) + rgb[i * 3 + c] * k; }
  return out;
}

/** The person (or whatever is in front) cut out of a photo, as a transparent PNG trimmed to its edges. */
export async function cutOut(bytes: Buffer, quality: Quality = "best", maxEdge = 1800): Promise<{ png: Buffer; engine: "birefnet" | "modnet" }> {
  const src = sharp(bytes, { failOn: "none" }).rotate().resize({ width: maxEdge, height: maxEdge, fit: "inside", withoutEnlargement: true }).removeAlpha();
  const { data, info } = await src.raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  return exclusive(async () => {
    const slot = (engines[quality] ??= loadEngine(quality)); slot.catch(() => { delete engines[quality]; });
    const eng = await slot;
    const raw = await eng.run(data, w, h);
    const side = eng.kind === "birefnet" ? 1024 : Math.round(Math.sqrt(raw.length));
    const mask = await sharp(Buffer.from(raw.buffer, raw.byteOffset, side * side), { raw: { width: side, height: side, channels: 1 } }).resize(w, h, { fit: "fill", kernel: "lanczos3" }).extractChannel(0).raw().toBuffer();
    const n = w * h, alpha = new Float32Array(n), rgb = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { alpha[i] = Math.min(1, Math.max(0, (mask[i] / 255 - 0.04) / 0.92)); rgb[i * 3] = data[i * 3]; rgb[i * 3 + 1] = data[i * 3 + 1]; rgb[i * 3 + 2] = data[i * 3 + 2]; }
    const fg = decontaminate(rgb, alpha, w, h);
    const rgba = Buffer.alloc(n * 4);
    for (let i = 0; i < n; i++) { rgba[i * 4] = fg[i * 3]; rgba[i * 4 + 1] = fg[i * 3 + 1]; rgba[i * 4 + 2] = fg[i * 3 + 2]; rgba[i * 4 + 3] = Math.round(alpha[i] * 255); }
    // Crop to where the picture is (alpha above a whisper), with a small margin.
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (rgba[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0 || y1 <= y0) throw new Error("No person found in that photo. Try one with the player clearly in front.");
    const pad = Math.round(Math.max(w, h) * 0.004);
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
    const png = await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }).png({ compressionLevel: 6 }).toBuffer();
    return { png, engine: eng.kind };
  });
}
