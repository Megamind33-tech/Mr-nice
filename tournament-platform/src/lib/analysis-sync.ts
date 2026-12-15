import "server-only";
import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/db";
import { getSquad } from "@/lib/data";
import { notifyUser } from "@/lib/notify";
import { readAnalysisDoc } from "@/lib/analysis-data";
import { buildPublication } from "@/lib/analysis-publish";
import { buildMoments } from "@/lib/analysis-moments";
import { figuresOf, readiness } from "@/lib/analysis-readiness";
import type { AnalysisDoc } from "@/lib/analysis-lenses";

const J = schema.analysisJobs, P = schema.analysisPlayerStats;

/**
 * Keeps a video's numbers on the player profiles and the match card up to date, with nobody having to send anything.
 * It runs when the analysis finishes and again whenever the coach changes something that affects the numbers (which
 * team is theirs, who a figure is, where halftime is, which moments to drop).
 *
 * A video tied to a match (official, friendly or exhibition) goes to the match card and the public profiles. A video
 * with no match is training: its numbers are kept for the club to use but no public page ever reads them.
 * It does nothing until the analysis is ready and the coach has said which team is theirs, since without that nobody
 * can tell whose numbers to use. Safe to call as often as needed, and never throws: the caller's save must not fail because of it.
 */
export async function syncAnalysis(jobId: string): Promise<void> {
  try {
    const db = await getDb();
    const [job] = await db.select().from(J).where(eq(J.id, jobId));
    if (!job || job.status !== "ready") return;
    const doc = (await readAnalysisDoc(job)) as AnalysisDoc | null;
    if (!doc?.pitch) return;
    const squad = await getSquad(job.clubId);
    const mapping = (job.mapping as Record<string, string> | null) ?? {};
    // Say, for the coach, whether these numbers will reach the players and who is left out (also when no team is chosen yet).
    const ready = readiness(figuresOf(doc), job.ownTeam, mapping, new Set(squad.map((p) => p.id)));
    if (job.ownTeam !== 0 && job.ownTeam !== 1) { // no side chosen: nothing can be attributed, so clear anything sent earlier
      await db.delete(P).where(eq(P.jobId, jobId));
      await db.delete(schema.analysisMoments).where(eq(schema.analysisMoments.jobId, jobId));
      await db.update(J).set({ publishedAt: null, summary: null, readiness: ready }).where(eq(J.id, jobId));
      if (job.matchId) revalidatePath(`/matches/${job.matchId}`);
      revalidatePath("/dashboard/analysis");
      return;
    }
    const pub = buildPublication({
      doc, ownTeam: job.ownTeam, halftimeSec: job.halftimeSec, dismissed: (job.dismissedEvents as string[] | null) ?? [],
      mapping, squad: squad.map((p) => ({ id: p.id, position: p.position })),
    });
    if (!pub) return;
    const playedOn = job.createdAt.toISOString().slice(0, 10);
    const before = new Map((await db.select({ id: P.playerId, bad: P.needsReview }).from(P).where(eq(P.jobId, jobId))).map((r) => [r.id, r.bad]));
    await db.delete(P).where(eq(P.jobId, jobId));
    if (pub.rows.length) await db.insert(P).values(pub.rows.map((r) => ({
      jobId, matchId: job.matchId, playerId: r.playerId, trackId: r.trackId, metrics: r.metrics, rating: r.rating, ratingParts: r.parts, ratingReason: r.reason, ratingBasis: r.basis, needsReview: r.needsReview, reviewNote: r.reviewNote,
      playedOn: job.matchId ? null : playedOn, label: job.matchId ? null : job.title,
    })));
    // The player's own moments, found by the system. Figures whose numbers are held back for a check get none.
    const held = new Set(pub.rows.filter((r) => r.needsReview).map((r) => r.playerId));
    const moments = buildMoments(doc, job.ownTeam, (job.mapping as Record<string, string> | null) ?? {}, (job.dismissedEvents as string[] | null) ?? []).filter((m) => !held.has(m.playerId));
    await db.delete(schema.analysisMoments).where(eq(schema.analysisMoments.jobId, jobId));
    if (moments.length) await db.insert(schema.analysisMoments).values(moments.map((m) => ({ jobId, ...m })));
    // Only a match shows on the match card. Training keeps no public summary.
    await db.update(J).set(job.matchId ? { publishedAt: new Date(), summary: { clubId: job.clubId, us: pub.us, them: pub.them }, readiness: ready } : { publishedAt: null, summary: null, readiness: ready }).where(eq(J.id, jobId));
    if (job.matchId) revalidatePath(`/matches/${job.matchId}`);
    revalidatePath(`/dashboard/analysis/${jobId}`);
    revalidatePath("/dashboard/analysis");
    // Tell each player once, the first time good numbers exist for them in this video (not on every re-sync, and not for numbers held back for a check).
    const fresh = pub.rows.filter((r) => !r.needsReview && (!before.has(r.playerId) || before.get(r.playerId) === true)).map((r) => r.playerId);
    if (fresh.length) {
      const owners = await db.select({ userId: schema.players.userId }).from(schema.players).where(inArray(schema.players.id, fresh));
      let title = job.title;
      if (job.matchId) { const [m] = await db.select({ o: schema.matches.opponentName }).from(schema.matches).where(eq(schema.matches.id, job.matchId)); if (m?.o) title = `the match against ${m.o}`; }
      for (const o of owners) if (o.userId) await notifyUser(o.userId, { kind: "analysis", title: job.matchId ? `Your numbers from ${title} are in` : "Your training numbers are in", body: job.matchId ? "See your speed, distance, rating and the evidence behind it." : "Only you and your club can see these.", href: "/player/data" });
    }
  } catch (e) {
    console.error("analysis sync failed", jobId, e);
  }
}
