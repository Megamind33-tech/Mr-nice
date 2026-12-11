import "server-only";
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { storage } from "@/lib/storage";

/**
 * Optional server-side video processing with ffmpeg: length, a poster frame, lower-resolution renditions and a
 * browser-friendly H.264 copy of uploads that browsers cannot play (some MOV/HEVC files). If ffmpeg is not installed the
 * video is simply left as uploaded (processing = "unavailable") and the browser-side poster/length capture still applies.
 */
let available: boolean | undefined;
export function ffmpegAvailable() {
  available ??= ["ffmpeg", "ffprobe"].every((b) => spawnSync(b, ["-version"], { stdio: "ignore" }).status === 0);
  return available;
}

const TIMEOUT_MS = 20 * 60 * 1000;
function run(cmd: string, args: string[]) {
  return new Promise<string>((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    const timer = setTimeout(() => p.kill("SIGKILL"), TIMEOUT_MS);
    p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err = (err + d).slice(-2000)));
    p.on("error", (e) => { clearTimeout(timer); reject(e); });
    p.on("close", (code) => { clearTimeout(timer); if (code === 0) resolve(out); else reject(new Error(`${cmd} exited ${code}: ${err.slice(-300)}`)); });
  });
}

async function toStorage(file: string, key: string) {
  const w = await storage.create(key);
  try { for await (const chunk of fs.createReadStream(file)) await w.write(chunk as Uint8Array); await w.end(); } catch (e) { await w.abort(); throw e; }
  return (await fs.promises.stat(file)).size;
}

export async function processVideo(videoId: string) {
  const db = await getDb();
  const [v] = await db.select().from(schema.matchVideos).where(eq(schema.matchVideos.id, videoId));
  if (!v) return;
  if (!ffmpegAvailable()) { await db.update(schema.matchVideos).set({ processing: "unavailable" }).where(eq(schema.matchVideos.id, videoId)); return; }
  await db.update(schema.matchVideos).set({ processing: "processing" }).where(eq(schema.matchVideos.id, videoId));
  const [m] = await db.select().from(schema.matches).where(eq(schema.matches.id, v.matchId));
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "vid-"));
  try {
    const src = path.join(dir, `src.${v.storageKey.split(".").pop()}`);
    const opened = await storage.open(v.storageKey);
    if (!opened) throw new Error("source missing");
    await pipeline(opened.stream, fs.createWriteStream(src));

    const probe = JSON.parse(await run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name,width,height:format=duration", "-of", "json", src]));
    const stream = probe.streams?.[0]; const height: number = stream?.height ?? 0; const codec: string = stream?.codec_name ?? "";
    const duration = Number(probe.format?.duration);
    if (!stream || !height) throw new Error("no video stream");

    const patch: Partial<typeof schema.matchVideos.$inferInsert> = { sourceHeight: height };
    if (!v.durationSec && Number.isFinite(duration) && duration > 0) patch.durationSec = Math.round(duration);

    // Poster frame (only for footage that may be public: posters are public images).
    const publicFootage = m && (!m.involvesMinors || m.guardianConsentVideo);
    const [fresh] = await db.select({ thumbKey: schema.matchVideos.thumbKey }).from(schema.matchVideos).where(eq(schema.matchVideos.id, videoId));
    if (publicFootage && !fresh?.thumbKey) {
      const jpg = path.join(dir, "poster.jpg");
      const at = Number.isFinite(duration) && duration > 2 ? Math.min(duration * 0.1, 30) : 0;
      await run("ffmpeg", ["-nostdin", "-v", "error", "-ss", String(at), "-i", src, "-frames:v", "1", "-vf", "scale=640:-2", "-q:v", "4", jpg]);
      const key = `${randomUUID()}.jpg`; await toStorage(jpg, key); patch.thumbKey = key;
    }

    // Renditions: 360p and 720p below the source height, plus a web-safe copy when the upload is not browser friendly.
    const webSafe = /^(h264|vp8|vp9|av1)$/.test(codec) && !v.storageKey.endsWith(".mov");
    const heights = new Set([360, 720].filter((h) => h < height - 20));
    if (!webSafe) heights.add(Math.min(height, 1080));
    for (const h of [...heights].sort((a, b) => a - b)) {
      const out = path.join(dir, `r${h}.mp4`);
      await run("ffmpeg", ["-nostdin", "-v", "error", "-i", src, "-vf", `scale=-2:${h}`, "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-threads", "2", out]);
      const key = `${randomUUID()}.mp4`; const size = await toStorage(out, key);
      await db.insert(schema.videoRenditions).values({ videoId, storageKey: key, height: h, sizeBytes: size });
      await fs.promises.rm(out, { force: true });
    }
    patch.processing = "done";
    await db.update(schema.matchVideos).set(patch).where(eq(schema.matchVideos.id, videoId));
  } catch (e) {
    console.error("video processing failed", videoId, e instanceof Error ? e.message : e);
    await db.update(schema.matchVideos).set({ processing: "failed" }).where(eq(schema.matchVideos.id, videoId));
  } finally {
    await fs.promises.rm(dir, { recursive: true, force: true });
  }
}

/** Removes every stored file belonging to videos (renditions and posters; the caller removes the originals). */
export async function removeDerivedFiles(videoIds: string[]) {
  if (videoIds.length === 0) return;
  const db = await getDb();
  const rs = await db.select({ key: schema.videoRenditions.storageKey }).from(schema.videoRenditions).where(inArray(schema.videoRenditions.videoId, videoIds));
  for (const r of rs) await storage.remove(r.key).catch(() => {});
}
