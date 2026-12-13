import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";

/** The club's players, with whether each can be paid (they run their own GSN account). */
export async function bonusSquad(clubId: string) {
  return (await getDb()).select({ id: S.players.id, name: S.players.name, shirt: S.players.shirtNumber, userId: S.players.userId })
    .from(S.players).where(eq(S.players.clubId, clubId)).orderBy(S.players.name);
}

export async function clubBonuses(clubId: string, limit = 200) {
  return (await getDb()).select({ b: S.playerBonuses, player: S.players.name, payStatus: S.billingPayments.status })
    .from(S.playerBonuses).innerJoin(S.players, eq(S.players.id, S.playerBonuses.playerId))
    .leftJoin(S.billingPayments, eq(S.billingPayments.id, S.playerBonuses.paymentId))
    .where(eq(S.playerBonuses.clubId, clubId)).orderBy(desc(S.playerBonuses.createdAt)).limit(limit);
}

/** What a player was paid or promised by clubs, newest first. */
export async function bonusesForPlayer(playerId: string) {
  return (await getDb()).select({ b: S.playerBonuses, club: S.clubs.name })
    .from(S.playerBonuses).innerJoin(S.clubs, eq(S.clubs.id, S.playerBonuses.clubId))
    .where(and(eq(S.playerBonuses.playerId, playerId))).orderBy(desc(S.playerBonuses.createdAt)).limit(100);
}
