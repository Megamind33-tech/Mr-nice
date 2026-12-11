import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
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
  if (!ids.length) return { venues: [], cameras: [], devices: [], sessions: [] };
  const [cameras, devices, sessions] = await Promise.all([
    db.select({ c: S.cameras, h: S.cameraHealth }).from(S.cameras).leftJoin(S.cameraHealth, eq(S.cameraHealth.cameraId, S.cameras.id))
      .where(inArray(S.cameras.venueId, ids)).orderBy(asc(S.cameras.name)),
    db.select({ id: S.productionDevices.id, venueId: S.productionDevices.venueId, name: S.productionDevices.name, lastSeenAt: S.productionDevices.lastSeenAt,
      clockOffsetMs: S.productionDevices.clockOffsetMs, agentVersion: S.productionDevices.agentVersion, revokedAt: S.productionDevices.revokedAt })
      .from(S.productionDevices).where(inArray(S.productionDevices.venueId, ids)).orderBy(desc(S.productionDevices.createdAt)),
    db.select().from(S.productionSessions).where(inArray(S.productionSessions.venueId, ids)).orderBy(desc(S.productionSessions.startsAt)).limit(30),
  ]);
  return { venues, cameras, devices, sessions };
}

/** What a venue box needs: its venue, cameras and the session to record (if any). */
export async function deviceConfig(venueId: string) {
  const db = await getDb();
  const [venue] = await db.select({ id: S.venues.id, name: S.venues.name }).from(S.venues).where(eq(S.venues.id, venueId));
  const cameras = await db.select({ id: S.cameras.id, name: S.cameras.name, kind: S.cameras.kind, streamPath: S.cameras.streamPath })
    .from(S.cameras).where(eq(S.cameras.venueId, venueId)).orderBy(asc(S.cameras.name));
  const [session] = await db.select({ id: S.productionSessions.id, title: S.productionSessions.title, startedAt: S.productionSessions.startedAt })
    .from(S.productionSessions).where(and(eq(S.productionSessions.venueId, venueId), eq(S.productionSessions.status, "recording")));
  return { venue, cameras, recording: session ?? null };
}
