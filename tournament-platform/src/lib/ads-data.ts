import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";

export async function campaignsOf(brandId: string) {
  const db = await getDb();
  const cs = await db.select().from(S.adCampaigns).where(eq(S.adCampaigns.brandId, brandId)).orderBy(desc(S.adCampaigns.createdAt));
  if (!cs.length) return [];
  const ps = await db.select({ p: S.adPlacements, club: S.clubs.name, slug: S.clubs.slug }).from(S.adPlacements).innerJoin(S.clubs, eq(S.clubs.id, S.adPlacements.clubId))
    .where(inArray(S.adPlacements.campaignId, cs.map((c) => c.id))).orderBy(S.clubs.name);
  return cs.map((c) => ({ c, placements: ps.filter((x) => x.p.campaignId === c.id) }));
}

export async function placementsForClub(clubId: string) {
  return (await getDb()).select({ p: S.adPlacements, c: S.adCampaigns, brand: S.brands.name, verified: sql<boolean>`${S.brands.verifyStatus} = 'verified'` })
    .from(S.adPlacements).innerJoin(S.adCampaigns, eq(S.adCampaigns.id, S.adPlacements.campaignId)).innerJoin(S.brands, eq(S.brands.id, S.adCampaigns.brandId))
    .where(eq(S.adPlacements.clubId, clubId)).orderBy(sql`case ${S.adPlacements.status} when 'invited' then 0 when 'approved' then 1 when 'proof_rejected' then 2 else 3 end`, desc(S.adPlacements.createdAt));
}

/** A placement with the side the signed-in user is on: the club (owner/admin) or a member of the business. */
export async function placementFor(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const user = await getUser(); if (!user) return null;
  const db = await getDb();
  const [r] = await db.select({ p: S.adPlacements, c: S.adCampaigns, brandSlug: S.brands.slug, brandName: S.brands.name, clubName: S.clubs.name })
    .from(S.adPlacements).innerJoin(S.adCampaigns, eq(S.adCampaigns.id, S.adPlacements.campaignId)).innerJoin(S.brands, eq(S.brands.id, S.adCampaigns.brandId))
    .innerJoin(S.clubs, eq(S.clubs.id, S.adPlacements.clubId)).where(eq(S.adPlacements.id, id));
  if (!r) return null;
  const c = await clubForUser(user.id);
  if (c?.club.id === r.p.clubId) return { ...r, user, side: "club" as const };
  const [m] = await db.select({ role: S.brandMembers.role }).from(S.brandMembers).where(and(eq(S.brandMembers.brandId, r.c.brandId), eq(S.brandMembers.userId, user.id)));
  if (m) return { ...r, user, side: "brand" as const };
  return null;
}

export async function clubSubscribers(clubId: string) {
  const [r] = await (await getDb()).select({ n: sql<number>`count(*)::int` }).from(S.clubSubscriptions).where(eq(S.clubSubscriptions.clubId, clubId));
  return r?.n ?? 0;
}
