import "server-only";
import { and, asc, desc, eq, ilike, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb, schema as S } from "@/db";

/** The season the console works in: the one in play, else the one taking registrations, else planning, else the newest. */
export async function currentSeason(orgId: string) {
  const db = await getDb();
  const rows = await db.select().from(S.seasons).where(eq(S.seasons.organizationId, orgId)).orderBy(desc(S.seasons.startsOn));
  return rows.find((s) => s.status === "active") ?? rows.find((s) => s.status === "registration") ?? rows.find((s) => s.status === "planning") ?? rows[0] ?? null;
}

const editionsOf = (orgId: string) => sql`(select cs.id from competition_seasons cs join competitions c on c.id = cs.competition_id where c.organization_id = ${orgId})`;

/** Results that are due: both teams known, kick-off passed (or no date), not yet official, in a running competition. */
const dueWhere = (orgId: string) => and(
  sql`${S.fixtures.competitionSeasonId} in ${editionsOf(orgId)}`,
  isNull(S.fixtures.confirmedAt), isNotNull(S.fixtures.homeTeamId), isNotNull(S.fixtures.awayTeamId),
  inArray(S.fixtures.status, ["scheduled", "live", "played"]),
  or(isNull(S.fixtures.kickoffAt), lt(S.fixtures.kickoffAt, new Date())),
  sql`(select status from competition_seasons where id = ${S.fixtures.competitionSeasonId}) in ('scheduled','in_progress')`,
);

/** Counts for the menu badges and the overview. */
export async function consoleCounts(orgId: string) {
  const db = await getDb();
  const [r] = await db.select({
    clubs: sql<number>`(select count(*)::int from club_affiliations a where a.organization_id = ${orgId} and a.status = 'pending')`,
    entries: sql<number>`(select count(*)::int from competition_entries e where e.status = 'pending' and e.competition_season_id in ${editionsOf(orgId)})`,
    players: sql<number>`(select count(*)::int from player_registrations r where r.organization_id = ${orgId} and r.status = 'pending')`,
  }).from(sql`(select 1) as one`);
  const [d] = await db.select({ n: sql<number>`count(*)::int` }).from(S.fixtures).where(dueWhere(orgId));
  return { ...r, results: d.n, approvals: r.clubs + r.entries + r.players };
}

/** Headline numbers for one season. */
export async function seasonStats(orgId: string, seasonId: string) {
  const db = await getDb();
  const [r] = await db.select({
    clubs: sql<number>`(select count(*)::int from club_affiliations a where a.organization_id = ${orgId} and a.season_id = ${seasonId} and a.status = 'approved')`,
    players: sql<number>`(select count(*)::int from player_registrations r where r.organization_id = ${orgId} and r.season_id = ${seasonId} and r.status = 'approved')`,
    competitions: sql<number>`(select count(*)::int from competition_seasons cs join competitions c on c.id = cs.competition_id where c.organization_id = ${orgId} and cs.season_id = ${seasonId} and cs.status not in ('cancelled'))`,
    played: sql<number>`(select count(*)::int from fixtures f join competition_seasons cs on cs.id = f.competition_season_id where cs.season_id = ${seasonId} and f.competition_season_id in ${editionsOf(orgId)} and f.confirmed_at is not null)`,
    total: sql<number>`(select count(*)::int from fixtures f join competition_seasons cs on cs.id = f.competition_season_id where cs.season_id = ${seasonId} and f.competition_season_id in ${editionsOf(orgId)} and f.status not in ('cancelled'))`,
    goals: sql<number>`(select coalesce(sum(f.home_score + f.away_score),0)::int from fixtures f join competition_seasons cs on cs.id = f.competition_season_id where cs.season_id = ${seasonId} and f.competition_season_id in ${editionsOf(orgId)} and f.confirmed_at is not null)`,
  }).from(sql`(select 1) as one`);
  return r;
}

/** Every editions of a season with progress, for the overview. */
export async function seasonEditions(orgId: string, seasonId: string) {
  const db = await getDb();
  return db.select({
    id: S.competitionSeasons.id, status: S.competitionSeasons.status, name: S.competitions.name, format: S.competitions.format, maxTeams: S.competitionSeasons.maxTeams,
    teams: sql<number>`(select count(*)::int from competition_entries e where e.competition_season_id = competition_seasons.id and e.status = 'accepted')`,
    played: sql<number>`(select count(*)::int from fixtures f where f.competition_season_id = competition_seasons.id and f.confirmed_at is not null)`,
    total: sql<number>`(select count(*)::int from fixtures f where f.competition_season_id = competition_seasons.id and f.status <> 'cancelled' and f.home_team_id is not null and f.away_team_id is not null)`,
  }).from(S.competitionSeasons).innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
    .where(and(eq(S.competitions.organizationId, orgId), eq(S.competitionSeasons.seasonId, seasonId))).orderBy(asc(S.competitions.tier), asc(S.competitions.name));
}

