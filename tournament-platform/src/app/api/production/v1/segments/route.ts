import { createHash, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { MAX_SEGMENT_BYTES, segmentInSession, segmentQuerySchema } from "@/lib/production";
import { deviceFor } from "@/lib/production-data";
import { storage } from "@/lib/storage";

/**
 * POST /api/production/v1/segments?session=&camera=&startedAt=&durationMs=&sha256=
 * Body: one MPEG-TS piece of recording. Authorization: Bearer <device secret>.
 * Idempotent: re-sending a piece already stored answers 200 with duplicate: true, so a box retries freely.
 * Accepted while the session records and after it ends (a box catching up after an internet outage).
 */
export async function POST(req: Request) {
  const device = await deviceFor(req);
  if (!device) return Response.json({ error: "unauthorized" }, { status: 401 });
  const q = segmentQuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!q.success) return Response.json({ error: q.error.issues[0].message, path: q.error.issues[0].path }, { status: 400 });
  const { session: sessionId, camera: cameraId, durationMs, sha256 } = q.data;
  const startedAt = new Date(q.data.startedAt);

  const db = await getDb();
  const [s] = await db.select().from(S.productionSessions).where(and(eq(S.productionSessions.id, sessionId), eq(S.productionSessions.venueId, device.venueId)));
  const [cam] = await db.select({ id: S.cameras.id }).from(S.cameras).where(and(eq(S.cameras.id, cameraId), eq(S.cameras.venueId, device.venueId)));
  if (!s || !cam) return Response.json({ error: "session or camera not at this venue" }, { status: 403 });
  if (!segmentInSession(startedAt, s)) return Response.json({ error: "outside the recording" }, { status: 409 });

  const [dup] = await db.select({ id: S.recordingSegments.id, sha256: S.recordingSegments.sha256 }).from(S.recordingSegments)
    .where(and(eq(S.recordingSegments.sessionId, sessionId), eq(S.recordingSegments.cameraId, cameraId), eq(S.recordingSegments.startedAt, startedAt)));
  if (dup) return dup.sha256 === sha256 ? Response.json({ id: dup.id, duplicate: true }) : Response.json({ error: "a different piece is stored for this time" }, { status: 409 });

  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_SEGMENT_BYTES) return Response.json({ error: "too large" }, { status: 413 });
  const body = new Uint8Array(await req.arrayBuffer());
  if (!body.length || body.length > MAX_SEGMENT_BYTES) return Response.json({ error: "empty or too large" }, { status: body.length ? 413 : 400 });
  if (createHash("sha256").update(body).digest("hex") !== sha256) return Response.json({ error: "checksum mismatch" }, { status: 422 });

  const key = `${randomUUID()}.ts`;
  const w = await storage.create(key);
  try { await w.write(body); await w.end(); } catch (e) { await w.abort(); throw e; }
  try {
    const [row] = await db.insert(S.recordingSegments).values({ sessionId, cameraId, deviceId: device.id, startedAt, durationMs, storageKey: key, sizeBytes: body.length, sha256 })
      .returning({ id: S.recordingSegments.id });
    return Response.json({ id: row.id }, { status: 201 });
  } catch {
    await storage.remove(key); // lost a race with a retry of the same piece
    return Response.json({ duplicate: true });
  }
}
