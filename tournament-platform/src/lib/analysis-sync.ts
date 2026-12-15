import "server-only";
import { and, eq, inArray, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/db";
import { ageOn } from "@/lib/slug";
import { notifyUser } from "@/lib/notify";
import { readAnalysisDoc, squadFor } from "@/lib/analysis-data";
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
    const last = doc.frames.length ? doc.frames[doc.frames.length - 1].t : 0;
    if (last > 0 && job.videoSeconds == null) await db.update(J).set({ videoSeconds: last }).where(eq(J.id, jobId)); // match length, for usage and cost
    const squad = await squadFor(job);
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
    // Two videos of one match (two cameras, or a re-upload) must not count a player twice: the newest video wins, older ones step aside.
    if (job.matchId) {
      const others = await db.select({ id: J.id, createdAt: J.createdAt }).from(J).where(and(eq(J.matchId, job.matchId), job.clubId ? eq(J.clubId, job.clubId) : eq(J.ownerPlayerId, job.ownerPlayerId!), ne(J.id, jobId), eq(J.status, "ready")));
      const chosen = others.filter((o) => o.createdAt > job.createdAt);
      if (chosen.length) {
        await db.delete(P).where(eq(P.jobId, jobId));
        await db.delete(schema.analysisMoments).where(eq(schema.analysisMoments.jobId, jobId));
        await db.update(J).set({ publishedAt: null, summary: null, readiness: ready, sync: { at: new Date().toISOString(), ok: true, note: "A newer video of this match is the one that counts, so this one is not used for ratings." } }).where(eq(J.id, jobId));
        revalidatePath(`/matches/${job.matchId}`); revalidatePath("/dashboard/analysis");
        return;
      }
      for (const o of others) {
        await db.delete(P).where(eq(P.jobId, o.id));
        await db.delete(schema.analysisMoments).where(eq(schema.analysisMoments.jobId, o.id));
        await db.update(J).set({ publishedAt: null, summary: null, sync: { at: new Date().toISOString(), ok: true, note: "A newer video of this match is the one that counts, so this one is not used for ratings." } }).where(eq(J.id, o.id));
      }
    }
    // The fixed benchmark is an adult men's one: a player under 18, or registered to a women's or age-group side, is only compared with teammates.
    const regs = squad.length ? await db.select({ id: schema.playerRegistrations.playerId, g: schema.teams.gender, a: schema.teams.ageGroup }).from(schema.playerRegistrations).innerJoin(schema.teams, eq(schema.teams.id, schema.playerRegistrations.teamId)).where(and(inArray(schema.playerRegistrations.playerId, squad.map((p) => p.id)), eq(schema.playerRegistrations.status, "approved"))) : [];
    const adultMen = new Set(squad.filter((p) => ageOn(p.dateOfBirth) >= 18 && !regs.some((r) => r.id === p.id && (r.g === "women" || r.a !== "open"))).map((p) => p.id));
    const pub = buildPublication({
      doc, ownTeam: job.ownTeam, halftimeSec: job.halftimeSec, dismissed: (job.dismissedEvents as string[] | null) ?? [],
      mapping, squad: squad.map((p) => ({ id: p.id, position: p.position, benchmarkOk: adultMen.has(p.id) })),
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
    await db.update(J).set(job.matchId ? { publishedAt: new Date(), summary: { clubId: job.clubId ?? "", us: pub.us, them: pub.them }, readiness: ready, sync: { at: new Date().toISOString(), ok: true } } : { publishedAt: null, summary: null, readiness: ready, sync: { at: new Date().toISOString(), ok: true } }).where(eq(J.id, jobId));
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
    // Say so on the job so the coach is told the numbers did not go out, instead of it looking like success.
    try { const db = await getDb(); await db.update(J).set({ sync: { at: new Date().toISOString(), ok: false, error: e instanceof Error ? e.message.slice(0, 200) : "unknown" } }).where(eq(J.id, jobId)); revalidatePath("/dashboard/analysis"); } catch { /* nothing more to do */ }
  }
}