/** Everything waiting for a decision, across seasons. */
export async function approvalQueue(orgId: string) {
  const db = await getDb();
  const [clubs, entries, players] = await Promise.all([
    db.select({ id: S.clubAffiliations.id, status: S.clubAffiliations.status, createdAt: S.clubAffiliations.createdAt, club: S.clubs.name, clubSlug: S.clubs.slug, city: S.clubs.city, country: S.clubs.country, season: S.seasons.name,
      teams: sql<number>`(select count(*)::int from teams t where t.club_id = clubs.id)` })
      .from(S.clubAffiliations).innerJoin(S.clubs, eq(S.clubs.id, S.clubAffiliations.clubId)).innerJoin(S.seasons, eq(S.seasons.id, S.clubAffiliations.seasonId))
      .where(and(eq(S.clubAffiliations.organizationId, orgId), eq(S.clubAffiliations.status, "pending"))).orderBy(asc(S.clubAffiliations.createdAt)),
    db.select({ id: S.competitionEntries.id, createdAt: S.competitionEntries.createdAt, team: S.teams.name, club: S.clubs.name, clubSlug: S.clubs.slug, competition: S.competitions.name, season: S.seasons.name,
      maxTeams: S.competitionSeasons.maxTeams, affiliation: S.clubAffiliations.status,
      accepted: sql<number>`(select count(*)::int from competition_entries x where x.competition_season_id = competition_seasons.id and x.status = 'accepted')` })
      .from(S.competitionEntries).innerJoin(S.competitionSeasons, eq(S.competitionSeasons.id, S.competitionEntries.competitionSeasonId))
      .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId)).innerJoin(S.seasons, eq(S.seasons.id, S.competitionSeasons.seasonId))
      .innerJoin(S.teams, eq(S.teams.id, S.competitionEntries.teamId)).innerJoin(S.clubs, eq(S.clubs.id, S.teams.clubId))
      .leftJoin(S.clubAffiliations, and(eq(S.clubAffiliations.clubId, S.clubs.id), eq(S.clubAffiliations.organizationId, orgId), eq(S.clubAffiliations.seasonId, S.seasons.id)))
      .where(and(eq(S.competitions.organizationId, orgId), eq(S.competitionEntries.status, "pending"))).orderBy(asc(S.competitionEntries.createdAt)),
    db.select({ id: S.playerRegistrations.id, createdAt: S.playerRegistrations.createdAt, player: S.players.name, dob: S.players.dateOfBirth, position: S.players.position,
      team: S.teams.name, ageGroup: S.teams.ageGroup, club: S.clubs.name, season: S.seasons.name, cutoff: S.seasons.ageCutoffOn })
      .from(S.playerRegistrations).innerJoin(S.players, eq(S.players.id, S.playerRegistrations.playerId)).innerJoin(S.teams, eq(S.teams.id, S.playerRegistrations.teamId))
      .innerJoin(S.clubs, eq(S.clubs.id, S.teams.clubId)).innerJoin(S.seasons, eq(S.seasons.id, S.playerRegistrations.seasonId))
      .where(and(eq(S.playerRegistrations.organizationId, orgId), eq(S.playerRegistrations.status, "pending"))).orderBy(asc(S.playerRegistrations.createdAt)),
  ]);
  return { clubs, entries, players };
}

/** Member clubs: one row per club with its status in the chosen season and its numbers. */
export async function orgClubs(orgId: string, seasonId: string, q = "") {
  const db = await getDb();
  return db.select({ id: S.clubAffiliations.id, status: S.clubAffiliations.status, name: S.clubs.name, slug: S.clubs.slug, city: S.clubs.city, country: S.clubs.country, logoKey: S.clubs.logoKey,
    teams: sql<number>`(select count(distinct e.team_id)::int from competition_entries e join teams t on t.id = e.team_id join competition_seasons cs on cs.id = e.competition_season_id where t.club_id = clubs.id and cs.season_id = ${seasonId} and e.status = 'accepted')`,
    players: sql<number>`(select count(*)::int from player_registrations r join teams t on t.id = r.team_id where t.club_id = clubs.id and r.organization_id = ${orgId} and r.season_id = ${seasonId} and r.status = 'approved')`,
    waiting: sql<number>`(select count(*)::int from player_registrations r join teams t on t.id = r.team_id where t.club_id = clubs.id and r.organization_id = ${orgId} and r.season_id = ${seasonId} and r.status = 'pending')` })
    .from(S.clubAffiliations).innerJoin(S.clubs, eq(S.clubs.id, S.clubAffiliations.clubId))
    .where(and(eq(S.clubAffiliations.organizationId, orgId), eq(S.clubAffiliations.seasonId, seasonId), q ? ilike(S.clubs.name, `%${q}%`) : undefined)).orderBy(asc(S.clubs.name));
}

