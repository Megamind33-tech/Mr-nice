"use server";
import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { myPlayer } from "@/lib/player-studio";

/** The player (or guardian) chooses whether the public sees the numbers measured from video. The club and the player always do. */
export async function setAnalysisPublic(fd: FormData): Promise<void> {
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) return;
  const on = fd.get("public") === "on";
  const db = await getDb();
  await db.update(S.players).set({ analysisPublic: on }).where(eq(S.players.id, me.p.id));
  revalidatePath("/player/data");
  revalidatePath(`/players/${me.p.id}`);
  const rows = await db.select({ m: S.analysisPlayerStats.matchId }).from(S.analysisPlayerStats).where(eq(S.analysisPlayerStats.playerId, me.p.id));
  for (const m of new Set(rows.map((r) => r.m))) if (m) revalidatePath(`/matches/${m}`);
}

/**
 * The player asks for every number measured from video about them to be erased. Their rows, moments and questions go, and
 * the links from the club's videos to them are removed so a later re-save of a video does not bring the numbers back.
 * The video files themselves belong to the club and are not touched.
 */
export async function eraseMyVideoData(fd: FormData): Promise<void> {
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me || String(fd.get("confirm") ?? "").trim().toLowerCase() !== "erase") return;
  const db = await getDb(), P = S.analysisPlayerStats;
  const stats = await db.select({ jobId: P.jobId, matchId: P.matchId }).from(P).where(eq(P.playerId, me.p.id));
  const jobIds = [...new Set(stats.map((s) => s.jobId))];
  if (jobIds.length) {
    const jobs = await db.select({ id: S.analysisJobs.id, mapping: S.analysisJobs.mapping }).from(S.analysisJobs).where(inArray(S.analysisJobs.id, jobIds));
    for (const j of jobs) {
      const m = { ...((j.mapping as Record<string, string> | null) ?? {}) };
      for (const k of Object.keys(m)) if (m[k] === me.p.id) delete m[k];
      await db.update(S.analysisJobs).set({ mapping: m }).where(eq(S.analysisJobs.id, j.id));
    }
  }
  // The player's own uploaded footage is theirs to erase too: the video files go with it.
  const own = await db.select().from(S.analysisJobs).where(eq(S.analysisJobs.ownerPlayerId, me.p.id));
  const { removeJobFiles } = await import("@/lib/analysis-data");
  for (const j of own) { await removeJobFiles(j); await db.delete(S.analysisJobs).where(eq(S.analysisJobs.id, j.id)); }
  await db.delete(S.analysisChallenges).where(eq(S.analysisChallenges.playerId, me.p.id));
  await db.delete(S.analysisMoments).where(eq(S.analysisMoments.playerId, me.p.id));
  await db.delete(P).where(eq(P.playerId, me.p.id));
  revalidatePath("/player/data"); revalidatePath(`/players/${me.p.id}`);
  for (const m of new Set(stats.map((s) => s.matchId))) if (m) revalidatePath(`/matches/${m}`);
}
