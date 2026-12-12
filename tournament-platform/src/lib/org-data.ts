import "server-only";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { orgAllows, type OrgAction, type OrgRole } from "@/lib/governance";

export const ORG_KINDS = { association: "Association", league_operator: "League or tournament organiser", federation: "Federation", region: "Regional association" } as const;

export async function getSports() {
  return (await getDb()).select({ id: S.sports.id, slug: S.sports.slug, name: S.sports.name, profile: S.sports.profile }).from(S.sports).orderBy(asc(S.sports.name));
}

/** Organizations the user has any role in. */
export async function getMyOrgs(userId: string) {
  const db = await getDb();
  return db.selectDistinctOn([S.organizations.id], { id: S.organizations.id, name: S.organizations.name, slug: S.organizations.slug, kind: S.organizations.kind })
    .from(S.organizationMembers).innerJoin(S.organizations, eq(S.organizations.id, S.organizationMembers.organizationId))
    .where(eq(S.organizationMembers.userId, userId)).orderBy(S.organizations.id);
}

/** The organization followed by its parents, root last. */
async function ancestry(orgId: string) {
  const db = await getDb();
  const ids: string[] = [];
  for (let cur: string | null = orgId; cur && ids.length < 16; ) {
    ids.push(cur);
    const [row] = await db.select({ parentId: S.organizations.parentId }).from(S.organizations).where(eq(S.organizations.id, cur));
    cur = row?.parentId ?? null;
  }
  return ids;
}

/**
 * Loads an organization by slug for a signed-in user allowed to do `action` there (directly or through a parent).
 * Returns null when the organization does not exist or the user may not act; callers show 404 so private bodies stay hidden.
 */
export async function orgFor(slug: string, action: OrgAction) {
  const user = await getUser();
  if (!user) return null;
  const db = await getDb();
  const [org] = await db.select().from(S.organizations).where(eq(S.organizations.slug, slug));
  if (!org || org.suspended) return null;
  const chain = await ancestry(org.id);
  const rows = await db.select({ organizationId: S.organizationMembers.organizationId, role: S.organizationMembers.role })
    .from(S.organizationMembers).where(and(eq(S.organizationMembers.userId, user.id), inArray(S.organizationMembers.organizationId, chain)));
  const roles = new Map<string, OrgRole[]>();
  for (const r of rows) roles.set(r.organizationId, [...(roles.get(r.organizationId) ?? []), r.role as OrgRole]);
  if (!orgAllows(roles, chain, action)) return null;
  const can = (a: OrgAction) => orgAllows(roles, chain, a);
  return { user, org, can };
}

export async function getSeasons(orgId: string) {
  return (await getDb()).select().from(S.seasons).where(eq(S.seasons.organizationId, orgId)).orderBy(desc(S.seasons.startsOn));
}

export async function getCompetitions(orgId: string) {
  const db = await getDb();
  return db.select({ c: S.competitions, sport: S.sports.name }).from(S.competitions).innerJoin(S.sports, eq(S.sports.id, S.competitions.sportId))
    .where(eq(S.competitions.organizationId, orgId)).orderBy(asc(S.competitions.tier), asc(S.competitions.name));
}

export async function getSeason(orgId: string, seasonId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(seasonId)) return null;
  const [s] = await (await getDb()).select().from(S.seasons).where(and(eq(S.seasons.id, seasonId), eq(S.seasons.organizationId, orgId)));
  return s ?? null;
}

export async function getEditions(seasonId: string) {
  const db = await getDb();
  return db.select({ e: S.competitionSeasons, c: S.competitions }).from(S.competitionSeasons)
    .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
    .where(eq(S.competitionSeasons.seasonId, seasonId)).orderBy(asc(S.competitions.tier), asc(S.competitions.name));
}

/* ----------------------------------------------------------------------------- Club entries */

export async function getClubTeams(clubId: string) {
  const db = await getDb();
  return db.select({ t: S.teams, sport: S.sports.name }).from(S.teams).innerJoin(S.sports, eq(S.sports.id, S.teams.sportId))
    .where(and(eq(S.teams.clubId, clubId), eq(S.teams.archived, false))).orderBy(asc(S.teams.name));
}

