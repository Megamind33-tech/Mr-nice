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
const KEY_RE = /^[a-f0-9-]{36}\.(mp4|webm|mov|ts|jpg|png|webp|json)$/;

function filePath(key: string) {
  if (!KEY_RE.test(key)) throw new Error("Invalid storage key");
  return path.join(/*turbopackIgnore: true*/ ROOT, key);
}

const local = {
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

/**
 * S3-compatible object storage (Cloudflare R2, AWS S3, Backblaze B2, MinIO). Enabled by setting S3_BUCKET.
 * Env: S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_REGION (default "auto"), S3_ENDPOINT (R2/MinIO), S3_FORCE_PATH_STYLE=1.
 */
type Writer = { write: (chunk: Uint8Array) => Promise<void>; end: () => Promise<void>; abort: () => Promise<void> };
let s3cache: Promise<{ client: import("@aws-sdk/client-s3").S3Client; sdk: typeof import("@aws-sdk/client-s3"); lib: typeof import("@aws-sdk/lib-storage") }> | null = null;
function s3() {
  s3cache ??= (async () => {
    const sdk = await import("@aws-sdk/client-s3");
    const lib = await import("@aws-sdk/lib-storage");
    const client = new sdk.S3Client({
      region: process.env.S3_REGION ?? "auto", endpoint: process.env.S3_ENDPOINT || undefined, forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "1",
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "", secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "" },
    });
    return { client, sdk, lib };
  })();
  return s3cache;
}
const BUCKET = () => process.env.S3_BUCKET ?? "";

const remote = {
  isValidKey: (key: string) => KEY_RE.test(key),
  async create(key: string): Promise<Writer> {
    if (!KEY_RE.test(key)) throw new Error("Invalid storage key");
    const { client, lib } = await s3();
    const { PassThrough } = await import("node:stream");
    const pass = new PassThrough();
    const mime = key.endsWith(".mp4") ? "video/mp4" : key.endsWith(".webm") ? "video/webm" : key.endsWith(".mov") ? "video/quicktime" : key.endsWith(".ts") ? "video/mp2t" : key.endsWith(".png") ? "image/png" : key.endsWith(".webp") ? "image/webp" : "image/jpeg";
    const up = new lib.Upload({ client, params: { Bucket: BUCKET(), Key: key, Body: pass, ContentType: mime }, queueSize: 3, partSize: 8 * 1024 * 1024 });
    const done = up.done();
    done.catch(() => {}); // surfaced from end()
    return {
      write: (chunk) => new Promise<void>((resolve, reject) => { pass.once("error", reject); if (pass.write(chunk)) resolve(); else pass.once("drain", resolve); }),
      end: async () => { pass.end(); await done; },
      abort: async () => { pass.destroy(); try { await up.abort(); } catch { /* already finished */ } try { await client.send(new (await s3()).sdk.DeleteObjectCommand({ Bucket: BUCKET(), Key: key })); } catch { /* nothing to delete */ } },
    };
  },
  async open(key: string, range?: { start: number; end?: number }): Promise<Opened | null> {
    if (!KEY_RE.test(key)) return null;
    const { client, sdk } = await s3();
    try {
      const head = await client.send(new sdk.HeadObjectCommand({ Bucket: BUCKET(), Key: key }));
      const size = head.ContentLength ?? 0;
      const start = Math.max(0, range?.start ?? 0), end = Math.min(size - 1, range?.end ?? size - 1);
      if (start > end) return null;
      const obj = await client.send(new sdk.GetObjectCommand({ Bucket: BUCKET(), Key: key, Range: `bytes=${start}-${end}` }));
      return { stream: obj.Body as unknown as Readable, size, start, end };
    } catch { return null; }
  },
  async remove(key: string) {
    if (!KEY_RE.test(key)) return;
    const { client, sdk } = await s3();
    await client.send(new sdk.DeleteObjectCommand({ Bucket: BUCKET(), Key: key }));
  },
};

export const storage: typeof local = process.env.S3_BUCKET ? (remote as unknown as typeof local) : local;
