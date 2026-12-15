import "server-only";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";

export type Find = { q?: string; kind?: string; position?: string; level?: string; place?: string; gender?: string; age?: number | null; minor?: boolean };
/** Open opportunities from teams that are not suspended. A player under 18 only sees teams GSN has verified. */
export async function findOpportunities(f: Find, playerId?: string) {
  const db = await getDb();
  const w = [eq(S.opportunities.status, "open"), eq(S.clubs.suspended, false)];
  if (f.minor) w.push(sql`${S.clubs.verifiedAt} is not null`);
  if (playerId) w.push(sql`not exists (select 1 from recruitment_blocks b where b.player_id = ${playerId} and b.club_id = ${S.opportunities.clubId})`);
  if (f.kind) w.push(eq(S.opportunities.kind, f.kind));
  if (f.level) w.push(eq(S.opportunities.level, f.level));
  if (f.gender) w.push(or(eq(S.opportunities.gender, f.gender), eq(S.opportunities.gender, "mixed"))!);
  if (f.position) w.push(or(eq(S.opportunities.positions, ""), ilike(S.opportunities.positions, `%${f.position}%`))!);
  if (f.place) w.push(or(ilike(S.opportunities.city, `%${f.place}%`), ilike(S.opportunities.country, `%${f.place}%`))!);
  if (f.q) w.push(or(ilike(S.opportunities.title, `%${f.q}%`), ilike(S.opportunities.description, `%${f.q}%`), ilike(S.clubs.name, `%${f.q}%`))!);
  if (f.age != null) w.push(sql`(${S.opportunities.ageMin} is null or ${S.opportunities.ageMin} <= ${f.age}) and (${S.opportunities.ageMax} is null or ${S.opportunities.ageMax} >= ${f.age})`);
  w.push(sql`(${S.opportunities.deadline} is null or ${S.opportunities.deadline} >= current_date)`);
  return db.select({ o: S.opportunities, club: S.clubs.name, clubKind: S.clubs.kind, verified: S.clubs.verifiedAt }).from(S.opportunities)
    .innerJoin(S.clubs, eq(S.clubs.id, S.opportunities.clubId)).where(and(...w)).orderBy(desc(S.opportunities.createdAt)).limit(60);
}
export async function opportunityById(id: string) {
  const db = await getDb();
  const [r] = await db.select({ o: S.opportunities, club: S.clubs.name, clubKind: S.clubs.kind, verified: S.clubs.verifiedAt, suspended: S.clubs.suspended }).from(S.opportunities)
    .innerJoin(S.clubs, eq(S.clubs.id, S.opportunities.clubId)).where(eq(S.opportunities.id, id));
  return r ?? null;
}
export async function myApplications(playerId: string) {
  const db = await getDb();
  return db.select({ a: S.opportunityApplications, o: S.opportunities, club: S.clubs.name, verified: S.clubs.verifiedAt }).from(S.opportunityApplications)
    .innerJoin(S.opportunities, eq(S.opportunities.id, S.opportunityApplications.opportunityId)).innerJoin(S.clubs, eq(S.clubs.id, S.opportunities.clubId))
    .where(eq(S.opportunityApplications.playerId, playerId)).orderBy(desc(S.opportunityApplications.updatedAt));
}
export async function thread(applicationId: string) {
  const db = await getDb();
  return db.select().from(S.applicationMessages).where(eq(S.applicationMessages.applicationId, applicationId)).orderBy(S.applicationMessages.createdAt);
}
export async function clubOpportunities(clubId: string) {
  const db = await getDb();
  return db.select({ o: S.opportunities, applicants: sql<number>`(select count(*)::int from opportunity_applications a where a.opportunity_id = ${S.opportunities.id})` })
    .from(S.opportunities).where(eq(S.opportunities.clubId, clubId)).orderBy(desc(S.opportunities.createdAt));
}
/** Applicants to one opportunity. Only what the player chose to submit plus their football profile: no contact details, no date of birth. */
export async function applicantsFor(opportunityId: string) {
  const db = await getDb();
  return db.select({ a: S.opportunityApplications, p: { id: S.players.id, name: S.players.name, position: S.players.position, publicCode: S.players.publicCode, level: S.players.playingLevel, city: S.players.locationCity, country: S.players.locationCountry, currentTeam: S.players.currentTeamName, dob: S.players.dateOfBirth, foot: S.players.preferredFoot, height: S.players.heightCm } })
    .from(S.opportunityApplications).innerJoin(S.players, eq(S.players.id, S.opportunityApplications.playerId)).where(eq(S.opportunityApplications.opportunityId, opportunityId)).orderBy(desc(S.opportunityApplications.updatedAt));
}

/** Whether either side has blocked the other. A block from either side stops applications and messages between them. */
export async function isBlocked(playerId: string, clubId: string) {
  const db = await getDb();
  const [r] = await db.select({ s: S.recruitmentBlocks.bySide }).from(S.recruitmentBlocks).where(and(eq(S.recruitmentBlocks.playerId, playerId), eq(S.recruitmentBlocks.clubId, clubId))).limit(1);
  return !!r;
}

export type Finder = { clubId?: string; q?: string; position?: string; level?: string; place?: string; viewer: "anonymous" | "verified_team" };
/**
 * Players who say they are open to a move, for a viewer. Backend rule, not a page rule: never hidden, never under 18 (a minor
 * applies to a team, a team does not search for a minor), and only the visibility the player chose: public for anyone,
 * verified for teams GSN has verified. No contact details, no date of birth.
 */
export async function findPlayers(f: Finder) {
  const db = await getDb();
  const p = S.players;
  const w = [sql`not ${p.hidden}`, sql`${p.dateOfBirth} <= (current_date - interval '18 years')`, sql`${p.availability} <> 'unavailable'`, eq(p.analysisPublic, true),
    f.viewer === "verified_team" ? sql`${p.availabilityVisibility} in ('public','verified')` : sql`${p.availabilityVisibility} = 'public'`];
  if (f.position) w.push(eq(p.position, f.position));
  if (f.level) w.push(eq(p.playingLevel, f.level));
  if (f.place) w.push(or(ilike(p.locationCity, `%${f.place}%`), ilike(p.locationCountry, `%${f.place}%`))!);
  if (f.q) w.push(ilike(p.name, `%${f.q}%`));
  if (f.clubId) w.push(sql`not exists (select 1 from recruitment_blocks b where b.player_id = ${p.id} and b.club_id = ${f.clubId} and b.by_side = 'player')`);
  return db.select({ id: p.id, name: p.name, code: p.publicCode, position: p.position, level: p.playingLevel, city: p.locationCity, country: p.locationCountry, availability: p.availability, dob: p.dateOfBirth, clubId: p.clubId })
    .from(p).where(and(...w)).orderBy(desc(p.createdAt)).limit(60);
}
