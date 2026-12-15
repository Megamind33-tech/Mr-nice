"use server";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { notifyUser } from "@/lib/notify";
import { clubForArea } from "@/lib/club-studio";
import { myPlayer } from "@/lib/player-studio";

const C = S.analysisChallenges;

/**
 * A player says one of their video numbers looks wrong. Only for their own numbers, once at a time per match or session.
 * The club's owner and coaches are told, and answer from the squad ratings page.
 */
export async function challengeRating(statId: string, fd: FormData): Promise<void> {
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) return;
  const note = String(fd.get("note") ?? "").trim().slice(0, 300);
  if (note.length < 3 || !/^[0-9a-f-]{36}$/.test(statId)) return;
  const db = await getDb();
  const [row] = await db.select({ stat: S.analysisPlayerStats, job: S.analysisJobs }).from(S.analysisPlayerStats).innerJoin(S.analysisJobs, eq(S.analysisJobs.id, S.analysisPlayerStats.jobId))
    .where(and(eq(S.analysisPlayerStats.id, statId), eq(S.analysisPlayerStats.playerId, me.p.id)));
  if (!row) return;
  const made = await db.insert(C).values({ statId, playerId: me.p.id, note }).onConflictDoNothing().returning({ id: C.id });
  if (!made.length) return; // there is already an open question on these numbers
  if (!row.job.clubId) { revalidatePath("/player/data"); return; } // the player's own footage: there is no coach to answer
  const staff = await db.select({ userId: S.clubStaff.userId }).from(S.clubStaff)
    .where(and(eq(S.clubStaff.clubId, row.job.clubId), inArray(S.clubStaff.role, ["admin", "coach", "team_manager"])));
  const [club] = await db.select({ owner: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.id, row.job.clubId));
  for (const id of new Set([club?.owner, ...staff.map((s) => s.userId)].filter((x): x is string => !!x && x !== user.id)))
    await notifyUser(id, { kind: "analysis", title: `${me.p.name} questions their numbers from ${row.job.title}`, body: note, href: "/dashboard/analysis/ratings" });
  revalidatePath("/player/data");
  revalidatePath("/dashboard/analysis/ratings");
}

/** The coach answers a question. Fixing the cause (a wrong link, a moment to remove) is done in the video; this tells the player what was done. */
export async function answerChallenge(id: string, fd: FormData): Promise<void> {
  const user = await getUser();
  if (!user) return;
  const club = await clubForArea(user.id, "squad");
  const reply = String(fd.get("reply") ?? "").trim().slice(0, 300);
  if (!club || reply.length < 2 || !/^[0-9a-f-]{36}$/.test(id)) return;
  const db = await getDb();
  const [row] = await db.select({ c: C, job: S.analysisJobs, userId: S.players.userId }).from(C)
    .innerJoin(S.analysisPlayerStats, eq(S.analysisPlayerStats.id, C.statId)).innerJoin(S.analysisJobs, eq(S.analysisJobs.id, S.analysisPlayerStats.jobId))
    .innerJoin(S.players, eq(S.players.id, C.playerId)).where(eq(C.id, id));
  if (!row || row.job.clubId !== club.id || row.c.status !== "open") return;
  await db.update(C).set({ status: "answered", reply, answeredBy: user.id, answeredAt: new Date() }).where(and(eq(C.id, id), eq(C.status, "open")));
  if (row.userId) await notifyUser(row.userId, { kind: "analysis", title: `Your club answered your question about ${row.job.title}`, body: reply, href: "/player/data" });
  revalidatePath("/player/data");
  revalidatePath("/dashboard/analysis/ratings");
}

/** A coach gives their own rating (1.0 to 10.0) of a player's match. It is kept next to the system rating to check how well the two agree. Never shown to players or the public. */
export async function rateAsCoach(statId: string, fd: FormData): Promise<void> {
  const user = await getUser();
  if (!user || !/^[0-9a-f-]{36}$/.test(statId)) return;
  const club = await clubForArea(user.id, "squad");
  const value = Number(String(fd.get("rating") ?? "").replace(",", "."));
  if (!club || !Number.isFinite(value) || value < 1 || value > 10) return;
  const db = await getDb();
  const [row] = await db.select({ jobClub: S.analysisJobs.clubId, matchId: S.analysisPlayerStats.matchId }).from(S.analysisPlayerStats).innerJoin(S.analysisJobs, eq(S.analysisJobs.id, S.analysisPlayerStats.jobId)).where(eq(S.analysisPlayerStats.id, statId));
  if (!row || row.jobClub !== club.id || !row.matchId) return;
  const rating = Math.round(value * 10);
  await db.insert(S.analysisCoachRatings).values({ statId, userId: user.id, rating }).onConflictDoUpdate({ target: [S.analysisCoachRatings.statId, S.analysisCoachRatings.userId], set: { rating } });
  revalidatePath("/dashboard/analysis/ratings");
}
