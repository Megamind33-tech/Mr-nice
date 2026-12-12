import "server-only";
import { and, asc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { orgFor } from "@/lib/org-data";

/**
 * Who may run a fixture's live score: the match official appointed to it (while they still hold the officiating role
 * in that organisation), or the organisation's own results staff (admin, competitions). Clubs never can.
 */
export async function officiating(fixtureId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(fixtureId)) return null;
  const user = await getUser();
  if (!user) return null;
  const db = await getDb();
  const [row] = await db.select({ f: S.fixtures, e: S.competitionSeasons, c: S.competitions, org: S.organizations }).from(S.fixtures)
    .innerJoin(S.competitionSeasons, eq(S.competitionSeasons.id, S.fixtures.competitionSeasonId))
    .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
    .innerJoin(S.organizations, eq(S.organizations.id, S.competitions.organizationId))
    .where(eq(S.fixtures.id, fixtureId));
  if (!row) return null;
  const staff = await orgFor(row.org.slug, "confirm_results");
  const appointed = row.f.officialUserId === user.id && !!(await orgFor(row.org.slug, "officiate"));
  if (!staff && !appointed) return null;
  return { user, db, ...row, appointed };
}

/** Everything the console and the public pages show for one fixture. */
export async function fixtureSheet(fixtureId: string) {
  const db = await getDb();
  const ht = alias(S.teams, "ht"), at = alias(S.teams, "at"), hc = alias(S.clubs, "hc"), ac = alias(S.clubs, "ac");
  const [row] = await db.select({
    f: S.fixtures, competition: S.competitions.name, format: S.competitions.format, editionId: S.competitionSeasons.id, editionStatus: S.competitionSeasons.status,
    home: { clubId: hc.id, name: hc.name, accent: hc.accent, logoKey: hc.logoKey, team: ht.name },
    away: { clubId: ac.id, name: ac.name, accent: ac.accent, logoKey: ac.logoKey, team: at.name },
  }).from(S.fixtures)
    .innerJoin(S.competitionSeasons, eq(S.competitionSeasons.id, S.fixtures.competitionSeasonId))
    .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
    .innerJoin(ht, eq(ht.id, S.fixtures.homeTeamId)).innerJoin(hc, eq(hc.id, ht.clubId))
    .innerJoin(at, eq(at.id, S.fixtures.awayTeamId)).innerJoin(ac, eq(ac.id, at.clubId))
    .where(eq(S.fixtures.id, fixtureId));
  if (!row) return null;
  const scorer = alias(S.players, "scorer"), helper = alias(S.players, "helper");
  const [events, homeSquad, awaySquad] = await Promise.all([
    db.select({ e: S.fixtureEvents, player: scorer.name, assist: helper.name }).from(S.fixtureEvents)
      .leftJoin(scorer, eq(scorer.id, S.fixtureEvents.playerId)).leftJoin(helper, eq(helper.id, S.fixtureEvents.assistPlayerId))
      .where(eq(S.fixtureEvents.fixtureId, fixtureId)).orderBy(asc(S.fixtureEvents.createdAt)),
    squad(row.home.clubId), squad(row.away.clubId),
  ]);
  return { ...row, events, homeSquad, awaySquad };
}

async function squad(clubId: string) {
  return (await getDb()).select({ id: S.players.id, name: S.players.name, shirtNumber: S.players.shirtNumber }).from(S.players)
    .where(eq(S.players.clubId, clubId)).orderBy(asc(S.players.shirtNumber), asc(S.players.name));
}

/** Fixtures the signed-in user is appointed to officiate, unplayed first. */
export async function myAppointments(userId: string) {
  const db = await getDb();
  const ht = alias(S.teams, "ht"), at = alias(S.teams, "at"), hc = alias(S.clubs, "hc"), ac = alias(S.clubs, "ac");
  return db.select({ id: S.fixtures.id, kickoffAt: S.fixtures.kickoffAt, venue: S.fixtures.venue, status: S.fixtures.status, confirmedAt: S.fixtures.confirmedAt,
    homeScore: S.fixtures.homeScore, awayScore: S.fixtures.awayScore, competition: S.competitions.name, org: S.organizations.name,
    home: hc.name, away: ac.name, homeAccent: hc.accent, awayAccent: ac.accent, homeLogo: hc.logoKey, awayLogo: ac.logoKey })
    .from(S.fixtures).innerJoin(S.competitionSeasons, eq(S.competitionSeasons.id, S.fixtures.competitionSeasonId))
    .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId)).innerJoin(S.organizations, eq(S.organizations.id, S.competitions.organizationId))
    .innerJoin(ht, eq(ht.id, S.fixtures.homeTeamId)).innerJoin(hc, eq(hc.id, ht.clubId)).innerJoin(at, eq(at.id, S.fixtures.awayTeamId)).innerJoin(ac, eq(ac.id, at.clubId))
    .where(eq(S.fixtures.officialUserId, userId))
    .orderBy(sql`${S.fixtures.confirmedAt} is not null`, asc(S.fixtures.kickoffAt)).limit(60);
}

/** Unplayed fixtures of an organisation with their appointed official, for the coordinator's appointments page. */
export async function fixturesToStaff(orgId: string) {
  const db = await getDb();
  const ht = alias(S.teams, "ht"), at = alias(S.teams, "at"), hc = alias(S.clubs, "hc"), ac = alias(S.clubs, "ac");
  return db.select({ id: S.fixtures.id, kickoffAt: S.fixtures.kickoffAt, venue: S.fixtures.venue, stage: S.fixtures.stage, round: S.fixtures.round, status: S.fixtures.status,
    officialUserId: S.fixtures.officialUserId, competition: S.competitions.name, editionId: S.competitionSeasons.id,
    home: hc.name, away: ac.name, homeAccent: hc.accent, awayAccent: ac.accent, homeLogo: hc.logoKey, awayLogo: ac.logoKey })
    .from(S.fixtures).innerJoin(S.competitionSeasons, eq(S.competitionSeasons.id, S.fixtures.competitionSeasonId))
    .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
    .innerJoin(ht, eq(ht.id, S.fixtures.homeTeamId)).innerJoin(hc, eq(hc.id, ht.clubId)).innerJoin(at, eq(at.id, S.fixtures.awayTeamId)).innerJoin(ac, eq(ac.id, at.clubId))
    .where(and(eq(S.competitions.organizationId, orgId), isNull(S.fixtures.confirmedAt), inArray(S.competitionSeasons.status, ["scheduled", "in_progress"])))
    .orderBy(sql`${S.fixtures.kickoffAt} nulls last`, asc(S.fixtures.round), asc(S.fixtures.slot)).limit(200);
}

/** Members who can be appointed: those holding the match official role (or results staff, who can officiate anyway). */
export async function officialsOf(orgId: string) {
  const db = await getDb();
  return db.selectDistinctOn([S.users.id], { id: S.users.id, email: S.users.email }).from(S.organizationMembers)
    .innerJoin(S.users, eq(S.users.id, S.organizationMembers.userId))
    .where(and(eq(S.organizationMembers.organizationId, orgId), or(eq(S.organizationMembers.role, "match_official"), eq(S.organizationMembers.role, "competitions"), eq(S.organizationMembers.role, "admin"))))
    .orderBy(S.users.id);
}