/** Competitions taking entries now: the edition is open for registration in a season that has not finished, from a body that is not suspended. */
export async function getOpenEditions() {
  const db = await getDb();
  return db.select({ e: S.competitionSeasons, c: S.competitions, s: S.seasons, o: { id: S.organizations.id, name: S.organizations.name }, sport: S.sports.name })
    .from(S.competitionSeasons)
    .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
    .innerJoin(S.seasons, eq(S.seasons.id, S.competitionSeasons.seasonId))
    .innerJoin(S.organizations, eq(S.organizations.id, S.competitions.organizationId))
    .innerJoin(S.sports, eq(S.sports.id, S.competitions.sportId))
    .where(and(eq(S.competitionSeasons.status, "registration"), inArray(S.seasons.status, ["registration", "active"]), eq(S.organizations.suspended, false)))
    .orderBy(asc(S.organizations.name), asc(S.competitions.name)).limit(200);
}

/** The club's entries with competition, season and organisation, newest first. */
export async function getClubEntries(clubId: string) {
  const db = await getDb();
  return db.select({ entry: S.competitionEntries, team: S.teams.name, c: S.competitions.name, season: S.seasons.name, org: S.organizations.name, edition: S.competitionSeasons.status })
    .from(S.competitionEntries)
    .innerJoin(S.teams, eq(S.teams.id, S.competitionEntries.teamId))
    .innerJoin(S.competitionSeasons, eq(S.competitionSeasons.id, S.competitionEntries.competitionSeasonId))
    .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
    .innerJoin(S.seasons, eq(S.seasons.id, S.competitionSeasons.seasonId))
    .innerJoin(S.organizations, eq(S.organizations.id, S.competitions.organizationId))
    .where(eq(S.teams.clubId, clubId)).orderBy(desc(S.competitionEntries.createdAt));
}

/** Club applications to join the organisation for a season. */
export async function getAffiliations(orgId: string, seasonId: string) {
  const db = await getDb();
  return db.select({ a: S.clubAffiliations, club: { name: S.clubs.name, slug: S.clubs.slug, city: S.clubs.city } }).from(S.clubAffiliations)
    .innerJoin(S.clubs, eq(S.clubs.id, S.clubAffiliations.clubId))
    .where(and(eq(S.clubAffiliations.organizationId, orgId), eq(S.clubAffiliations.seasonId, seasonId))).orderBy(asc(S.clubs.name));
}

/** Entries for every edition in a season, with the club's affiliation status. */
export async function getSeasonEntries(orgId: string, seasonId: string) {
  const db = await getDb();
  return db.select({ entry: S.competitionEntries, team: S.teams.name, club: S.clubs.name, clubSlug: S.clubs.slug, affiliation: S.clubAffiliations.status })
    .from(S.competitionEntries)
    .innerJoin(S.competitionSeasons, eq(S.competitionSeasons.id, S.competitionEntries.competitionSeasonId))
    .innerJoin(S.teams, eq(S.teams.id, S.competitionEntries.teamId))
    .innerJoin(S.clubs, eq(S.clubs.id, S.teams.clubId))
    .leftJoin(S.clubAffiliations, and(eq(S.clubAffiliations.clubId, S.clubs.id), eq(S.clubAffiliations.organizationId, orgId), eq(S.clubAffiliations.seasonId, seasonId)))
    .where(eq(S.competitionSeasons.seasonId, seasonId)).orderBy(asc(S.clubs.name), asc(S.teams.name));
}

/** Player registrations for a season, newest first. */
export async function getSeasonRegistrations(orgId: string, seasonId: string) {
  const db = await getDb();
  return db.select({ r: S.playerRegistrations, player: S.players.name, dob: S.players.dateOfBirth, team: S.teams.name, ageGroup: S.teams.ageGroup, club: S.clubs.name })
    .from(S.playerRegistrations)
    .innerJoin(S.players, eq(S.players.id, S.playerRegistrations.playerId))
    .innerJoin(S.teams, eq(S.teams.id, S.playerRegistrations.teamId))
    .innerJoin(S.clubs, eq(S.clubs.id, S.teams.clubId))
    .where(and(eq(S.playerRegistrations.organizationId, orgId), eq(S.playerRegistrations.seasonId, seasonId)))
    .orderBy(desc(S.playerRegistrations.createdAt));
}

