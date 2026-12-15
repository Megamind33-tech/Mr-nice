import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { processVideo, removeDerivedFiles } from "@/lib/video-process";
import { announceVideo } from "@/lib/notify";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { clubForArea } from "@/lib/club-studio";
import { getClubByOwner, getMatch, getMatchVideos, videoIsPublic } from "@/lib/data";
import { storage } from "@/lib/storage";

const MAX_BYTES = 300 * 1024 * 1024; // 300 MB per video
const MAX_VIDEOS_PER_MATCH = 3;

type Kind = { ext: "mp4" | "webm" | "mov"; mime: string };

/** Identify the real file type from its first bytes, ignoring the filename and declared type. */
function sniff(b: Uint8Array): Kind | null {
  if (b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { ext: "webm", mime: "video/webm" };
  if (b.length >= 12 && String.fromCharCode(b[4], b[5], b[6], b[7]) === "ftyp") {
    const brand = String.fromCharCode(b[8], b[9], b[10], b[11]);
    return brand === "qt  " ? { ext: "mov", mime: "video/quicktime" } : { ext: "mp4", mime: "video/mp4" };
  }
  return null;
}

const json = (body: object, status = 200) => Response.json(body, { status });

export async function POST(request: Request, ctx: RouteContext<"/api/matches/[id]/video">) {
  const { id } = await ctx.params;

  const user = await getUser();
  if (!user) return json({ error: "Sign in to upload." }, 401);
  const club = await clubForArea(user.id, "media");
  const match = await getMatch(id);
  if (!club || !match || match.clubId !== club.id) return json({ error: "Match not found." }, 404);

  if ((await getMatchVideos(match.id)).length >= MAX_VIDEOS_PER_MATCH) return json({ error: `A match can have up to ${MAX_VIDEOS_PER_MATCH} videos.` }, 400);

  const declared = Number(request.headers.get("content-length"));
  if (!Number.isFinite(declared) || declared <= 0) return json({ error: "Missing file size." }, 411);
  if (declared > MAX_BYTES) return json({ error: "Video is too large. The limit is 300 MB." }, 413);
  if (!request.body) return json({ error: "No file received." }, 400);

  const reader = request.body.getReader();
  let head = new Uint8Array(0);
  const pending: Uint8Array[] = [];
  while (head.length < 12) {
    const { done, value } = await reader.read();
    if (done) break;
    pending.push(value);
    const merged = new Uint8Array(head.length + value.length);
    merged.set(head); merged.set(value, head.length);
    head = merged;
  }
  const kind = sniff(head);
  if (!kind) {
    await reader.cancel();
    return json({ error: "This file is not a supported video. Use MP4, MOV or WebM." }, 415);
  }

  const key = `${randomUUID()}.${kind.ext}`;
  const out = await storage.create(key);
  let total = 0;
  try {
    for (const chunk of pending) { total += chunk.length; await out.write(chunk); }
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_BYTES) throw new Error("TOO_LARGE");
      await out.write(value);
    }
    await out.end();
  } catch (e) {
    await out.abort();
    return e instanceof Error && e.message === "TOO_LARGE" ? json({ error: "Video is too large. The limit is 300 MB." }, 413) : json({ error: "Upload failed. Please try again." }, 500);
  }

  const db = await getDb();
  const [row] = await db.insert(schema.matchVideos).values({ matchId: match.id, storageKey: key, mime: kind.mime, sizeBytes: total }).returning({ id: schema.matchVideos.id });
  after(async () => { await processVideo(row.id); await announceVideo(row.id); }); // length, poster and lower-resolution copies when ffmpeg is installed
  return json({ ok: true, videoId: row.id });
}

/** Library details for a video the club owns: title, description, length and poster frame. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/matches/[id]/video">) {
  const { id } = await ctx.params;
  const user = await getUser();
  if (!user) return json({ error: "Sign in." }, 401);
  const club = await clubForArea(user.id, "media");
  const match = await getMatch(id);
  if (!club || !match || match.clubId !== club.id) return json({ error: "Not found." }, 404);
  const body = (await request.json().catch(() => null)) as { videoId?: string; title?: string; description?: string; durationSec?: number; thumbKey?: string } | null;
  const v = (await getMatchVideos(match.id)).find((x) => x.id === body?.videoId);
  if (!body || !v) return json({ error: "Not found." }, 404);
  const patch: Partial<typeof schema.matchVideos.$inferInsert> = {};
  if (typeof body.title === "string") patch.title = body.title.trim().slice(0, 120) || null;
  if (typeof body.description === "string") patch.description = body.description.trim().slice(0, 2000) || null;
  if (typeof body.durationSec === "number" && body.durationSec > 0 && body.durationSec < 6 * 3600) patch.durationSec = Math.round(body.durationSec);
  // Posters are public images, so restricted footage (minors without guardian consent) never gets one.
  if (typeof body.thumbKey === "string" && /^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(body.thumbKey) && videoIsPublic(match)) {
    if (v.thumbKey) await storage.remove(v.thumbKey);
    patch.thumbKey = body.thumbKey;
  }
  if (Object.keys(patch).length === 0) return json({ ok: true });
  const db = await getDb();
  await db.update(schema.matchVideos).set(patch).where(eq(schema.matchVideos.id, v.id));
  return json({ ok: true });
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/matches/[id]/video">) {
  const { id } = await ctx.params;
  const videoId = new URL(request.url).searchParams.get("videoId") ?? "";
  const user = await getUser();
  if (!user) return json({ error: "Sign in." }, 401);
  const club = await getClubByOwner(user.id);
  const match = await getMatch(id);
  if (!club || !match || match.clubId !== club.id) return json({ error: "Not found." }, 404);
  const db = await getDb();
  const videos = await getMatchVideos(match.id);
  const v = videos.find((x) => x.id === videoId);
  if (!v) return json({ error: "Not found." }, 404);
  await removeDerivedFiles([v.id]);
  await db.delete(schema.matchVideos).where(eq(schema.matchVideos.id, v.id));
  await storage.remove(v.storageKey);
  if (v.thumbKey) await storage.remove(v.thumbKey);
  return json({ ok: true });
}
