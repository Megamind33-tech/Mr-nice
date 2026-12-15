import "server-only";
import { timingSafeEqual } from "node:crypto";
import { Readable } from "node:stream";
import { and, asc, desc, eq, lt, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { storage } from "@/lib/storage";

const J = schema.analysisJobs;

export async function listJobs(clubId: string) {
  const db = await getDb();
  return db.select().from(J).where(eq(J.clubId, clubId)).orderBy(desc(J.createdAt));
}

/** A job, only if it belongs to this club (the id alone never grants access). */
export async function getJob(clubId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const db = await getDb();
  const [row] = await db.select().from(J).where(and(eq(J.id, id), eq(J.clubId, clubId)));
  return row ?? null;
}

export async function getTags(jobId: string) {
  const db = await getDb();
  return db.select().from(schema.analysisTags).where(eq(schema.analysisTags.jobId, jobId)).orderBy(asc(schema.analysisTags.startSec));
}

/** The worker proves itself with a shared secret. Unset means the feature is off: never open by default. */
export function workerAuthorised(request: Request): boolean {
  const secret = process.env.ANALYSIS_WORKER_TOKEN;
  if (!secret || secret.length < 16) return false;
  const given = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
  const a = Buffer.from(given), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

const STALE_MINUTES = 30;

/** Hands the oldest waiting job to a worker, or null. A job whose worker went silent is put back in the queue first. */
export async function claimJob() {
  const db = await getDb();
  const stale = new Date(Date.now() - STALE_MINUTES * 60_000);
  await db.update(J).set({ status: "queued", message: "Restarted after the worker stopped", updatedAt: new Date() }).where(and(eq(J.status, "tracking"), lt(J.updatedAt, stale)));
  await db.update(J).set({ status: "project_queued", updatedAt: new Date() }).where(and(eq(J.status, "projecting"), lt(J.updatedAt, stale)));
  for (const [from, to] of [["project_queued", "projecting"], ["queued", "tracking"]] as const) {
    for (let tries = 0; tries < 3; tries++) {
      const [next] = await db.select().from(J).where(eq(J.status, from)).orderBy(asc(J.createdAt)).limit(1);
      if (!next) break;
      // The status guard makes two workers racing for one job safe: only one update matches.
      const [got] = await db.update(J).set({ status: to, progress: 0, error: null, updatedAt: new Date() }).where(and(eq(J.id, next.id), eq(J.status, from))).returning();
      if (got) return { job: got, stage: from === "queued" ? ("track" as const) : ("project" as const) };
    }
  }
  return null;
}

/** Streams a stored file with HTTP Range support, so the player can seek. */
export async function streamStored(request: Request, key: string, mime: string, cache: string) {
  let range: { start: number; end?: number } | undefined;
  const header = request.headers.get("range");
  if (header) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(header);
    if (!m || (m[1] === "" && m[2] === "")) return new Response("Bad range", { status: 416 });
    if (m[1] === "") {
      const probe = await storage.open(key, { start: 0, end: 0 });
      if (!probe) return new Response("Not found", { status: 404 });
      probe.stream.destroy();
      range = { start: Math.max(0, probe.size - Number(m[2])) };
    } else range = { start: Number(m[1]), end: m[2] ? Number(m[2]) : undefined };
  }
  const opened = await storage.open(key, range);
  if (!opened) return new Response(range ? "Range not satisfiable" : "Not found", { status: range ? 416 : 404 });
  const headers: Record<string, string> = {
    "Content-Type": mime, "Accept-Ranges": "bytes", "Content-Length": String(opened.end - opened.start + 1),
    "X-Content-Type-Options": "nosniff", "Cache-Control": cache,
  };
  if (range) headers["Content-Range"] = `bytes ${opened.start}-${opened.end}/${opened.size}`;
  return new Response(Readable.toWeb(opened.stream) as ReadableStream, { status: range ? 206 : 200, headers });
}

export async function removeJobFiles(job: typeof J.$inferSelect) {
  for (const k of [job.videoKey, job.trackingKey, job.analysisKey]) if (k) await storage.remove(k).catch(() => {});
}

export { inArray, sql };

/** A clip reached through its public token. Returns only what a player link may show. */
export async function getSharedClip(token: string) {
  if (!/^[\w-]{20,40}$/.test(token)) return null;
  const db = await getDb();
  const [row] = await db.select({ tag: schema.analysisTags, job: J }).from(schema.analysisTags).innerJoin(J, eq(J.id, schema.analysisTags.jobId)).where(eq(schema.analysisTags.shareToken, token));
  return row ?? null;
}

/** The clips behind a playlist token, in match order, with their video. Null for an unknown token. */
export async function getSharedPlaylist(token: string) {
  if (!/^[\w-]{20,40}$/.test(token)) return null;
  const db = await getDb();
  const rows = await db.select({ tag: schema.analysisTags, job: J }).from(schema.analysisTags).innerJoin(J, eq(J.id, schema.analysisTags.jobId)).where(eq(schema.analysisTags.playlistToken, token)).orderBy(schema.analysisTags.startSec);
  return rows.length ? { job: rows[0].job, tags: rows.map((r) => r.tag) } : null;
}

/** The video behind a public report token. Null for an unknown token. */
export async function getSharedReport(token: string) {
  if (!/^[\w-]{20,40}$/.test(token)) return null;
  const [job] = await (await getDb()).select().from(J).where(eq(J.reportToken, token));
  return job ?? null;
}

/** The worker's result for a job, read from storage. Null when there is none or it cannot be read. */
export async function readAnalysisDoc(job: typeof J.$inferSelect): Promise<unknown | null> {
  const key = job.analysisKey ?? job.trackingKey;
  if (!key) return null;
  const opened = await storage.open(key);
  if (!opened) return null;
  const chunks: Buffer[] = [];
  for await (const c of opened.stream) chunks.push(Buffer.from(c));
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { return null; }
}

/**
 * Names for a public page. A tracked figure gets the linked squad player's name only when that player may appear
 * publicly: not hidden, and 18 or over or with guardian consent. Everyone else is just their shirt number or "A player".
 */
export async function publicNames(job: typeof J.$inferSelect): Promise<(trackId: number) => string> {
  const { getSquad } = await import("@/lib/data");
  const { ageOn } = await import("@/lib/slug");
  const squad = await getSquad(job.clubId);
  const mapping = (job.mapping as Record<string, string> | null) ?? {};
  return (trackId) => {
    const p = squad.find((s) => s.id === mapping[String(trackId)]);
    if (!p) return "A player";
    if (!p.hidden && (ageOn(p.dateOfBirth) >= 18 || p.guardianConsent)) return p.name;
    return p.shirtNumber ? `Player ${p.shirtNumber}` : "A player";
  };
}
