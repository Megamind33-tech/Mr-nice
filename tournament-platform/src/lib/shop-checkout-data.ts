import "server-only";
import { desc, eq, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";

export async function promoCodesOf(clubId: string) {
  return (await getDb()).select().from(S.promoCodes).where(eq(S.promoCodes.clubId, clubId)).orderBy(desc(S.promoCodes.createdAt));
}

/** Each player's link with clicks, paid orders through it and what they earned, per currency. */
export async function referralLinksOf(clubId: string) {
  return (await getDb()).select({
    l: S.referralLinks, player: S.players.name,
    orders: sql<number>`(select count(*)::int from orders o where o.referral_link_id = ${S.referralLinks.id} and o.payment_id is not null)`,
  }).from(S.referralLinks).innerJoin(S.players, eq(S.players.id, S.referralLinks.playerId)).where(eq(S.referralLinks.clubId, clubId)).orderBy(S.players.name);
}

export async function commissionsOfClub(clubId: string) {
  return (await getDb()).select({ c: S.commissions, player: S.players.name, item: S.orders.itemName }).from(S.commissions)
    .innerJoin(S.players, eq(S.players.id, S.commissions.playerId)).innerJoin(S.orders, eq(S.orders.id, S.commissions.orderId))
    .where(eq(S.commissions.clubId, clubId)).orderBy(desc(S.commissions.createdAt));
}

export async function commissionsOfPlayer(playerId: string) {
  const db = await getDb();
  const links = await db.select({ l: S.referralLinks, club: S.clubs.name }).from(S.referralLinks).innerJoin(S.clubs, eq(S.clubs.id, S.referralLinks.clubId)).where(eq(S.referralLinks.playerId, playerId));
  const rows = await db.select({ c: S.commissions, item: S.orders.itemName }).from(S.commissions).innerJoin(S.orders, eq(S.orders.id, S.commissions.orderId))
    .where(eq(S.commissions.playerId, playerId)).orderBy(desc(S.commissions.createdAt));
  return { links, rows };
}
