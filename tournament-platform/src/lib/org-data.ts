import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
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
