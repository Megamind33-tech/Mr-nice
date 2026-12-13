import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";

export async function approachesFromClubTo(clubId: string, playerId: string) {
  return (await getDb()).select().from(S.playerApproaches).where(and(eq(S.playerApproaches.clubId, clubId), eq(S.playerApproaches.playerId, playerId)))
    .orderBy(desc(S.playerApproaches.createdAt)).limit(10);
}

/** Every approach a free agent has received, newest first, with the club that sent it. */
export async function approachesForPlayer(playerId: string) {
  return (await getDb()).select({ a: S.playerApproaches, club: S.clubs.name, slug: S.clubs.slug, country: S.clubs.country }).from(S.playerApproaches)
    .innerJoin(S.clubs, eq(S.clubs.id, S.playerApproaches.clubId)).where(eq(S.playerApproaches.playerId, playerId))
    .orderBy(desc(S.playerApproaches.createdAt)).limit(50);
}
