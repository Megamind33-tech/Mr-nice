import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { ageOnDate } from "@/lib/billing/rules";
import { ADULT_AGE } from "@/lib/experiences";

/** A player's offers. Offers of a player under 18, or whose club is suspended, are never shown publicly. */
export async function offersOf(playerId: string, publicOnly = true) {
  const db = await getDb();
  const [p] = await db.select({ dob: S.players.dateOfBirth, suspended: S.clubs.suspended }).from(S.players).innerJoin(S.clubs, eq(S.clubs.id, S.players.clubId)).where(eq(S.players.id, playerId));
  if (!p || (publicOnly && (p.suspended || ageOnDate(p.dob) < ADULT_AGE))) return [];
  return db.select().from(S.experienceOffers).where(publicOnly ? and(eq(S.experienceOffers.playerId, playerId), eq(S.experienceOffers.active, true)) : eq(S.experienceOffers.playerId, playerId))
    .orderBy(asc(S.experienceOffers.priceMinor));
}

/** One offer with its player, for the booking page; null when it may not be booked. */
export async function bookableOffer(offerId: string) {
  if (!/^[0-9a-f-]{36}$/.test(offerId)) return null;
  const db = await getDb();
  const [r] = await db.select({ o: S.experienceOffers, player: S.players.name, playerUser: S.players.userId, dob: S.players.dateOfBirth, club: S.clubs.name, suspended: S.clubs.suspended })
    .from(S.experienceOffers).innerJoin(S.players, eq(S.players.id, S.experienceOffers.playerId)).innerJoin(S.clubs, eq(S.clubs.id, S.players.clubId))
    .where(eq(S.experienceOffers.id, offerId));
  if (!r || !r.o.active || r.suspended || !r.playerUser || ageOnDate(r.dob) < ADULT_AGE) return null;
  return r;
}

const bookingCols = { b: S.experienceBookings, kind: S.experienceOffers.kind, title: S.experienceOffers.title, place: S.experienceOffers.place, duration: S.experienceOffers.durationMinutes,
  player: S.players.name, playerId: S.players.id, fan: S.users.displayName, fanEmail: S.users.email };

export async function bookingsForPlayer(playerId: string) {
  const db = await getDb();
  return db.select(bookingCols).from(S.experienceBookings).innerJoin(S.experienceOffers, eq(S.experienceOffers.id, S.experienceBookings.offerId))
    .innerJoin(S.players, eq(S.players.id, S.experienceBookings.playerId)).innerJoin(S.users, eq(S.users.id, S.experienceBookings.fanUserId))
    .where(eq(S.experienceBookings.playerId, playerId)).orderBy(desc(S.experienceBookings.createdAt)).limit(100);
}

export async function bookingsForFan(userId: string) {
  const db = await getDb();
  return db.select(bookingCols).from(S.experienceBookings).innerJoin(S.experienceOffers, eq(S.experienceOffers.id, S.experienceBookings.offerId))
    .innerJoin(S.players, eq(S.players.id, S.experienceBookings.playerId)).innerJoin(S.users, eq(S.users.id, S.experienceBookings.fanUserId))
    .where(eq(S.experienceBookings.fanUserId, userId)).orderBy(desc(S.experienceBookings.createdAt)).limit(100);
}

/** Open requests waiting for the player, for the sidebar badge. */
export async function waitingBookings(playerId: string) {
  const db = await getDb();
  return (await db.select({ id: S.experienceBookings.id }).from(S.experienceBookings).where(and(eq(S.experienceBookings.playerId, playerId), inArray(S.experienceBookings.status, ["requested", "paid"])))).length;
}
