import { createHash, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { MAX_REPLAY_BYTES, replayQuerySchema } from "@/lib/production";
import { deviceFor } from "@/lib/production-data";
import { storage } from "@/lib/storage";

const UUID = /^[0-9a-f-]{36}$/i;

/**
 * PUT /api/production/v1/replays/{bookmarkId}?session=&camera=&kind=&note=&eventAt=&startedAt=&durationMs=&partial=&sha256=
 * Body: the replay MP4. Authorization: Bearer <device secret>. Creates or replaces (a re-trim) the replay of a
 * marked moment for one camera. Re-sending the same file answers 200 without storing it again.
 */
export async function PUT(req: Request, ctx: RouteContext<"/api/production/v1/replays/[id]">) {
  const device = await deviceFor(req);
  if (!device) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { id: bookmarkId } = await ctx.params;
  if (!UUID.test(bookmarkId)) return Response.json({ error: "bad id" }, { status: 400 });
  const q = replayQuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!q.success) return Response.json({ error: q.error.issues[0].message, path: q.error.issues[0].path }, { status: 400 });
  const d = q.data;

  const db = await getDb();
  const [s] = await db.select({ id: S.productionSessions.id }).from(S.productionSessions).where(and(eq(S.productionSessions.id, d.session), eq(S.productionSessions.venueId, device.venueId)));
  const [cam] = await db.select({ id: S.cameras.id }).from(S.cameras).where(and(eq(S.cameras.id, d.camera), eq(S.cameras.venueId, device.venueId)));
  if (!s || !cam) return Response.json({ error: "session or camera not at this venue" }, { status: 403 });

  const [old] = await db.select().from(S.replays).where(and(eq(S.replays.bookmarkId, bookmarkId), eq(S.replays.cameraId, d.camera)));
  if (old && old.sessionId !== d.session) return Response.json({ error: "this moment belongs to another recording" }, { status: 409 });
  if (old?.sha256 === d.sha256) return Response.json({ id: old.id, duplicate: true });

  if (Number(req.headers.get("content-length") ?? 0) > MAX_REPLAY_BYTES) return Response.json({ error: "too large" }, { status: 413 });
  const body = new Uint8Array(await req.arrayBuffer());
  if (!body.length || body.length > MAX_REPLAY_BYTES) return Response.json({ error: "empty or too large" }, { status: body.length ? 413 : 400 });
  if (createHash("sha256").update(body).digest("hex") !== d.sha256) return Response.json({ error: "checksum mismatch" }, { status: 422 });

  const key = `${randomUUID()}.mp4`;
  const w = await storage.create(key);
  try { await w.write(body); await w.end(); } catch (e) { await w.abort(); throw e; }
  const row = { sessionId: d.session, kind: d.kind, note: d.note || null, eventAt: new Date(d.eventAt), startedAt: new Date(d.startedAt),
    durationMs: d.durationMs, partial: d.partial === "1", storageKey: key, sizeBytes: body.length, sha256: d.sha256, updatedAt: new Date() };
  try {
    const [r] = await db.insert(S.replays).values({ bookmarkId, cameraId: d.camera, ...row })
      .onConflictDoUpdate({ target: [S.replays.bookmarkId, S.replays.cameraId], set: row }).returning({ id: S.replays.id });
    if (old) await storage.remove(old.storageKey);
    return Response.json({ id: r.id }, { status: old ? 200 : 201 });
  } catch (e) {
    await storage.remove(key);
    throw e;
  }
}

/** DELETE /api/production/v1/replays/{bookmarkId}?camera= — the operator deleted the moment on the box. */
export async function DELETE(req: Request, ctx: RouteContext<"/api/production/v1/replays/[id]">) {
  const device = await deviceFor(req);
  if (!device) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { id: bookmarkId } = await ctx.params;
  const camera = new URL(req.url).searchParams.get("camera") ?? "";
  if (!UUID.test(bookmarkId) || !UUID.test(camera)) return Response.json({ error: "bad id" }, { status: 400 });
  const db = await getDb();
  const [r] = await db.select({ id: S.replays.id, key: S.replays.storageKey }).from(S.replays).innerJoin(S.cameras, eq(S.cameras.id, S.replays.cameraId))
    .where(and(eq(S.replays.bookmarkId, bookmarkId), eq(S.replays.cameraId, camera), eq(S.cameras.venueId, device.venueId)));
  if (!r) return Response.json({ error: "not found" }, { status: 404 });
  await db.delete(S.replays).where(eq(S.replays.id, r.id));
  await storage.remove(r.key);
  return Response.json({ ok: true });
}
