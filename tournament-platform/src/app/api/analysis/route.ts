import { randomUUID } from "node:crypto";
import { normaliseSpeed } from "@/lib/analysis-speed";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { clubForArea } from "@/lib/club-studio";
import { getMatch } from "@/lib/data";
import { storage } from "@/lib/storage";
import { usageThisMonth, playerMonthlyVideos } from "@/lib/analysis-usage";
import { ageFrom } from "@/lib/player-onboarding-options";

const MAX_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB: a full match filmed from the stand
const MAX_OPEN_JOBS = 5;

type Kind = { ext: "mp4" | "webm" | "mov"; mime: string };
function sniff(b: Uint8Array): Kind | null {
  if (b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { ext: "webm", mime: "video/webm" };
  if (b.length >= 12 && String.fromCharCode(b[4], b[5], b[6], b[7]) === "ftyp") {
    return String.fromCharCode(b[8], b[9], b[10], b[11]) === "qt  " ? { ext: "mov", mime: "video/quicktime" } : { ext: "mp4", mime: "video/mp4" };
  }
  return null;
}
const json = (body: object, status = 200) => Response.json(body, { status });

/** Upload a match video for analysis. The body is the raw file; ?title= and ?matchId= describe it. */
export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return json({ error: "Sign in to upload." }, 401);
  const club = await clubForArea(user.id, "squad");
  // No squad seat: a player may send their own footage. It is private to them, and they confirm which figure is them.
  const [own] = club ? [] : await (await getDb()).select().from(schema.players).where(eq(schema.players.userId, user.id));
  if (!club && !own) return json({ error: "Only coaches and squad staff can send video for analysis." }, 403);
  if (own && ageFrom(own.dateOfBirth) < 18 && !own.guardianConsent) return json({ error: "Your parent or guardian has to confirm your profile before you can send video." }, 403);

  const url = new URL(request.url);
  const title = (url.searchParams.get("title") ?? "").trim().slice(0, 120) || "Match video";
  const matchId = url.searchParams.get("matchId");
  let match = null;
  if (own && matchId) return json({ error: "Your own footage is not tied to an official match." }, 400);
  if (matchId && club) {
    match = await getMatch(matchId);
    if (!match || match.clubId !== club.id) return json({ error: "Match not found." }, 404);
  }

  // The club says it may film and analyse this match (venue, league and the other side's rules vary), once per upload.
  if (url.searchParams.get("rights") !== "1") return json({ error: "Confirm that you have the right to film and analyse this match." }, 400);
  const db = await getDb();
  const scope = club ? eq(schema.analysisJobs.clubId, club.id) : eq(schema.analysisJobs.ownerPlayerId, own.id);
  if (club) {
    const used = await usageThisMonth(club.id);
    if (used.capMinutes && used.left !== null && used.left <= 0) return json({ error: `Your club has used its ${used.capMinutes} video minutes for this month. More can be analysed next month.` }, 429);
  } else {
    // A player's own footage is limited so one person cannot use the shared machine: a few videos a month, one waiting at a time.
    const from = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
    const mineThisMonth = (await db.select({ at: schema.analysisJobs.createdAt }).from(schema.analysisJobs).where(scope)).filter((r) => r.at >= from).length;
    if (mineThisMonth >= playerMonthlyVideos()) return json({ error: `You have sent ${playerMonthlyVideos()} videos this month, which is the limit for a player account. You can send more next month.` }, 429);
  }
  const open = (await db.select({ s: schema.analysisJobs.status }).from(schema.analysisJobs).where(scope)).filter((r) => ["queued", "tracking", "project_queued", "projecting"].includes(r.s)).length;
  const maxOpen = club ? MAX_OPEN_JOBS : 1;
  if (open >= maxOpen) return json({ error: `You already have ${maxOpen} ${maxOpen === 1 ? "video" : "videos"} waiting. Let ${maxOpen === 1 ? "it" : "some"} finish first.` }, 429);

  const declared = Number(request.headers.get("content-length"));
  if (!Number.isFinite(declared) || declared <= 0) return json({ error: "Missing file size." }, 411);
  if (declared > MAX_BYTES) return json({ error: "Video is too large. The limit is 2 GB." }, 413);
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
  if (!kind) { await reader.cancel(); return json({ error: "This file is not a supported video. Use MP4, MOV or WebM." }, 415); }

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
    return e instanceof Error && e.message === "TOO_LARGE" ? json({ error: "Video is too large. The limit is 2 GB." }, 413) : json({ error: "Upload failed. Please try again." }, 500);
  }

  const [row] = await db.insert(schema.analysisJobs).values({ clubId: club?.id ?? null, ownerPlayerId: own?.id ?? null, matchId: match?.id ?? null, title, videoKey: key, videoMime: kind.mime, sizeBytes: total, rightsConfirmedAt: new Date(), speed: normaliseSpeed(url.searchParams.get("speed")) }).returning({ id: schema.analysisJobs.id });
  return json({ ok: true, id: row.id });
}
import { eq } from "drizzle-orm";
