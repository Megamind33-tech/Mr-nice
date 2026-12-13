import { Readable } from "node:stream";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { getClubByOwner, getMatch, videoIsPublic } from "@/lib/data";
import { storage } from "@/lib/storage";
import { videoAccess } from "@/lib/media-data";

/** Streams match video with HTTP Range support so players can seek. */
export async function GET(request: Request, ctx: RouteContext<"/media/[key]">) {
  const { key } = await ctx.params;
  if (!storage.isValidKey(key)) return new Response("Not found", { status: 404 });

  const imageExt = /\.(jpg|png|webp)$/.exec(key)?.[1];
  if (imageExt) {
    const opened = await storage.open(key);
    if (!opened) return new Response("Not found", { status: 404 });
    const mime = imageExt === "jpg" ? "image/jpeg" : imageExt === "png" ? "image/png" : "image/webp";
    return new Response(Readable.toWeb(opened.stream) as ReadableStream, {
      headers: { "Content-Type": mime, "Content-Length": String(opened.size), "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=86400" },
    });
  }

  const db = await getDb();
  let [video] = await db.select().from(schema.matchVideos).where(eq(schema.matchVideos.storageKey, key));
  if (!video) {
    // A rendition inherits the visibility rules of the video it belongs to.
    const [r] = await db.select().from(schema.videoRenditions).where(eq(schema.videoRenditions.storageKey, key));
    const [parent] = r ? await db.select().from(schema.matchVideos).where(eq(schema.matchVideos.id, r.videoId)) : [];
    if (!r || !parent) return new Response("Not found", { status: 404 });
    video = { ...parent, storageKey: r.storageKey, mime: r.mime, sizeBytes: r.sizeBytes };
  }
  const match = await getMatch(video.matchId);
  if (!match) return new Response("Not found", { status: 404 });

  let isPublic = videoIsPublic(match) && !video.hidden;
  if (!isPublic) {
    // Restricted footage (minors without guardian consent): only the posting club may watch it.
    const user = await getUser();
    const club = user ? await getClubByOwner(user.id) : null;
    if (!club || club.id !== match.clubId) return new Response("Not found", { status: 404 });
    isPublic = false;
  }

  // Pay-per-view: the file itself is locked, whoever has its link. Never cached by shared caches.
  const priced = video.priceMinor !== null;
  if (priced) {
    const user = await getUser();
    if (!(await videoAccess({ id: video.id, priceMinor: video.priceMinor, clubId: match.clubId }, user))) return new Response("Pay to watch this video", { status: 403, headers: { "Cache-Control": "private, no-store" } });
    isPublic = false;
  }

  let range: { start: number; end?: number } | undefined;
  const header = request.headers.get("range");
  if (header) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(header);
    if (!m || (m[1] === "" && m[2] === "")) return new Response("Bad range", { status: 416 });
    if (m[1] === "") {
      const suffix = Number(m[2]);
      range = { start: Math.max(0, video.sizeBytes - suffix) };
    } else range = { start: Number(m[1]), end: m[2] ? Number(m[2]) : undefined };
  }

  const opened = await storage.open(key, range);
  if (!opened) return new Response("Range not satisfiable", { status: 416, headers: { "Content-Range": `bytes */${video.sizeBytes}` } });

  const headers: Record<string, string> = {
    "Content-Type": video.mime,
    "Accept-Ranges": "bytes",
    "Content-Length": String(opened.end - opened.start + 1),
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": isPublic ? "public, max-age=3600" : "private, no-store",
  };
  if (range) headers["Content-Range"] = `bytes ${opened.start}-${opened.end}/${opened.size}`;
  return new Response(Readable.toWeb(opened.stream) as ReadableStream, { status: range ? 206 : 200, headers });
}
