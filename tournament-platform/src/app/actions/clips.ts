"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { clipRangeProblem, parseTime } from "@/lib/clip-rules";
import { rawValues } from "@/lib/form";
import { requireClub } from "@/lib/guard";
import type { FormState } from "./auth";

/** The club that posted a video cuts a clip from it and tags its own players. */
export async function createClip(videoId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const club = await requireClub();
  const db = await getDb();
  const [v] = await db.select({ v: S.matchVideos, clubId: S.matches.clubId }).from(S.matchVideos).innerJoin(S.matches, eq(S.matches.id, S.matchVideos.matchId)).where(eq(S.matchVideos.id, videoId));
  if (!v || v.clubId !== club.id) return { error: "Only the club that posted this video can make clips from it." };
  const start = parseTime(String(fd.get("start") ?? "")), end = parseTime(String(fd.get("end") ?? ""));
  const problem = clipRangeProblem(start, end, v.v.durationSec);
  if (problem) return { error: problem, values: rawValues(fd) };
  const caption = String(fd.get("caption") ?? "").trim();
  if (caption.length < 3 || caption.length > 150) return { error: "Write a caption of 3 to 150 characters.", values: rawValues(fd) };
  const tagged = fd.getAll("players").map(String).filter((x) => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 11);
  const own = tagged.length ? await db.select({ id: S.players.id }).from(S.players).where(and(eq(S.players.clubId, club.id), inArray(S.players.id, tagged))) : [];
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(S.clips).where(and(eq(S.clips.clubId, club.id), sql`${S.clips.createdAt} > now() - interval '1 day'`));
  if (n >= 50) return { error: "Your club has made 50 clips today. Please try again tomorrow.", values: rawValues(fd) };
  const user = await getUser();
  await db.transaction(async (tx) => {
    const [c] = await tx.insert(S.clips).values({ videoId, clubId: club.id, createdBy: user?.id ?? null, startSec: start!, endSec: end!, caption }).returning({ id: S.clips.id });
    if (own.length) await tx.insert(S.clipPlayers).values(own.map((p) => ({ clipId: c.id, playerId: p.id })));
  });
  revalidatePath(`/watch/${videoId}`); revalidatePath("/feed");
  return { values: { saved: String(Date.now()) } };
}

export async function deleteClip(clipId: string) {
  const club = await requireClub();
  const db = await getDb();
  const [c] = await db.delete(S.clips).where(and(eq(S.clips.id, clipId), eq(S.clips.clubId, club.id))).returning({ videoId: S.clips.videoId });
  if (c) revalidatePath(`/watch/${c.videoId}`);
}

/** Like or unlike. Returns the new state, or null when signed out. */
export async function toggleClipLike(clipId: string): Promise<{ liked: boolean; likes: number } | null> {
  const user = await getUser();
  if (!user || !/^[0-9a-f-]{36}$/i.test(clipId)) return null;
  const db = await getDb();
  return db.transaction(async (tx) => {
    const del = await tx.delete(S.clipLikes).where(and(eq(S.clipLikes.clipId, clipId), eq(S.clipLikes.userId, user.id))).returning();
    if (!del.length) await tx.insert(S.clipLikes).values({ clipId, userId: user.id }).onConflictDoNothing();
    const [c] = await tx.update(S.clips).set({ likes: sql`greatest(${S.clips.likes} + ${del.length ? -1 : 1}, 0)` }).where(eq(S.clips.id, clipId)).returning({ likes: S.clips.likes });
    return { liked: !del.length, likes: c?.likes ?? 0 };
  });
}

/** Follow or unfollow a player. Returns the new state, or null when signed out. */
export async function togglePlayerFollow(playerId: string): Promise<boolean | null> {
  const user = await getUser();
  if (!user || !/^[0-9a-f-]{36}$/i.test(playerId)) return null;
  const db = await getDb();
  const del = await db.delete(S.playerFollows).where(and(eq(S.playerFollows.playerId, playerId), eq(S.playerFollows.userId, user.id))).returning();
  if (!del.length) await db.insert(S.playerFollows).values({ playerId, userId: user.id }).onConflictDoNothing();
  revalidatePath(`/players/${playerId}`);
  return !del.length;
}

/** Follow or unfollow a club from the feed. Returns the new state, or null when signed out. */
export async function toggleClubFollow(clubId: string): Promise<boolean | null> {
  const user = await getUser();
  if (!user || !/^[0-9a-f-]{36}$/i.test(clubId)) return null;
  const db = await getDb();
  const del = await db.delete(S.clubSubscriptions).where(and(eq(S.clubSubscriptions.clubId, clubId), eq(S.clubSubscriptions.userId, user.id))).returning();
  if (!del.length) await db.insert(S.clubSubscriptions).values({ clubId, userId: user.id }).onConflictDoNothing();
  return !del.length;
}
