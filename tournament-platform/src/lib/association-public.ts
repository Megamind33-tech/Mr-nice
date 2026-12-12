import "server-only";
import { and, asc, desc, eq, gt, inArray, notInArray, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";

/** What anyone may see of an association: who it is, its competitions and its member clubs. Nothing about its staff. */
export async function publicAssociation(slug: string) {
  const db = await getDb();
  const [org] = await db.select({ id: S.organizations.id, name: S.organizations.name, shortName: S.organizations.shortName, kind: S.organizations.kind,
    country: S.organizations.country, website: S.organizations.website, slug: S.organizations.slug })
    .from(S.organizations).where(and(eq(S.organizations.slug, slug), eq(S.organizations.suspended, false)));
  if (!org) return null;
  const [events, editions, clubs, verified] = await Promise.all([
    db.select().from(S.orgTicketEvents).where(and(eq(S.orgTicketEvents.organizationId, org.id), eq(S.orgTicketEvents.onSale, true), gt(S.orgTicketEvents.startsAt, sql`now() - interval '3 hours'`))).orderBy(asc(S.orgTicketEvents.startsAt)).limit(8),
    db.select({ id: S.competitionSeasons.id, status: S.competitionSeasons.status, competition: S.competitions.name, season: S.seasons.name })
      .from(S.competitionSeasons).innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId)).innerJoin(S.seasons, eq(S.seasons.id, S.competitionSeasons.seasonId))
      .where(and(eq(S.competitions.organizationId, org.id), notInArray(S.competitionSeasons.status, ["draft", "cancelled"]))).orderBy(desc(S.seasons.startsOn), asc(S.competitions.name)).limit(30),
    db.selectDistinct({ name: S.clubs.name, slug: S.clubs.slug }).from(S.clubAffiliations).innerJoin(S.clubs, eq(S.clubs.id, S.clubAffiliations.clubId))
      .where(and(eq(S.clubAffiliations.organizationId, org.id), eq(S.clubAffiliations.status, "approved"))).orderBy(S.clubs.name).limit(200),
    db.select({ title: S.campaigns.title, club: S.clubs.name, clubSlug: S.clubs.slug }).from(S.campaignVerifications)
      .innerJoin(S.campaigns, eq(S.campaigns.id, S.campaignVerifications.campaignId)).innerJoin(S.clubs, eq(S.clubs.id, S.campaigns.clubId))
      .where(and(eq(S.campaignVerifications.organizationId, org.id), eq(S.campaignVerifications.status, "verified"), inArray(S.campaigns.active, [true]))).limit(30),
  ]);
  return { org, events, editions, clubs, verified };
}
