import "server-only";
import { desc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";


/** Platform-wide figures for the GSN admin overview. Every number is a count of real rows. */
export async function platformFigures() {
  const db = await getDb();
  const n = async (q: Promise<{ n: number }[]>) => (await q)[0]?.n ?? 0;
  const c = sql<number>`count(*)::int`;
  const [users, users7, clubs, suspended, players, orgs, brands, agencies, fixturesLive, streamsLive, officialGames] = await Promise.all([
    n(db.select({ n: c }).from(S.users)),
    n(db.select({ n: c }).from(S.users).where(gte(S.users.createdAt, sql`now() - interval '7 days'`))),
    n(db.select({ n: c }).from(S.clubs)),
    n(db.select({ n: c }).from(S.clubs).where(eq(S.clubs.suspended, true))),
    n(db.select({ n: c }).from(S.players)),
    n(db.select({ n: c }).from(S.organizations)),
    n(db.select({ n: c }).from(S.brands)),
    n(db.select({ n: c }).from(S.agencies)),
    n(db.select({ n: c }).from(S.fixtures).where(eq(S.fixtures.status, "live"))),
    n(db.select({ n: c }).from(S.liveMatches).where(eq(S.liveMatches.status, "live"))),
    n(db.select({ n: c }).from(S.fixtures).where(eq(S.fixtures.status, "played"))),
  ]);
  return { users, users7, clubs, suspended, players, orgs, brands, agencies, live: fixturesLive + streamsLive, officialGames };
}

/** What is waiting on a platform admin. */
export async function adminQueue() {
  const db = await getDb();
  const c = sql<number>`count(*)::int`;
  const [[reports], [agencies], [printers]] = await Promise.all([
    db.select({ n: c }).from(S.reports).where(eq(S.reports.status, "open")),
    db.select({ n: c }).from(S.agencies).where(isNull(S.agencies.verifiedAt)),
    db.select({ n: c }).from(S.kitPrinters).where(eq(S.kitPrinters.active, false)),
  ]);
  const latest = await db.select({ id: S.reports.id, targetType: S.reports.targetType, reason: S.reports.reason, createdAt: S.reports.createdAt })
    .from(S.reports).where(eq(S.reports.status, "open")).orderBy(desc(S.reports.createdAt)).limit(5);
  return { reports: reports.n, agencies: agencies.n, printers: printers.n, latest };
}

/** New accounts per week for the last 12 weeks, oldest first, with empty weeks as zero. */
export async function signupWeeks() {
  const db = await getDb();
  const rows = await db.select({ week: sql<string>`to_char(date_trunc('week', ${S.users.createdAt}), 'YYYY-MM-DD')`, n: sql<number>`count(*)::int` })
    .from(S.users).where(gte(S.users.createdAt, sql`date_trunc('week', now()) - interval '11 weeks'`)).groupBy(sql`1`);
  const by = new Map(rows.map((r) => [r.week, r.n]));
  const monday = new Date(); monday.setUTCHours(0, 0, 0, 0); monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(monday); d.setUTCDate(d.getUTCDate() - (11 - i) * 7);
    const key = d.toISOString().slice(0, 10);
    return { week: key, n: by.get(key) ?? 0 };
  });
}

/** Money that actually moved, per currency (never summed across currencies): paid club orders and successful plan payments. */
export async function moneyByCurrency() {
  const db = await getDb();
  const [orders, plans] = await Promise.all([
    db.select({ currency: S.orders.currency, cents: sql<number>`sum(${S.orders.amountCents})::bigint`, n: sql<number>`count(*)::int` })
      .from(S.orders).where(inArray(S.orders.status, ["paid", "fulfilled"])).groupBy(S.orders.currency),
    db.select({ currency: S.billingPayments.currency, cents: sql<number>`sum(${S.billingPayments.amountMinor})::bigint`, n: sql<number>`count(*)::int` })
      .from(S.billingPayments).where(eq(S.billingPayments.status, "succeeded")).groupBy(S.billingPayments.currency),
  ]);
  const fix = (r: { currency: string; cents: number; n: number }[]) => r.map((x) => ({ ...x, cents: Number(x.cents) }));
  return { orders: fix(orders), plans: fix(plans) };
}

/** The newest clubs and organisations to join. */
export async function newestAccounts() {
  const db = await getDb();
  const [clubs, orgs] = await Promise.all([
    db.select({ id: S.clubs.id, name: S.clubs.name, slug: S.clubs.slug, accent: S.clubs.accent, logoKey: S.clubs.logoKey, suspended: S.clubs.suspended, createdAt: S.clubs.createdAt })
      .from(S.clubs).orderBy(desc(S.clubs.createdAt)).limit(6),
    db.select({ id: S.organizations.id, name: S.organizations.name, slug: S.organizations.slug, kind: S.organizations.kind, createdAt: S.organizations.createdAt })
      .from(S.organizations).orderBy(desc(S.organizations.createdAt)).limit(4),
  ]);
  return { clubs, orgs };
}
