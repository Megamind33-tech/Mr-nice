import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb, schema as S } from "@/db";

/** Verifications of these campaigns, with the association's name. */
export async function verificationsFor(campaignIds: string[]) {
  if (!campaignIds.length) return [];
  const db = await getDb();
  return db.select({ id: S.campaignVerifications.id, campaignId: S.campaignVerifications.campaignId, status: S.campaignVerifications.status, note: S.campaignVerifications.note,
    decidedAt: S.campaignVerifications.decidedAt, orgId: S.organizations.id, org: S.organizations.name, orgSlug: S.organizations.slug })
    .from(S.campaignVerifications).innerJoin(S.organizations, eq(S.organizations.id, S.campaignVerifications.organizationId))
    .where(inArray(S.campaignVerifications.campaignId, campaignIds));
}

/** Associations the club is an approved member of (any season), which it may ask to verify a campaign. */
export async function clubAssociations(clubId: string) {
  const db = await getDb();
  return db.selectDistinct({ id: S.organizations.id, name: S.organizations.name }).from(S.clubAffiliations)
    .innerJoin(S.organizations, eq(S.organizations.id, S.clubAffiliations.organizationId))
    .where(and(eq(S.clubAffiliations.clubId, clubId), eq(S.clubAffiliations.status, "approved"), eq(S.organizations.suspended, false)));
}

/** An association's campaigns to verify, and the ones it has verified (which it can withdraw). */
export async function verifyQueue(orgId: string) {
  const db = await getDb();
  return db.select({ id: S.campaignVerifications.id, status: S.campaignVerifications.status, createdAt: S.campaignVerifications.createdAt,
    title: S.campaigns.title, description: S.campaigns.description, goalCents: S.campaigns.goalCents, category: S.campaigns.category, club: S.clubs.name, clubSlug: S.clubs.slug, currency: S.clubs.currency })
    .from(S.campaignVerifications).innerJoin(S.campaigns, eq(S.campaigns.id, S.campaignVerifications.campaignId)).innerJoin(S.clubs, eq(S.clubs.id, S.campaigns.clubId))
    .where(and(eq(S.campaignVerifications.organizationId, orgId), inArray(S.campaignVerifications.status, ["requested", "verified"])))
    .orderBy(asc(S.campaignVerifications.createdAt));
}
