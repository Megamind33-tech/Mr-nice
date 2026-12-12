import "server-only";
import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { notifyUser } from "@/lib/notify";
import { audit } from "@/lib/billing/server";
import { formatMoney } from "@/lib/billing/rules";
import { FUND_CURRENCY, grantCost, grantLines, grantProblem } from "@/lib/access-fund";

type Db = Awaited<ReturnType<typeof getDb>>;
type Q = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];

/** The fund's balance in a currency, from the ledger (gifts in, grants and gift refunds out). */
export async function fundBalanceOf(q: Q, currency = FUND_CURRENCY) {
  const [r] = await q.select({ n: sql<number>`coalesce(-sum(${S.billingLedger.amountMinor}),0)::int` }).from(S.billingLedger)
    .where(and(eq(S.billingLedger.account, "access_fund"), eq(S.billingLedger.currency, currency)));
  return r.n;
}

/** Public totals only: no donor or player is named. */
export async function fundSummary() {
  const db = await getDb();
  const [balance, [gifts], [grants]] = await Promise.all([
    fundBalanceOf(db),
    db.select({ n: sql<number>`count(*)::int`, total: sql<number>`coalesce(sum(${S.billingPayments.beneficiaryMinor}),0)::int` }).from(S.billingPayments)
      .where(and(eq(S.billingPayments.purpose, "access_fund"), inArray(S.billingPayments.status, ["succeeded", "partially_refunded"]), eq(S.billingPayments.currency, FUND_CURRENCY))),
    db.select({ players: sql<number>`count(distinct ${S.accessFundRequests.userId})::int`, months: sql<number>`coalesce(sum(${S.accessFundRequests.months}),0)::int` }).from(S.accessFundRequests)
      .where(eq(S.accessFundRequests.status, "approved")),
  ]);
  return { balance, currency: FUND_CURRENCY, gifts: gifts.n, given: gifts.total, players: grants.players, months: grants.months };
}

/** Player plans that can be granted, with their monthly kwacha price for Zambia. */
export async function grantablePlans() {
  const db = await getDb();
  const rows = await db.select({ id: S.billingPlans.id, code: S.billingPlans.code, name: S.billingPlans.name, description: S.billingPlans.description, monthMinor: S.billingPrices.amountMinor })
    .from(S.billingPlans).innerJoin(S.billingPrices, eq(S.billingPrices.planId, S.billingPlans.id))
    .where(and(eq(S.billingPlans.audience, "player"), eq(S.billingPlans.active, true), eq(S.billingPrices.active, true), eq(S.billingPrices.interval, "month"),
      eq(S.billingPrices.currency, FUND_CURRENCY), sql`(${S.billingPrices.country} = 'ZM' or ${S.billingPrices.country} is null)`))
    .orderBy(S.billingPlans.sortOrder);
  const seen = new Set<string>();
  return rows.filter((r) => !seen.has(r.id) && seen.add(r.id));
}

export async function requestsOf(userId: string) {
  const db = await getDb();
  return db.select({ r: S.accessFundRequests, plan: S.billingPlans.name, end: S.billingSubscriptions.currentPeriodEnd }).from(S.accessFundRequests)
    .innerJoin(S.billingPlans, eq(S.billingPlans.id, S.accessFundRequests.planId))
    .leftJoin(S.billingSubscriptions, eq(S.billingSubscriptions.id, S.accessFundRequests.subscriptionId))
    .where(eq(S.accessFundRequests.userId, userId)).orderBy(desc(S.accessFundRequests.createdAt));
}

/** For administrators: open requests first, then recent decisions. */
export async function allRequests(limit = 60) {
  const db = await getDb();
  return db.select({ r: S.accessFundRequests, plan: S.billingPlans.name, player: S.players.name, club: S.clubs.name, dob: S.players.dateOfBirth })
    .from(S.accessFundRequests).innerJoin(S.billingPlans, eq(S.billingPlans.id, S.accessFundRequests.planId))
    .innerJoin(S.players, eq(S.players.id, S.accessFundRequests.playerId)).innerJoin(S.clubs, eq(S.clubs.id, S.players.clubId))
    .orderBy(sql`case when ${S.accessFundRequests.status} = 'requested' then 0 else 1 end`, desc(S.accessFundRequests.createdAt)).limit(limit);
}

