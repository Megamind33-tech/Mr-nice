import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { heartbeatSchema } from "@/lib/production";
import { deviceConfig, deviceFor } from "@/lib/production-data";

/**
 * POST /api/production/v1/heartbeat — a venue box reports camera health (every few seconds) and gets its
 * configuration back: cameras to pull and the session to record. Authorization: Bearer <device secret>.
 * The response carries serverTime so the box can measure its clock offset from the round trip.
 */
export async function POST(req: Request) {
  const device = await deviceFor(req);
  if (!device) return Response.json({ error: "unauthorized" }, { status: 401 });
  let body: unknown;
  try { body = await req.json(); } catch { return Response.json({ error: "invalid JSON" }, { status: 400 }); }
  const parsed = heartbeatSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message, path: parsed.error.issues[0].path }, { status: 400 });
  const hb = parsed.data;
  const db = await getDb();
  const now = new Date();

  // Only cameras at this device's venue can be reported on.
  const ids = hb.cameras.map((c) => c.cameraId);
  const own = ids.length ? new Set((await db.select({ id: S.cameras.id }).from(S.cameras)
    .where(and(eq(S.cameras.venueId, device.venueId), inArray(S.cameras.id, ids)))).map((c) => c.id)) : new Set<string>();
  const unknown = ids.filter((i) => !own.has(i));
  if (unknown.length) return Response.json({ error: "camera not at this venue", cameras: unknown }, { status: 403 });

  await db.transaction(async (tx) => {
    await tx.update(S.productionDevices).set({ lastSeenAt: now, clockOffsetMs: hb.clockOffsetMs ?? null, agentVersion: hb.agentVersion ?? null })
      .where(eq(S.productionDevices.id, device.id));
    for (const c of hb.cameras) {
      const row = { deviceId: device.id, online: c.online, recording: c.recording, fps: c.fps ?? null, bitrateKbps: c.bitrateKbps ?? null,
        width: c.width ?? null, height: c.height ?? null, lastSegmentAt: c.lastSegmentAt ? new Date(c.lastSegmentAt) : null,
        pendingUploads: c.pendingUploads, freeDiskMb: c.freeDiskMb ?? null, reportedAt: now };
      await tx.insert(S.cameraHealth).values({ cameraId: c.cameraId, ...row })
        .onConflictDoUpdate({ target: S.cameraHealth.cameraId, set: row });
    }
  });
  return Response.json({ serverTime: now.toISOString(), ...(await deviceConfig(device.venueId)) });
}
