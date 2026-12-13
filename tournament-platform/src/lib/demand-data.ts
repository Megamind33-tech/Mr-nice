import "server-only";
import { and, asc, eq, gte, inArray, isNull, or, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { aggregate, countryKey } from "@/lib/demand";
import { categoriesFor } from "@/lib/supply";

const live = () => and(eq(S.clubNeeds.status, "open"), eq(S.clubNeeds.onBoard, true), or(isNull(S.clubNeeds.neededBy), gte(S.clubNeeds.neededBy, new Date().toISOString().slice(0, 10))));

export async function demandBoard() {
  const rows = await (await getDb()).select({ kind: S.clubNeeds.kind, country: S.clubNeeds.country, currency: S.clubNeeds.currency, budgetMinor: S.clubNeeds.budgetMinor, neededBy: S.clubNeeds.neededBy, clubId: S.clubNeeds.clubId })
    .from(S.clubNeeds).innerJoin(S.clubs, eq(S.clubs.id, S.clubNeeds.clubId)).where(and(live(), eq(S.clubs.suspended, false)));
  return aggregate(rows);
}

const sameCountry = (country: string) => country === "Anywhere"
  ? or(isNull(S.clubNeeds.country), sql`trim(${S.clubNeeds.country}) = ''`)
  : sql`lower(trim(${S.clubNeeds.country})) = ${country.toLowerCase()}`;

/** The needs behind one board line, without club names: a town and the need is all a supplier sees. */
export async function demandNeeds(kind: string, country: string) {
  return (await getDb()).select({ id: S.clubNeeds.id, title: S.clubNeeds.title, detail: S.clubNeeds.detail, budgetMinor: S.clubNeeds.budgetMinor, currency: S.clubNeeds.currency, neededBy: S.clubNeeds.neededBy, city: S.clubNeeds.city, clubId: S.clubNeeds.clubId })
    .from(S.clubNeeds).innerJoin(S.clubs, eq(S.clubs.id, S.clubNeeds.clubId))
    .where(and(live(), eq(S.clubs.suspended, false), eq(S.clubNeeds.kind, kind), sameCountry(country))).orderBy(asc(S.clubNeeds.neededBy));
}

/** The supplier's active listings that can answer this kind of need. */
export async function matchingListings(userId: string, kind: string) {
  const { service, gear } = categoriesFor(kind);
  const rows = await (await getDb()).select().from(S.marketListings).where(and(eq(S.marketListings.sellerId, userId), eq(S.marketListings.status, "active"), eq(S.marketListings.hidden, false)));
  return rows.filter((l) => (l.kind === "service" ? service : gear).includes(l.category as never));
}

/** Needs this supplier has already been asked about or priced, so the board can say so. */
export async function alreadyPriced(userId: string, needIds: string[]) {
  if (!needIds.length) return new Set<string>();
  const r = await (await getDb()).select({ n: S.quoteRequests.needId }).from(S.quoteRequests).where(and(eq(S.quoteRequests.supplierId, userId), inArray(S.quoteRequests.needId, needIds)));
  return new Set(r.map((x) => x.n));
}

export { countryKey };

export async function industries(all = false) {
  const db = await getDb();
  const q = db.select().from(S.industryTemplates);
  return (all ? q : q.where(eq(S.industryTemplates.active, true))).orderBy(asc(S.industryTemplates.sort));
}

/** Real demand for an industry: open board needs of its kinds, and the clubs behind them. */
export async function industryDemand(needKinds: string[]) {
  if (!needKinds.length) return { needs: 0, clubs: 0 };
  const [r] = await (await getDb()).select({ needs: sql<number>`count(*)::int`, clubs: sql<number>`count(distinct ${S.clubNeeds.clubId})::int` })
    .from(S.clubNeeds).where(and(live(), inArray(S.clubNeeds.kind, needKinds)));
  return r ?? { needs: 0, clubs: 0 };
}
