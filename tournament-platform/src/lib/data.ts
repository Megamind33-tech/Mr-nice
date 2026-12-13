import "server-only";
import { clubForUser } from "@/lib/club-studio";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { ageOn } from "@/lib/slug";

const { clubs, players } = schema;

/** The club this user runs: the one they own or, failing that, one where they are a staff admin. */
export async function getClubByOwner(userId: string) {
  return (await clubForUser(userId))?.club ?? null;
}

export async function getClubBySlug(slug: string) {
  const db = await getDb();
  const [club] = await db.select().from(clubs).where(eq(clubs.slug, slug));
  return club ?? null;
}

export async function listClubs(limit = 60) {
  const db = await getDb();
  return db.select().from(clubs).where(eq(clubs.suspended, false)).orderBy(desc(clubs.createdAt)).limit(limit);
}

export async function getSquad(clubId: string) {
  const db = await getDb();
  return db.select().from(players).where(eq(players.clubId, clubId)).orderBy(players.shirtNumber, players.name);
}

/** Public view: players under 18 appear only with guardian consent. */
export async function getPublicSquad(clubId: string) {
  const all = await getSquad(clubId);
  return all.filter((p) => !p.hidden && (ageOn(p.dateOfBirth) >= 18 || p.guardianConsent));
}

export async function getOwnedPlayer(clubId: string, playerId: string) {
  const db = await getDb();
  const [p] = await db.select().from(players).where(and(eq(players.id, playerId), eq(players.clubId, clubId)));
  return p ?? null;
}

// ---------- Matches ----------
const { matches, matchVideos, matchPlayers } = schema;

export async function getMatch(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const db = await getDb();
  const [m] = await db.select().from(matches).where(eq(matches.id, id));
  return m ?? null;
}

export async function getMatchVideos(matchId: string) {
  const db = await getDb();
  return db.select().from(matchVideos).where(eq(matchVideos.matchId, matchId)).orderBy(matchVideos.createdAt);
}

export async function getMatchPlayers(matchId: string) {
  const db = await getDb();
  return db
    .select({ playerId: matchPlayers.playerId, goals: matchPlayers.goals, assists: matchPlayers.assists, name: players.name, position: players.position, dateOfBirth: players.dateOfBirth, guardianConsent: players.guardianConsent })
    .from(matchPlayers)
    .innerJoin(players, eq(players.id, matchPlayers.playerId))
    .where(eq(matchPlayers.matchId, matchId));
}

export async function getClubMatches(clubId: string, limit = 50) {
  const db = await getDb();
  return db
    .select()
    .from(matches)
    .where(or(eq(matches.clubId, clubId), eq(matches.opponentClubId, clubId)))
    .orderBy(desc(matches.playedOn), desc(matches.createdAt))
    .limit(limit);
}


export async function getClubNames(ids: string[]) {
  if (ids.length === 0) return new Map<string, { name: string; slug: string }>();
  const db = await getDb();
  const rows = await db.select({ id: clubs.id, name: clubs.name, slug: clubs.slug }).from(clubs).where(inArray(clubs.id, ids));
  return new Map(rows.map((r) => [r.id, { name: r.name, slug: r.slug }]));
}

/** Footage of players under 18 is public only when the posting club confirmed guardian consent. */
export function videoIsPublic(m: { involvesMinors: boolean; guardianConsentVideo: boolean }) {
  return !m.involvesMinors || m.guardianConsentVideo;
}

// ---------- Player market and rankings ----------
import { sql } from "drizzle-orm";

export type RankedPlayer = {
  id: string; name: string; position: string; shirtNumber: number | null; dateOfBirth: string; openToOffers: boolean; photoKey: string | null;
  /** null for a free agent: a player with no club, who runs their own GSN account. */
  clubId: string | null; clubName: string; clubSlug: string; accent: string; freeAgent: boolean;
  goals: number; assists: number; matches: number; clips: number; points: number;
};

/**
 * Ranking points come only from matches with video evidence:
 * (3 per goal + 2 per assist), full value if the opponent confirmed the result, half if not yet confirmed, none if disputed.
 * Players under 18 appear only with guardian consent.
 */
