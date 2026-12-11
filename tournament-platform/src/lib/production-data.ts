import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { bearerSecret } from "@/lib/production";

export const hashSecret = (s: string) => createHash("sha256").update(s).digest("hex");
export const newDeviceSecret = () => `rpd_${randomBytes(32).toString("base64url")}`;

/** The device for a request's bearer secret, if it exists and is not revoked. */
export async function deviceFor(req: Request) {
  const secret = bearerSecret(req.headers.get("authorization"));
  if (!secret) return null;
  const db = await getDb();
  const [d] = await db.select().from(S.productionDevices).where(and(eq(S.productionDevices.secretHash, hashSecret(secret)), isNull(S.productionDevices.revokedAt)));
  return d ?? null;
}

/** Everything the production page shows for an organisation. */
export async function getProduction(orgId: string) {
  const db = await getDb();
  const venues = await db.select().from(S.venues).where(eq(S.venues.organizationId, orgId)).orderBy(asc(S.venues.name));
  const ids = venues.map((v) => v.id);
  if (!ids.length) return { venues: [], cameras: [], devices: [], sessions: [], uploaded: new Map<string, { n: number; ms: number; bytes: number }>() };
  const [cameras, devices, sessions] = await Promise.all([
    db.select({ c: S.cameras, h: S.cameraHealth }).from(S.cameras).leftJoin(S.cameraHealth, eq(S.cameraHealth.cameraId, S.cameras.id))
      .where(inArray(S.cameras.venueId, ids)).orderBy(asc(S.cameras.name)),
    db.select({ id: S.productionDevices.id, venueId: S.productionDevices.venueId, name: S.productionDevices.name, lastSeenAt: S.productionDevices.lastSeenAt,
      clockOffsetMs: S.productionDevices.clockOffsetMs, agentVersion: S.productionDevices.agentVersion, revokedAt: S.productionDevices.revokedAt })
      .from(S.productionDevices).where(inArray(S.productionDevices.venueId, ids)).orderBy(desc(S.productionDevices.createdAt)),
    db.select().from(S.productionSessions).where(inArray(S.productionSessions.venueId, ids)).orderBy(desc(S.productionSessions.startsAt)).limit(30),
  ]);
  const stats = sessions.length ? await db.select({ sessionId: S.recordingSegments.sessionId, n: sql<number>`count(*)::int`,
    ms: sql<number>`coalesce(sum(${S.recordingSegments.durationMs}), 0)::bigint`, bytes: sql<number>`coalesce(sum(${S.recordingSegments.sizeBytes}), 0)::bigint`,
    last: sql<Date | null>`max(${S.recordingSegments.startedAt})` })
    .from(S.recordingSegments).where(inArray(S.recordingSegments.sessionId, sessions.map((s) => s.id))).groupBy(S.recordingSegments.sessionId) : [];
  const uploaded = new Map(stats.map((r) => [r.sessionId, { n: r.n, ms: Number(r.ms), bytes: Number(r.bytes) }]));
  return { venues, cameras, devices, sessions, uploaded };
}

/** What a venue box needs: its venue, cameras and the session to record (if any). */
export async function deviceConfig(venueId: string) {
  const db = await getDb();
  const [venue] = await db.select({ id: S.venues.id, name: S.venues.name }).from(S.venues).where(eq(S.venues.id, venueId));
  const cameras = await db.select({ id: S.cameras.id, name: S.cameras.name, kind: S.cameras.kind, streamPath: S.cameras.streamPath })
    .from(S.cameras).where(eq(S.cameras.venueId, venueId)).orderBy(asc(S.cameras.name));
  const [session] = await db.select({ id: S.productionSessions.id, title: S.productionSessions.title, startedAt: S.productionSessions.startedAt })
    .from(S.productionSessions).where(and(eq(S.productionSessions.venueId, venueId), eq(S.productionSessions.status, "recording")));
  const [v] = await db.select({ t: S.venues.detectorThresholds }).from(S.venues).where(eq(S.venues.id, venueId));
  // Decisions organisers made on the platform that the box has not confirmed yet (it then cuts the replays). Sent on every
  // heartbeat until the box reports the suggestion as decided; deciding is idempotent on the box.
  const owed = await db.select({ id: S.aiEvents.id, status: S.aiEvents.status }).from(S.aiEvents)
    .innerJoin(S.productionSessions, eq(S.productionSessions.id, S.aiEvents.sessionId))
    .where(and(eq(S.productionSessions.venueId, venueId), eq(S.aiEvents.decidedVia, "platform"), eq(S.aiEvents.sentToBox, false))).limit(100);
  return { venue, cameras, recording: session ?? null, thresholds: v?.t ?? {}, decisions: Object.fromEntries(owed.map((o) => [o.id, o.status])) };
}