/**
 * Approve a request: price it, check the fund holds enough, then in one transaction draw the cost from the fund,
 * give the plan and mark the request approved. Serialised with an advisory lock so two approvals cannot overspend.
 */
export async function approveRequest(adminId: string, requestId: string, note: string | null) {
  const db = await getDb();
  const out = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('access_fund'))`);
    const [r] = await tx.select().from(S.accessFundRequests).where(eq(S.accessFundRequests.id, requestId)).for("update");
    if (!r || r.status !== "requested") return { error: "This request is already decided." };
    const [price] = await tx.select({ amount: S.billingPrices.amountMinor }).from(S.billingPrices)
      .where(and(eq(S.billingPrices.planId, r.planId), eq(S.billingPrices.active, true), eq(S.billingPrices.interval, "month"), eq(S.billingPrices.currency, FUND_CURRENCY),
        sql`(${S.billingPrices.country} = 'ZM' or ${S.billingPrices.country} is null)`)).orderBy(sql`${S.billingPrices.country} nulls last`).limit(1);
    if (!price) return { error: "This plan has no monthly kwacha price, so it cannot be granted from the fund." };
    const cost = grantCost(price.amount, r.months);
    const problem = grantProblem(cost, await fundBalanceOf(tx));
    if (problem) return { error: problem };
    const live = await tx.select({ id: S.billingSubscriptions.id }).from(S.billingSubscriptions).innerJoin(S.billingPlans, eq(S.billingPlans.id, S.billingSubscriptions.planId))
      .where(and(eq(S.billingSubscriptions.subjectType, "user"), eq(S.billingSubscriptions.subjectId, r.userId), eq(S.billingPlans.audience, "player"),
        inArray(S.billingSubscriptions.status, ["active", "canceled"]), sql`${S.billingSubscriptions.currentPeriodEnd} > now()`));
    if (live.length) return { error: "This player already has a player plan running. Decide again when it ends." };
    const start = new Date(), end = new Date(start);
    end.setUTCMonth(end.getUTCMonth() + r.months);
    const [sub] = await tx.insert(S.billingSubscriptions).values({ subjectType: "user", subjectId: r.userId, userId: r.userId, planId: r.planId, status: "active",
      complimentary: true, currentPeriodStart: start, currentPeriodEnd: end }).returning();
    const entryId = randomUUID();
    await tx.insert(S.billingLedger).values(grantLines(cost).map((l) => ({ ...l, entryId, paymentId: null, currency: FUND_CURRENCY, memo: `Access Fund grant ${r.id}` })));
    await tx.update(S.accessFundRequests).set({ status: "approved", amountMinor: cost, currency: FUND_CURRENCY, subscriptionId: sub.id, decidedBy: adminId, decidedAt: start, decisionNote: note })
      .where(eq(S.accessFundRequests.id, r.id));
    await audit(adminId, "access_fund.grant", `access_fund_request:${r.id}`, { amount: cost, months: r.months }, tx);
    return { r, cost, end };
  });
  if ("error" in out) return out.error as string;
  await notifyUser(out.r.userId, { kind: "billing", title: "Your Player Access Fund request was approved",
    body: `Your plan is on until ${out.end.toISOString().slice(0, 10)}. It is paid for by the fund; you owe nothing.`, href: "/player/access-fund" });
  return null;
}

export async function declineRequest(adminId: string, requestId: string, note: string | null) {
  const db = await getDb();
  const [r] = await db.update(S.accessFundRequests).set({ status: "declined", decidedBy: adminId, decidedAt: new Date(), decisionNote: note })
    .where(and(eq(S.accessFundRequests.id, requestId), eq(S.accessFundRequests.status, "requested"))).returning();
  if (!r) return "This request is already decided.";
  await audit(adminId, "access_fund.decline", `access_fund_request:${r.id}`);
  await notifyUser(r.userId, { kind: "billing", title: "Your Player Access Fund request was not approved", body: note ?? "You can ask again later.", href: "/player/access-fund" });
  return null;
}

export const giftLabel = (minor: number) => formatMoney(minor, FUND_CURRENCY);
