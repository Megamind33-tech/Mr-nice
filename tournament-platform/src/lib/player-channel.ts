import { hasFeature } from "@/lib/billing/server";
import "server-only";
import { parsePlayerSocial } from "@/lib/player-rules";
import { and, asc, desc, eq, gt, inArray, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb, schema as S } from "@/db";

/** Followers, bio, shirts for sale, the club's next tickets and the player's next fixture. */
export async function getChannelExtras(playerId: string, clubId: string | null, userId: string | null) {
  const db = await getDb();
  const home = alias(S.teams, "home_team"), away = alias(S.teams, "away_team");
  const teamIds = db.select({ id: S.playerRegistrations.teamId }).from(S.playerRegistrations)
    .where(and(eq(S.playerRegistrations.playerId, playerId), eq(S.playerRegistrations.status, "approved")));
  const [[player], [{ followers }], following, products, tickets, [nextFixture], [club]] = await Promise.all([
    db.select({ bio: S.players.bio, userId: S.players.userId, headline: S.players.headline, social: S.players.social, pinnedClipId: S.players.pinnedClipId }).from(S.players).where(eq(S.players.id, playerId)),
    db.select({ followers: sql<number>`count(*)::int` }).from(S.playerFollows).where(eq(S.playerFollows.playerId, playerId)),
    userId ? db.select({ x: S.playerFollows.playerId }).from(S.playerFollows).where(and(eq(S.playerFollows.playerId, playerId), eq(S.playerFollows.userId, userId))) : [],
    !clubId ? [] : db.select().from(S.products).where(and(eq(S.products.playerId, playerId), eq(S.products.clubId, clubId), eq(S.products.active, true))).orderBy(desc(S.products.createdAt)).limit(8),
    !clubId ? [] : db.select().from(S.ticketEvents).where(and(eq(S.ticketEvents.clubId, clubId), eq(S.ticketEvents.active, true), eq(S.ticketEvents.status, "published"), gt(S.ticketEvents.startsAt, new Date()))).orderBy(asc(S.ticketEvents.startsAt)).limit(2),
    db.select({ f: S.fixtures, home: home.name, homeClub: sql<string>`(select name from ${S.clubs} where id = ${home.clubId})`, away: away.name, awayClub: sql<string>`(select name from ${S.clubs} where id = ${away.clubId})`, competition: S.competitions.name })
      .from(S.fixtures).innerJoin(home, eq(home.id, S.fixtures.homeTeamId)).innerJoin(away, eq(away.id, S.fixtures.awayTeamId))
      .innerJoin(S.competitionSeasons, eq(S.competitionSeasons.id, S.fixtures.competitionSeasonId)).innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
      .where(and(eq(S.fixtures.status, "scheduled"), or(inArray(S.fixtures.homeTeamId, teamIds), inArray(S.fixtures.awayTeamId, teamIds))))
      .orderBy(sql`${S.fixtures.kickoffAt} asc nulls last`, asc(S.fixtures.round)).limit(1),
    !clubId ? [] : db.select({ currency: S.clubs.currency }).from(S.clubs).where(eq(S.clubs.id, clubId)),
  ]);
  const plus = player?.userId ? await hasFeature("user", player.userId, "player.profile_plus") : false;
  return { bio: player?.bio ?? null, headline: player?.headline ?? null, social: plus ? parsePlayerSocial(player?.social ?? null) : {}, pinnedClipId: plus ? player?.pinnedClipId ?? null : null, claimed: Boolean(player?.userId), followers, following: following.length > 0, products, tickets, nextFixture: nextFixture ?? null, currency: club?.currency ?? "USD" };
}