/** A club's affiliations (with organisation and season) and its player registrations. */
export async function getClubAffiliations(clubId: string) {
  const db = await getDb();
  return db.select({ a: S.clubAffiliations, org: S.organizations.name, season: S.seasons.name, seasonStatus: S.seasons.status }).from(S.clubAffiliations)
    .innerJoin(S.organizations, eq(S.organizations.id, S.clubAffiliations.organizationId)).innerJoin(S.seasons, eq(S.seasons.id, S.clubAffiliations.seasonId))
    .where(eq(S.clubAffiliations.clubId, clubId)).orderBy(desc(S.seasons.startsOn));
}
export async function getClubRegistrations(clubId: string) {
  const db = await getDb();
  return db.select({ r: S.playerRegistrations, player: S.players.name, team: S.teams.name, org: S.organizations.name, season: S.seasons.name }).from(S.playerRegistrations)
    .innerJoin(S.teams, eq(S.teams.id, S.playerRegistrations.teamId)).innerJoin(S.players, eq(S.players.id, S.playerRegistrations.playerId))
    .innerJoin(S.organizations, eq(S.organizations.id, S.playerRegistrations.organizationId)).innerJoin(S.seasons, eq(S.seasons.id, S.playerRegistrations.seasonId))
    .where(eq(S.teams.clubId, clubId)).orderBy(desc(S.playerRegistrations.createdAt)).limit(200);
}

/** An edition with everything its public page needs. Null when it does not exist or its organisation is suspended. */
export async function getEditionDetail(editionId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(editionId)) return null;
  const db = await getDb();
  const [row] = await db.select({ e: S.competitionSeasons, c: S.competitions, s: S.seasons, o: S.organizations, sport: S.sports.name }).from(S.competitionSeasons)
    .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId)).innerJoin(S.seasons, eq(S.seasons.id, S.competitionSeasons.seasonId))
    .innerJoin(S.organizations, eq(S.organizations.id, S.competitions.organizationId)).innerJoin(S.sports, eq(S.sports.id, S.competitions.sportId))
    .where(eq(S.competitionSeasons.id, editionId));
  if (!row || row.o.suspended) return null;
  const [fixtures, entries, live] = await Promise.all([
    db.select().from(S.fixtures).where(eq(S.fixtures.competitionSeasonId, editionId)).orderBy(asc(S.fixtures.round), asc(S.fixtures.slot)),
    db.select({ entry: S.competitionEntries, team: S.teams.name, club: S.clubs.name, clubSlug: S.clubs.slug, accent: S.clubs.accent, logoKey: S.clubs.logoKey }).from(S.competitionEntries)
      .innerJoin(S.teams, eq(S.teams.id, S.competitionEntries.teamId)).innerJoin(S.clubs, eq(S.clubs.id, S.teams.clubId))
      .where(and(eq(S.competitionEntries.competitionSeasonId, editionId), eq(S.competitionEntries.status, "accepted"))),
    db.select({ id: S.liveMatches.id, fixtureId: S.liveMatches.fixtureId }).from(S.liveMatches).innerJoin(S.fixtures, eq(S.fixtures.id, S.liveMatches.fixtureId))
      .innerJoin(S.clubs, eq(S.clubs.id, S.liveMatches.clubId)).where(and(eq(S.fixtures.competitionSeasonId, editionId), eq(S.liveMatches.status, "live"), eq(S.clubs.suspended, false))),
  ]);
  return { ...row, fixtures, entries, live: new Map(live.map((l) => [l.fixtureId!, l.id])) };
}

export async function getMembers(orgId: string) {
  const db = await getDb();
  const [members, invites] = await Promise.all([
    db.select({ userId: S.organizationMembers.userId, role: S.organizationMembers.role, email: S.users.email }).from(S.organizationMembers)
      .innerJoin(S.users, eq(S.users.id, S.organizationMembers.userId)).where(eq(S.organizationMembers.organizationId, orgId)).orderBy(asc(S.users.email)),
    db.select().from(S.organizationInvites).where(and(eq(S.organizationInvites.organizationId, orgId), isNull(S.organizationInvites.acceptedAt))).orderBy(desc(S.organizationInvites.createdAt)),
  ]);
  return { members, invites };
}
