import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { mergeDecision, suggestionsSchema } from "@/lib/production";
import { deviceFor } from "@/lib/production-data";

/**
 * POST /api/production/v1/suggestions — a venue box sends AI suggestions and the decisions made at the ground.
 * Body: {items: [...]}. Answers {decisions: {id: "accepted" | "rejected"}} for suggestions an organiser decided on the
 * platform that the box still shows as pending. A decision, once made, is not changed. A platform decision counts as delivered once the box reports it applied.
 */
export async function POST(req: Request) {
  const device = await deviceFor(req);
  if (!device) return Response.json({ error: "unauthorized" }, { status: 401 });
  let raw: unknown;
  try { raw = await req.json(); } catch { return Response.json({ error: "invalid JSON" }, { status: 400 }); }
  const parsed = suggestionsSchema.safeParse(raw);
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message, path: parsed.error.issues[0].path }, { status: 400 });
  const items = parsed.data.items;
  if (!items.length) return Response.json({ decisions: {} });

  const db = await getDb();
  const sessions = new Set((await db.select({ id: S.productionSessions.id }).from(S.productionSessions)
    .where(and(eq(S.productionSessions.venueId, device.venueId), inArray(S.productionSessions.id, [...new Set(items.map((i) => i.sessionId))])))).map((s) => s.id));
  const camIds = [...new Set(items.map((i) => i.cameraId).filter((c): c is string => !!c))];
  const cams = new Set(camIds.length ? (await db.select({ id: S.cameras.id }).from(S.cameras).where(and(eq(S.cameras.venueId, device.venueId), inArray(S.cameras.id, camIds)))).map((c) => c.id) : []);
  const foreign = items.filter((i) => !sessions.has(i.sessionId) || (i.cameraId && !cams.has(i.cameraId)));
  if (foreign.length) return Response.json({ error: "session or camera not at this venue", ids: foreign.map((i) => i.id) }, { status: 403 });

  const existing = new Map((await db.select().from(S.aiEvents).where(inArray(S.aiEvents.id, items.map((i) => i.id)))).map((e) => [e.id, e]));
  const decisions: Record<string, string> = {};
  const acked: string[] = [];
  for (const i of items) {
    const old = existing.get(i.id);
    if (old && old.sessionId !== i.sessionId) continue;
    const { status, tellBox } = mergeDecision(old, i.status);
    if (tellBox) { decisions[i.id] = status; continue; }
    if (old && old.status !== "pending") {
      if (old.decidedVia === "platform" && i.status !== "pending" && !old.sentToBox) acked.push(i.id); // the box has applied it
      continue; // already decided: first decision stands
    }
    const decided = status !== "pending";
    const row = { sessionId: i.sessionId, cameraId: i.cameraId, kind: i.kind, confidence: i.confidence, eventAt: new Date(i.at), why: i.why, model: i.model,
      status, decidedAt: decided ? new Date(i.decidedAt ?? Date.now()) : null, decidedVia: decided ? "venue" : null };
    await db.insert(S.aiEvents).values({ id: i.id, ...row }).onConflictDoUpdate({ target: S.aiEvents.id, set: row });
  }
  if (acked.length) await db.update(S.aiEvents).set({ sentToBox: true }).where(inArray(S.aiEvents.id, acked));
  return Response.json({ decisions });
}
