import "server-only";
import { and, eq, gte, isNotNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";

const J = schema.analysisJobs;

/** How long a stored match video is kept before it is deleted (the numbers are kept for ever). Set ANALYSIS_VIDEO_RETENTION_DAYS; default 365. */
export const retentionDays = () => { const n = Number(process.env.ANALYSIS_VIDEO_RETENTION_DAYS); return Number.isFinite(n) && n >= 30 ? Math.floor(n) : 365; };
/** Video minutes a club may analyse in one calendar month. Set ANALYSIS_MONTHLY_VIDEO_MINUTES; 0 or unset means no cap. */
export const monthlyCapMinutes = () => { const n = Number(process.env.ANALYSIS_MONTHLY_VIDEO_MINUTES); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; };
/** How many videos one player account may send in a calendar month. Set ANALYSIS_PLAYER_MONTHLY_VIDEOS; default 4. */
export const playerMonthlyVideos = () => { const n = Number(process.env.ANALYSIS_PLAYER_MONTHLY_VIDEOS); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 4; };
/** What an hour of GPU costs us, for the cost estimate. Set ANALYSIS_GPU_USD_PER_HOUR; unset means cost is not estimated. */
export const gpuUsdPerHour = () => { const n = Number(process.env.ANALYSIS_GPU_USD_PER_HOUR); return Number.isFinite(n) && n > 0 ? n : null; };

export type Usage = { videos: number; videoMinutes: number; computeMinutes: number; realtimeFactor: number | null; usd: number | null; capMinutes: number; left: number | null };

/** What a club (or, with no club, the whole platform) analysed this calendar month, and what it cost in worker time. */
export async function usageThisMonth(clubId: string | null, now = new Date()): Promise<Usage> {
  const db = await getDb();
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const where = clubId ? and(eq(J.clubId, clubId), gte(J.createdAt, from)) : gte(J.createdAt, from);
  const [r] = await db.select({ n: sql<number>`count(*)::int`, vs: sql<number>`coalesce(sum(${J.videoSeconds}),0)`, ms: sql<number>`coalesce(sum(${J.computeMs}),0)` }).from(J).where(and(where, isNotNull(J.videoSeconds)));
  const videoMinutes = Math.round((r.vs / 60) * 10) / 10, computeMinutes = Math.round((r.ms / 60000) * 10) / 10;
  const per = gpuUsdPerHour(), cap = monthlyCapMinutes();
  return {
    videos: r.n, videoMinutes, computeMinutes, realtimeFactor: videoMinutes > 0 ? Math.round((computeMinutes / videoMinutes) * 100) / 100 : null,
    usd: per == null ? null : Math.round((computeMinutes / 60) * per * 100) / 100, capMinutes: cap, left: cap ? Math.max(0, Math.round((cap - videoMinutes) * 10) / 10) : null,
  };
}

/**
 * Keeps storage bounded without losing anything players rely on: after the retention period the match video file is deleted,
 * and the numbers, ratings and moment descriptions stay. A month before that the club is told, once, so it can download the video.
 * Safe to run as often as wanted. Run daily by the scheduler through /api/cron/analysis-retention.
 */
export async function runRetention(now = new Date()): Promise<{ warned: number; removed: number }> {
  const [{ storage }, { notifyUser }, { inArray, lt, isNull }] = await Promise.all([import("@/lib/storage"), import("@/lib/notify"), import("drizzle-orm")]);
  const db = await getDb(), days = retentionDays(), day = 86_400_000;
  const dueRemoval = await db.select().from(J).where(and(isNull(J.videoRemovedAt), lt(J.createdAt, new Date(now.getTime() - days * day))));
  for (const j of dueRemoval) {
    await storage.remove(j.videoKey).catch(() => {});
    await db.update(J).set({ videoRemovedAt: now }).where(eq(J.id, j.id));
  }
  const dueWarning = await db.select().from(J).where(and(isNull(J.videoRemovedAt), isNull(J.retentionWarnedAt), lt(J.createdAt, new Date(now.getTime() - (days - 30) * day))));
  for (const j of dueWarning) {
    if (!j.clubId) { // a player's own footage: tell the player
      const [pl] = j.ownerPlayerId ? await db.select({ u: schema.players.userId }).from(schema.players).where(eq(schema.players.id, j.ownerPlayerId)) : [];
      const when = new Date(j.createdAt.getTime() + days * day).toISOString().slice(0, 10);
      if (pl?.u) await notifyUser(pl.u, { kind: "analysis", title: `Your video "${j.title}" will be deleted on ${when}`, body: "Your numbers and moments stay. Clips that play from the video will stop. Download the video first if you need it.", href: `/player/footage/${j.id}` });
      await db.update(J).set({ retentionWarnedAt: now }).where(eq(J.id, j.id));
      continue;
    }
    const staff = await db.select({ userId: schema.clubStaff.userId }).from(schema.clubStaff).where(and(eq(schema.clubStaff.clubId, j.clubId), inArray(schema.clubStaff.role, ["admin", "coach", "team_manager"])));
    const [club] = await db.select({ owner: schema.clubs.ownerId }).from(schema.clubs).where(eq(schema.clubs.id, j.clubId));
    const when = new Date(j.createdAt.getTime() + days * day).toISOString().slice(0, 10);
    for (const id of new Set([club?.owner, ...staff.map((s) => s.userId)].filter((x): x is string => !!x)))
      await notifyUser(id, { kind: "analysis", title: `The video "${j.title}" will be deleted on ${when}`, body: "The numbers, ratings and written moments stay. Clips and moments that play from the video will stop. Download it first if you need it.", href: `/dashboard/analysis/${j.id}` });
    await db.update(J).set({ retentionWarnedAt: now }).where(eq(J.id, j.id));
  }
  return { warned: dueWarning.length, removed: dueRemoval.length };
}
