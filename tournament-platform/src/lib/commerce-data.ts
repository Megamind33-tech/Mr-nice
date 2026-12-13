import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import { clubForUser } from "@/lib/club-studio";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { notifyUser } from "@/lib/notify";

/** Notify every member of a business account. */
export async function notifyBrand(brandId: string, n: Parameters<typeof notifyUser>[1]) {
  const members = await (await getDb()).select({ u: S.brandMembers.userId }).from(S.brandMembers).where(eq(S.brandMembers.brandId, brandId));
  await Promise.all(members.map((m) => notifyUser(m.u, n)));
}

export async function tiersFor(category: string | null) {
  if (!category) return [];
  return (await getDb()).select().from(S.partnershipTiers).where(and(eq(S.partnershipTiers.category, category), eq(S.partnershipTiers.active, true))).orderBy(S.partnershipTiers.name);
}

export async function applicationsOf(brandId: string) {
  return (await getDb()).select({ a: S.partnershipApplications, tier: S.partnershipTiers.name, termMonths: S.partnershipTiers.termMonths, agreementStatus: S.agreements.status })
    .from(S.partnershipApplications).innerJoin(S.partnershipTiers, eq(S.partnershipTiers.id, S.partnershipApplications.tierId))
    .leftJoin(S.agreements, eq(S.agreements.id, S.partnershipApplications.agreementId))
    .where(eq(S.partnershipApplications.brandId, brandId)).orderBy(desc(S.partnershipApplications.createdAt));
}

/** Active GSN partner statuses of a business (agreement accepted and not past its end date). */
export async function partnerStatuses(brandIds: string[]) {
  if (!brandIds.length) return new Map<string, string[]>();
  const today = new Date().toISOString().slice(0, 10);
  const rows = await (await getDb()).select({ brand: S.partnershipApplications.brandId, tier: S.partnershipTiers.name, ends: S.agreements.endsOn })
    .from(S.partnershipApplications).innerJoin(S.partnershipTiers, eq(S.partnershipTiers.id, S.partnershipApplications.tierId))
    .innerJoin(S.agreements, eq(S.agreements.id, S.partnershipApplications.agreementId))
    .where(and(inArray(S.partnershipApplications.brandId, brandIds), eq(S.partnershipApplications.status, "active")));
  const m = new Map<string, string[]>();
  for (const r of rows) if (!r.ends || r.ends >= today) m.set(r.brand, [...(m.get(r.brand) ?? []), r.tier]);
  return m;
}

/** Which side of an agreement the signed-in user may act for, if any. Admins act for GSN. */
export async function agreementRole(agreementId: string) {
  const user = await getUser(); if (!user) return null;
  const db = await getDb();
  const [a] = await db.select().from(S.agreements).where(eq(S.agreements.id, agreementId));
  if (!a) return null;
  const admin = isAdminEmail(user.email);
  const sides: { type: string; id: string | null }[] = [];
  for (const [type, id] of [[a.partyAType, a.partyAId], [a.partyBType, a.partyBId]] as const) {
    if (type === "gsn" && admin) sides.push({ type, id });
    if (type === "brand" && id) {
      const [m] = await db.select({ role: S.brandMembers.role }).from(S.brandMembers).where(and(eq(S.brandMembers.brandId, id), eq(S.brandMembers.userId, user.id)));
      if (m?.role === "admin") sides.push({ type, id });
      else if (m) sides.push({ type: "viewer", id });
    }
    if (type === "club" && id) { const c = await clubForUser(user.id); if (c?.club.id === id) sides.push({ type, id }); }
    if (type === "seller" && id === user.id) sides.push({ type, id });
  }
  if (!sides.length && !admin) return null;
  return { user, agreement: a, admin, sides: sides.filter((s) => s.type !== "viewer"), canView: true };
}

export async function partyName(type: string, id: string | null) {
  if (type === "gsn") return "Global Sports Network (GSN)";
  if (type === "brand" && id) return (await (await getDb()).select({ n: S.brands.name }).from(S.brands).where(eq(S.brands.id, id)))[0]?.n ?? "Business";
  if (type === "club" && id) return (await (await getDb()).select({ n: S.clubs.name }).from(S.clubs).where(eq(S.clubs.id, id)))[0]?.n ?? "Club";
  if (type === "seller" && id) return (await (await getDb()).select({ n: S.users.email }).from(S.users).where(eq(S.users.id, id)))[0]?.n ?? "Supplier";
  return type;
}
