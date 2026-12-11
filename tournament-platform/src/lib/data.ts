import "server-only";
import { and, desc, eq } from "drizzle-orm";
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
