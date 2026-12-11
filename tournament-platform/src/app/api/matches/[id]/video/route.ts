import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { getClubByOwner, getMatch, getMatchVideos } from "@/lib/data";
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
  const club = await getClubByOwner(user.id);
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
  await db.insert(schema.matchVideos).values({ matchId: match.id, storageKey: key, mime: kind.mime, sizeBytes: total });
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
  await db.delete(schema.matchVideos).where(eq(schema.matchVideos.id, v.id));
  await storage.remove(v.storageKey);
  return json({ ok: true });
}
