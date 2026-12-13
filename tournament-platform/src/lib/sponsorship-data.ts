import "server-only";
import { and, asc, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { offerTarget, recipientScope, TARGET_COL } from "@/lib/brand-data";
import { brandFit, type FeeKind, type TargetKind } from "@/lib/sponsor";

/** Who the signed-in user may act for on the sponsorship side: their clubs and the players they answer for (adults only). */
export async function sponsorableFor(userId: string) {
  const scope = await recipientScope(userId);
  const out: { kind: TargetKind; id: string; name: string; sub: string | null; currency: string }[] = [];
  const all: [TargetKind, string[]][] = [["club", scope.clubIds], ["player", scope.playerIds], ["tournament", scope.tournamentIds], ["competition", scope.competitionSeasonIds]];
  for (const [kind, ids] of all) for (const id of ids) { const t = await offerTarget(kind, id); if (t) out.push({ kind, id, name: t.name, sub: t.sub, currency: t.currency }); }
  return out;
}

export async function packagesOf(owner: { kind: TargetKind; id: string }, activeOnly = false) {
  const db = await getDb();
  const col = S.sponsorshipPackages[TARGET_COL[owner.kind]];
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
    id: S.brands.id, name: S.brands.name, industry: S.brands.industry, country: S.brands.country, about: S.brands.about, logoKey: S.brands.logoKey, verified: sql<boolean>`${S.brands.verifyStatus} = 'verified'`,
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
export async function fitProfile(owner: { kind: TargetKind; id: string }) {
  const db = await getDb();
  const pk = await packagesOf(owner, true);
  const [c] = owner.kind === "club"
    ? await db.select({ country: S.clubs.country }).from(S.clubs).where(eq(S.clubs.id, owner.id))
    : owner.kind === "player" ? await db.select({ country: S.clubs.country }).from(S.players).innerJoin(S.clubs, eq(S.clubs.id, S.players.clubId)).where(eq(S.players.id, owner.id))
    : owner.kind === "tournament" ? await db.select({ country: S.clubs.country }).from(S.tournaments).innerJoin(S.clubs, eq(S.clubs.id, S.tournaments.organiserId)).where(eq(S.tournaments.id, owner.id))
    : await db.select({ country: S.organizations.country }).from(S.competitionSeasons).innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
      .innerJoin(S.organizations, eq(S.organizations.id, S.competitions.organizationId)).where(eq(S.competitionSeasons.id, owner.id));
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


/**
 * People who answer for a club (owner, admin and finance staff), a player (the player, or their club if unclaimed),
 * a tournament (its organising club) or a competition edition (the association's admins, secretaries and competitions officers).
 */
export async function recipientsOf(target: { clubId: string | null; playerId: string | null; tournamentId?: string | null; competitionSeasonId?: string | null }) {
  const db = await getDb();
  if (target.competitionSeasonId) {
    const rows = await db.selectDistinct({ id: S.organizationMembers.userId }).from(S.competitionSeasons).innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
      .innerJoin(S.organizationMembers, eq(S.organizationMembers.organizationId, S.competitions.organizationId))
      .where(and(eq(S.competitionSeasons.id, target.competitionSeasonId), inArray(S.organizationMembers.role, ["admin", "secretary", "competitions"])));
    return rows.map((r) => r.id);
  }
  let clubId = target.clubId;
  if (target.tournamentId) {
    const [t] = await db.select({ clubId: S.tournaments.organiserId }).from(S.tournaments).where(eq(S.tournaments.id, target.tournamentId));
    clubId = t?.clubId ?? null;
  }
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
/** The profile chosen with ?as=<kind>-<id> (club, player, tournament or competition), else the first one. */
export function pickOwner(list: Sponsorable[], as: unknown) {
  const s = typeof as === "string" ? as : "";
  return list.find((o) => `${o.kind}-${o.id}` === s) ?? list[0] ?? null;
}

/**
 * Who sponsors a tournament or competition edition right now: brands whose offer to it is accepted and still running.
 * Read from the deals themselves, so a cancelled or finished deal disappears without anyone editing a logo list.
 */
export async function eventSponsors(kind: "tournament" | "competition", id: string) {
  const db = await getDb();
  const col = S.sponsorshipOffers[TARGET_COL[kind]];
  const today = new Date().toISOString().slice(0, 10);
  const rows = await db.select({ brandId: S.brands.id, name: S.brands.name, website: S.brands.website, logoKey: S.brands.logoKey, placements: S.sponsorshipOffers.placements })
    .from(S.sponsorshipOffers).innerJoin(S.brands, eq(S.brands.id, S.sponsorshipOffers.brandId))
    .where(and(eq(col, id), eq(S.sponsorshipOffers.status, "accepted"), eq(S.brands.suspended, false), lte(S.sponsorshipOffers.startsOn, today), gte(S.sponsorshipOffers.endsOn, today)))
    .orderBy(asc(S.sponsorshipOffers.decidedAt));
  const seen = new Set<string>();
  return rows.filter((r) => !seen.has(r.brandId) && seen.add(r.brandId));
}