export async function getLeaderboard(opts: { position?: string; openOnly?: boolean; clubId?: string; playerId?: string; limit?: number } = {}): Promise<RankedPlayer[]> {
  const db = await getDb();
  const where = [sql`(p.date_of_birth <= (current_date - interval '18 years') or p.guardian_consent)`, sql`not p.hidden`,
    // a free agent appears once they run their own account; a club's players only while the club is not suspended
    sql`((c.id is null and p.user_id is not null) or not c.suspended)`];
  if (opts.position) where.push(sql`p.position = ${opts.position}`);
  if (opts.openOnly) where.push(sql`p.open_to_offers`);
  if (opts.clubId) where.push(sql`p.club_id = ${opts.clubId}`);
  if (opts.playerId) where.push(sql`p.id = ${opts.playerId}`);
  const res = await db.execute(sql`
    select p.id, p.name, p.position, p.shirt_number as "shirtNumber", p.date_of_birth::text as "dateOfBirth", p.open_to_offers as "openToOffers", p.photo_key as "photoKey",
      c.id as "clubId", coalesce(c.name, 'Free agent') as "clubName", coalesce(c.slug, '') as "clubSlug", coalesce(c.accent, '#3a4030') as accent, (c.id is null) as "freeAgent",
      coalesce(sum(case when v.n > 0 and m.status <> 'disputed' then mp.goals else 0 end), 0)::int as goals,
      coalesce(sum(case when v.n > 0 and m.status <> 'disputed' then mp.assists else 0 end), 0)::int as assists,
      count(distinct case when v.n > 0 and m.status <> 'disputed' then m.id end)::int as clips,
      count(distinct m.id)::int as matches,
      coalesce(sum((3 * mp.goals + 2 * mp.assists) * (case when v.n > 0 then (case m.status when 'confirmed' then 1.0 when 'disputed' then 0 else 0.5 end) else 0 end)), 0)::float as points
    from players p
    left join clubs c on c.id = p.club_id
    left join match_players mp on mp.player_id = p.id
    left join matches m on m.id = mp.match_id
    left join lateral (select count(*) as n from match_videos mv where mv.match_id = m.id and not mv.hidden) v on true
    where ${sql.join(where, sql` and `)}
    group by p.id, c.id
    order by points desc, goals desc, p.name asc
    limit ${opts.limit ?? 60}`);
  const rows = (Array.isArray(res) ? res : (res as unknown as { rows: unknown[] }).rows) as RankedPlayer[];
  return rows;
}

/** Public clips for a player: matches where they contributed, with video the viewer may watch. */
export async function getPlayerClips(playerId: string) {
  const db = await getDb();
  const rows = await db
    .select({ match: matches, goals: matchPlayers.goals, assists: matchPlayers.assists })
    .from(matchPlayers)
    .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
    .where(eq(matchPlayers.playerId, playerId))
    .orderBy(desc(matches.playedOn));
  const out = [];
  for (const r of rows) {
    if (r.match.status === "disputed" || !videoIsPublic(r.match)) continue;
    const vids = (await getMatchVideos(r.match.id)).filter((v) => !v.hidden);
    if (vids.length) out.push({ ...r, videoKey: vids[0].storageKey });
  }
  return out;
}

export async function getPlayerById(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [p] = await getLeaderboard({ playerId: id, limit: 1 });
  return p ?? null;
}

export async function getInbox(clubId: string) {
  const db = await getDb();
  return db
    .select({ id: inquiries.id, message: inquiries.message, createdAt: inquiries.createdAt, playerId: inquiries.playerId, playerName: players.name, fromName: clubs.name, fromSlug: clubs.slug, fromEmail: schema.users.email })
    .from(inquiries)
    .innerJoin(players, eq(players.id, inquiries.playerId))
    .innerJoin(clubs, eq(clubs.id, inquiries.fromClubId))
    .innerJoin(schema.users, eq(schema.users.id, clubs.ownerId))
    .where(eq(inquiries.toClubId, clubId))
    .orderBy(desc(inquiries.createdAt))
    .limit(50);
}
const { inquiries } = schema;