/** The player register for a season, filtered. */
export async function orgRegister(orgId: string, seasonId: string, f: { status?: string; q?: string }) {
  const db = await getDb();
  return db.select({ id: S.playerRegistrations.id, status: S.playerRegistrations.status, number: S.playerRegistrations.registrationNumber, player: S.players.name, playerId: S.players.id, dob: S.players.dateOfBirth,
    position: S.players.position, team: S.teams.name, ageGroup: S.teams.ageGroup, club: S.clubs.name })
    .from(S.playerRegistrations).innerJoin(S.players, eq(S.players.id, S.playerRegistrations.playerId)).innerJoin(S.teams, eq(S.teams.id, S.playerRegistrations.teamId)).innerJoin(S.clubs, eq(S.clubs.id, S.teams.clubId))
    .where(and(eq(S.playerRegistrations.organizationId, orgId), eq(S.playerRegistrations.seasonId, seasonId),
      f.status ? eq(S.playerRegistrations.status, f.status) : undefined,
      f.q ? or(ilike(S.players.name, `%${f.q}%`), ilike(S.clubs.name, `%${f.q}%`), ilike(S.playerRegistrations.registrationNumber, `%${f.q}%`)) : undefined))
    .orderBy(asc(S.clubs.name), asc(S.players.name)).limit(500);
}

/** Fixtures waiting for an official result, oldest first, and the latest official results. */
export async function orgResults(orgId: string) {
  const db = await getDb();
  const home = alias(S.teams, "home"), away = alias(S.teams, "away");
  const hc = alias(S.clubs, "hc"), ac = alias(S.clubs, "ac");
  const base = () => db.select({ f: S.fixtures, home: hc.name, homeTeam: home.name, away: ac.name, awayTeam: away.name, competition: S.competitions.name, format: S.competitions.format,
    matchStatus: S.matches.status })
    .from(S.fixtures).innerJoin(S.competitionSeasons, eq(S.competitionSeasons.id, S.fixtures.competitionSeasonId)).innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
    .leftJoin(home, eq(home.id, S.fixtures.homeTeamId)).leftJoin(away, eq(away.id, S.fixtures.awayTeamId))
    .leftJoin(hc, eq(hc.id, home.clubId)).leftJoin(ac, eq(ac.id, away.clubId)).leftJoin(S.matches, eq(S.matches.id, S.fixtures.matchId));
  const [due, recent] = await Promise.all([
    base().where(dueWhere(orgId)).orderBy(sql`${S.fixtures.kickoffAt} asc nulls last`, asc(S.fixtures.round), asc(S.fixtures.slot)).limit(100),
    base().where(and(sql`${S.fixtures.competitionSeasonId} in ${editionsOf(orgId)}`, isNotNull(S.fixtures.confirmedAt), isNotNull(S.fixtures.homeTeamId), isNotNull(S.fixtures.awayTeamId)))
      .orderBy(desc(S.fixtures.confirmedAt)).limit(20),
  ]);
  return { due, recent };
}

/** Upcoming fixtures across the organisation, soonest first. */
export async function upcomingFixtures(orgId: string, limit = 6) {
  const db = await getDb();
  const home = alias(S.teams, "home"), away = alias(S.teams, "away");
  const hc = alias(S.clubs, "hc"), ac = alias(S.clubs, "ac");
  return db.select({ id: S.fixtures.id, kickoffAt: S.fixtures.kickoffAt, venue: S.fixtures.venue, home: hc.name, away: ac.name, homeAccent: hc.accent, awayAccent: ac.accent, homeLogo: hc.logoKey, awayLogo: ac.logoKey, competition: S.competitions.name, editionId: S.competitionSeasons.id })
    .from(S.fixtures).innerJoin(S.competitionSeasons, eq(S.competitionSeasons.id, S.fixtures.competitionSeasonId)).innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
    .innerJoin(home, eq(home.id, S.fixtures.homeTeamId)).innerJoin(away, eq(away.id, S.fixtures.awayTeamId))
    .innerJoin(hc, eq(hc.id, home.clubId)).innerJoin(ac, eq(ac.id, away.clubId))
    .where(and(eq(S.competitions.organizationId, orgId), eq(S.fixtures.status, "scheduled"), isNull(S.fixtures.confirmedAt), sql`${S.fixtures.kickoffAt} > now()`))
    .orderBy(asc(S.fixtures.kickoffAt)).limit(limit);
}
