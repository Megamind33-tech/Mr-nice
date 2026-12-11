import "server-only";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";

/**
 * File storage behind a small interface so the backend can change without touching the app.
 * Today: local disk (development and single-server hosting).
 * Production at scale: add an S3-compatible adapter (Cloudflare R2, AWS S3, Backblaze B2) with the same methods.
 */
export type Opened = { stream: Readable; size: number; start: number; end: number };

const ROOT = process.env.UPLOAD_DIR ?? path.join(/*turbopackIgnore: true*/ process.cwd(), ".data", "uploads");
const KEY_RE = /^[a-f0-9-]{36}\.(mp4|webm|mov|jpg|png|webp)$/;

function filePath(key: string) {
  if (!KEY_RE.test(key)) throw new Error("Invalid storage key");
  return path.join(/*turbopackIgnore: true*/ ROOT, key);
}

export const storage = {
  isValidKey: (key: string) => KEY_RE.test(key),

  /** Opens a writer. Caller writes chunks then calls end(); abort() deletes the partial file. */
  async create(key: string) {
    const file = filePath(key);
    await fs.promises.mkdir(/*turbopackIgnore: true*/ ROOT, { recursive: true });
    const ws = fs.createWriteStream(/*turbopackIgnore: true*/ file, { flags: "wx" });
    return {
      write: (chunk: Uint8Array) =>
        new Promise<void>((resolve, reject) => {
          ws.write(chunk, (err) => (err ? reject(err) : resolve()));
        }),
      end: () => new Promise<void>((resolve, reject) => { ws.once("error", reject); ws.end(resolve); }),
      abort: async () => { ws.destroy(); await fs.promises.rm(/*turbopackIgnore: true*/ file, { force: true }); },
    };
  },

  async open(key: string, range?: { start: number; end?: number }): Promise<Opened | null> {
    const file = filePath(key);
    let size: number;
    try { size = (await fs.promises.stat(/*turbopackIgnore: true*/ file)).size; } catch { return null; }
    const start = Math.max(0, range?.start ?? 0);
    const end = Math.min(size - 1, range?.end ?? size - 1);
    if (start > end) return null;
    return { stream: fs.createReadStream(/*turbopackIgnore: true*/ file, { start, end }), size, start, end };
  },

  async remove(key: string) {
    await fs.promises.rm(filePath(key), { force: true });
  },
};

export { Readable };
