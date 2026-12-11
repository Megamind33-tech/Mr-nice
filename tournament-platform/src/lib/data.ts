import "server-only";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { ageOn } from "@/lib/slug";

const { clubs, players } = schema;

export async function getClubByOwner(ownerId: string) {
  const db = await getDb();
  const [club] = await db.select().from(clubs).where(eq(clubs.ownerId, ownerId));
  return club ?? null;
}

export async function getClubBySlug(slug: string) {
  const db = await getDb();
  const [club] = await db.select().from(clubs).where(eq(clubs.slug, slug));
  return club ?? null;
}

export async function listClubs(limit = 60) {
  const db = await getDb();
  return db.select().from(clubs).orderBy(desc(clubs.createdAt)).limit(limit);
}

export async function getSquad(clubId: string) {
  const db = await getDb();
  return db.select().from(players).where(eq(players.clubId, clubId)).orderBy(players.shirtNumber, players.name);
}

/** Public view: players under 18 appear only with guardian consent. */
export async function getPublicSquad(clubId: string) {
  const all = await getSquad(clubId);
  return all.filter((p) => ageOn(p.dateOfBirth) >= 18 || p.guardianConsent);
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

export async function getAwaitingConfirmation(clubId: string) {
  const db = await getDb();
  return db
    .select()
    .from(matches)
    .where(and(eq(matches.opponentClubId, clubId), eq(matches.status, "unverified")))
    .orderBy(desc(matches.createdAt));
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
