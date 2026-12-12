import "server-only";
import { and, asc, desc, eq, inArray, isNull, lte } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { offerTarget, recipientScope } from "@/lib/brand-data";
import { brandFit, type FeeKind } from "@/lib/sponsor";

/** Who the signed-in user may act for on the sponsorship side: their clubs and the players they answer for (adults only). */
export async function sponsorableFor(userId: string) {
  const { clubIds, playerIds } = await recipientScope(userId);
  const out: { kind: "club" | "player"; id: string; name: string; sub: string | null; currency: string }[] = [];
  for (const id of clubIds) { const t = await offerTarget("club", id); if (t) out.push({ kind: "club", id, name: t.name, sub: t.sub, currency: t.currency }); }
  for (const id of playerIds) { const t = await offerTarget("player", id); if (t) out.push({ kind: "player", id, name: t.name, sub: t.sub, currency: t.currency }); }
  return out;
}

export async function packagesOf(owner: { kind: "club" | "player"; id: string }, activeOnly = false) {
  const db = await getDb();
  const col = owner.kind === "club" ? S.sponsorshipPackages.clubId : S.sponsorshipPackages.playerId;
  return db.select().from(S.sponsorshipPackages).where(and(eq(col, owner.id), ...(activeOnly ? [eq(S.sponsorshipPackages.active, true)] : [])))
    .orderBy(desc(S.sponsorshipPackages.active), asc(S.sponsorshipPackages.createdAt));
}

/** Active packages for a set of clubs, keyed by club id (for the brand's discovery cards). */
export async function packagesForClubs(clubIds: string[]) {
  if (!clubIds.length) return new Map<string, (typeof S.sponsorshipPackages.$inferSelect)[]>();
  const db = await getDb();
  const rows = await db.select().from(S.sponsorshipPackages).where(and(inArray(S.sponsorshipPackages.clubId, clubIds), eq(S.sponsorshipPackages.active, true)));
  const map = new Map<string, typeof rows>();
  for (const r of rows) map.set(r.clubId!, [...(map.get(r.clubId!) ?? []), r]);
  return map;
}

/** Brands a club or player can apply to, best fit first, each with the plain reasons it may suit them. */
export async function brandDirectory(me: { country: string | null; placements: string[]; prices: { minor: number; currency: string }[] }) {
  const db = await getDb();
  const rows = await db.select({
    id: S.brands.id, name: S.brands.name, industry: S.brands.industry, country: S.brands.country, about: S.brands.about, logoKey: S.brands.logoKey,
    targetCountries: S.brands.targetCountries, wantedPlacements: S.brands.wantedPlacements, objectives: S.brands.objectives,
    budgetMinMinor: S.brands.budgetMinMinor, budgetMaxMinor: S.brands.budgetMaxMinor, budgetCurrency: S.brands.budgetCurrency,
  }).from(S.brands).where(and(eq(S.brands.suspended, false), eq(S.brands.openToApplications, true))).orderBy(asc(S.brands.name));
  return rows.map((b) => ({ ...b, reasons: brandFit(b, me) })).sort((a, b) => b.reasons.length - a.reasons.length);
}

export async function brandProfile(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const [b] = await db.select().from(S.brands).where(eq(S.brands.id, id));
  return b && !b.suspended ? b : null;
}

/** What a club or player offers, for matching: their country, placements and priced packages. */
export async function fitProfile(owner: { kind: "club" | "player"; id: string }) {
  const db = await getDb();
  const pk = await packagesOf(owner, true);
  const [c] = owner.kind === "club"
    ? await db.select({ country: S.clubs.country }).from(S.clubs).where(eq(S.clubs.id, owner.id))
    : await db.select({ country: S.clubs.country }).from(S.players).innerJoin(S.clubs, eq(S.clubs.id, S.players.clubId)).where(eq(S.players.id, owner.id));
  return { country: c?.country ?? null, placements: [...new Set(pk.flatMap((p) => p.placements))], prices: pk.filter((p) => p.priceMinor).map((p) => ({ minor: p.priceMinor!, currency: p.currency })) };
}

export async function deliverablesOf(offerId: string) {
  const db = await getDb();
  return db.select().from(S.offerDeliverables).where(eq(S.offerDeliverables.offerId, offerId)).orderBy(asc(S.offerDeliverables.dueOn), asc(S.offerDeliverables.createdAt));
}

/** The commission in force for a kind of transaction, in basis points; null when none is set. */
export async function feeRate(kind: FeeKind, at = new Date()) {
  const db = await getDb();
  const [r] = await db.select({ bp: S.feeRules.basisPoints }).from(S.feeRules).where(and(eq(S.feeRules.kind, kind), lte(S.feeRules.activeFrom, at))).orderBy(desc(S.feeRules.activeFrom)).limit(1);
  return r?.bp ?? null;
}

/** Applications a brand has received (deals a club or player started) that wait for its answer. */
export async function waitingApplications(brandId: string) {
  const db = await getDb();
  const rows = await db.select({ id: S.sponsorshipOffers.id }).from(S.sponsorshipOffers)
    .where(and(eq(S.sponsorshipOffers.brandId, brandId), eq(S.sponsorshipOffers.origin, "recipient"), eq(S.sponsorshipOffers.status, "sent")));
  return rows.length;
}


/** People who answer for a club (owner, admin and finance staff) or a player (the player, or their club if unclaimed). */
export async function recipientsOf(target: { clubId: string | null; playerId: string | null }) {
  const db = await getDb();
  let clubId = target.clubId;
  if (target.playerId) {
    const [p] = await db.select({ userId: S.players.userId, clubId: S.players.clubId }).from(S.players).where(eq(S.players.id, target.playerId));
    if (p?.userId) return [p.userId];
    clubId = p?.clubId ?? null;
  }
  if (!clubId) return [];
  const [owner] = await db.select({ id: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.id, clubId));
  const staff = await db.select({ id: S.clubStaff.userId }).from(S.clubStaff).where(and(eq(S.clubStaff.clubId, clubId), inArray(S.clubStaff.role, ["admin", "finance"]), isNull(S.clubStaff.teamId)));
  return [...new Set([owner?.id, ...staff.map((s) => s.id)].filter(Boolean) as string[])];
}

export async function brandMemberIds(brandId: string) {
  const db = await getDb();
  return (await db.select({ id: S.brandMembers.userId }).from(S.brandMembers).where(eq(S.brandMembers.brandId, brandId))).map((m) => m.id);
}

export type Sponsorable = Awaited<ReturnType<typeof sponsorableFor>>[number];
/** The profile chosen with ?as=club-<id> or ?as=player-<id>, else the first one. */
export function pickOwner(list: Sponsorable[], as: unknown) {
  const s = typeof as === "string" ? as : "";
  return list.find((o) => `${o.kind}-${o.id}` === s) ?? list[0] ?? null;
}
