import "server-only";
import { and, asc, desc, eq, gte, inArray, isNull, notInArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb, schema as S } from "@/db";

const minorOk = sql`(players.guardian_consent or players.date_of_birth <= current_date - interval '18 years')`;

export async function followedClubs(userId: string) {
  const db = await getDb();
  return db.select({ id: S.clubs.id, name: S.clubs.name, slug: S.clubs.slug, logoKey: S.clubs.logoKey, accent: S.clubs.accent, city: S.clubs.city })
    .from(S.clubSubscriptions).innerJoin(S.clubs, eq(S.clubs.id, S.clubSubscriptions.clubId))
    .where(and(eq(S.clubSubscriptions.userId, userId), eq(S.clubs.suspended, false))).orderBy(asc(S.clubs.name));
}

export async function followedPlayers(userId: string) {
  const db = await getDb();
  return db.select({ id: S.players.id, name: S.players.name, photoKey: S.players.photoKey, position: S.players.position, club: S.clubs.name, headline: S.players.headline,
    newClips: sql<number>`(select count(*)::int from clip_players cp join clips c on c.id = cp.clip_id where cp.player_id = players.id and not c.hidden and c.created_at > now() - interval '7 days')` })
    .from(S.playerFollows).innerJoin(S.players, eq(S.players.id, S.playerFollows.playerId)).innerJoin(S.clubs, eq(S.clubs.id, S.players.clubId))
    .where(and(eq(S.playerFollows.userId, userId), eq(S.players.hidden, false), minorOk)).orderBy(desc(S.playerFollows.createdAt));
}

/** Live and upcoming match-day streams of followed clubs. */
export async function fanLive(clubIds: string[]) {
  if (!clubIds.length) return [];
  const db = await getDb();
  return db.select({ id: S.liveMatches.id, title: S.liveMatches.title, opponent: S.liveMatches.opponent, startsAt: S.liveMatches.startsAt, status: S.liveMatches.status,
    scoreFor: S.liveMatches.scoreFor, scoreAgainst: S.liveMatches.scoreAgainst, minute: S.liveMatches.minute, club: S.clubs.name, clubSlug: S.clubs.slug, fixtureId: S.liveMatches.fixtureId })
    .from(S.liveMatches).innerJoin(S.clubs, eq(S.clubs.id, S.liveMatches.clubId))
    .where(and(inArray(S.liveMatches.clubId, clubIds), inArray(S.liveMatches.status, ["live", "scheduled"]), gte(S.liveMatches.startsAt, sql`now() - interval '1 day'`)))
    .orderBy(sql`case when ${S.liveMatches.status} = 'live' then 0 else 1 end`, asc(S.liveMatches.startsAt)).limit(6);
}

/** League and cup fixtures involving followed clubs' teams, soonest first. */
export async function fanFixtures(clubIds: string[], limit = 8) {
  if (!clubIds.length) return [];
  const db = await getDb();
  const home = alias(S.teams, "home"), away = alias(S.teams, "away"), hc = alias(S.clubs, "hc"), ac = alias(S.clubs, "ac");
  return db.select({ id: S.fixtures.id, kickoffAt: S.fixtures.kickoffAt, venue: S.fixtures.venue, home: hc.name, away: ac.name, competition: S.competitions.name, editionId: S.fixtures.competitionSeasonId })
    .from(S.fixtures).innerJoin(home, eq(home.id, S.fixtures.homeTeamId)).innerJoin(away, eq(away.id, S.fixtures.awayTeamId))
    .innerJoin(hc, eq(hc.id, home.clubId)).innerJoin(ac, eq(ac.id, away.clubId))
    .innerJoin(S.competitionSeasons, eq(S.competitionSeasons.id, S.fixtures.competitionSeasonId)).innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
    .where(and(sql`(${home.clubId} in ${clubIds} or ${away.clubId} in ${clubIds})`, eq(S.fixtures.status, "scheduled"), isNull(S.fixtures.confirmedAt), sql`${S.fixtures.kickoffAt} > now()`))
    .orderBy(asc(S.fixtures.kickoffAt)).limit(limit);
}

/** Latest confirmed results posted by followed clubs. */
export async function fanResults(clubIds: string[], limit = 8) {
  if (!clubIds.length) return [];
  const db = await getDb();
  return db.select({ id: S.matches.id, playedOn: S.matches.playedOn, opponent: S.matches.opponentName, goalsFor: S.matches.goalsFor, goalsAgainst: S.matches.goalsAgainst, competition: S.matches.competition, club: S.clubs.name })
    .from(S.matches).innerJoin(S.clubs, eq(S.clubs.id, S.matches.clubId))
    .where(and(inArray(S.matches.clubId, clubIds), eq(S.matches.status, "confirmed"))).orderBy(desc(S.matches.playedOn)).limit(limit);
}

/** Popular clubs and players the fan does not follow yet. */
export async function suggestions(userId: string, clubIds: string[], playerIds: string[]) {
  const db = await getDb();
  const [clubs, players] = await Promise.all([
    db.select({ id: S.clubs.id, name: S.clubs.name, slug: S.clubs.slug, logoKey: S.clubs.logoKey, city: S.clubs.city,
      followers: sql<number>`(select count(*)::int from club_subscriptions s where s.club_id = clubs.id)` })
      .from(S.clubs).where(and(eq(S.clubs.suspended, false), clubIds.length ? notInArray(S.clubs.id, clubIds) : undefined)).orderBy(desc(sql`(select count(*) from club_subscriptions s where s.club_id = clubs.id)`), desc(S.clubs.createdAt)).limit(5),
    db.select({ id: S.players.id, name: S.players.name, photoKey: S.players.photoKey, club: S.clubs.name,
      followers: sql<number>`(select count(*)::int from player_follows f where f.player_id = players.id)` })
      .from(S.players).innerJoin(S.clubs, eq(S.clubs.id, S.players.clubId))
      .where(and(eq(S.players.hidden, false), eq(S.clubs.suspended, false), minorOk, playerIds.length ? notInArray(S.players.id, playerIds) : undefined, sql`players.user_id is distinct from ${userId}::uuid`))
      .orderBy(desc(sql`(select count(*) from player_follows f where f.player_id = players.id)`), desc(S.players.createdAt)).limit(5),
  ]);
  return { clubs, players };
}

/** Orders, tickets and donations this account placed while signed in. */
export async function myOrders(userId: string) {
  const db = await getDb();
  return db.select({ o: S.orders, club: S.clubs.name, clubSlug: S.clubs.slug, startsAt: S.ticketEvents.startsAt, venue: S.ticketEvents.venue })
    .from(S.orders).innerJoin(S.clubs, eq(S.clubs.id, S.orders.clubId))
    .leftJoin(S.ticketEvents, and(eq(S.orders.kind, "ticket"), eq(S.ticketEvents.id, S.orders.itemId)))
    .where(eq(S.orders.userId, userId)).orderBy(desc(S.orders.createdAt)).limit(100);
}
