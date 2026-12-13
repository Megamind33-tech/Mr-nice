import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, gt, gte, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
import { passWindow } from "@/lib/media-earnings";
import { getDb, schema as S } from "@/db";
import { notifyUser } from "@/lib/notify";
import { clubForUser } from "@/lib/club-studio";
import { addInterval, ageOnDate, discountFor, entitled, fanTier, planClash, formatMoney, INTERVALS, ledgerLines, nextPeriod, pricesFor, receiptNo, voucherProblem, type Audience, type Feature, type Interval } from "./rules";
import { providerById, providersWithWallet, type ActiveProvider } from "./providers";
import { commissionFor, holdUntil, REFUND_WINDOW_DAYS } from "@/lib/shop-checkout";
import { ABANDON_AFTER_MS, makeReference, nextCheckDue, paymentLines, PURPOSE_FEE, splitPayment, type Party, type Purpose } from "@/lib/payments/rules";
import { feeRate } from "@/lib/sponsorship-data";
import { giftRefundLines } from "@/lib/access-fund";
import { makeTicketCode } from "@/lib/tickets";
import { splitShares } from "@/lib/bonuses";
import { bonusGrands, WALLET_PROVIDER } from "@/lib/wallet";
import { activateMember } from "@/lib/stand-server";
import { nextPaidUntil } from "@/lib/stand";

export type Subject = { type: "user" | "club" | "brand"; id: string; name: string };
type Db = Awaited<ReturnType<typeof getDb>>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/* ----------------------------------------------------------------------------------------- audit */

export async function audit(actorId: string | null, action: string, target: string | null, data?: unknown, tx?: Tx) {
  const db = tx ?? await getDb();
  await db.insert(S.auditLog).values({ actorId, action, target, data: data === undefined ? null : JSON.stringify(data) });
}

/* ----------------------------------------------------------------------------------------- catalogue */

export async function plansFor(audience: Audience, country: string | null) {
  const db = await getDb();
  const plans = await db.select().from(S.billingPlans).where(and(eq(S.billingPlans.audience, audience), eq(S.billingPlans.active, true))).orderBy(asc(S.billingPlans.sortOrder));
  if (!plans.length) return [];
  const ids = plans.map((p) => p.id);
  const [features, prices] = await Promise.all([
    db.select().from(S.billingPlanFeatures).where(inArray(S.billingPlanFeatures.planId, ids)),
    db.select().from(S.billingPrices).where(inArray(S.billingPrices.planId, ids)),
  ]);
  return plans.map((p) => ({ ...p, features: features.filter((f) => f.planId === p.id).map((f) => f.feature), prices: pricesFor(prices.filter((x) => x.planId === p.id), country) }));
}

/** Countries that have their own prices, for the "paying from" choice. */
export async function pricedCountries() {
  const db = await getDb();
  const rows = await db.selectDistinct({ c: S.billingPrices.country }).from(S.billingPrices).where(eq(S.billingPrices.active, true));
  return rows.map((r) => r.c).filter((c): c is string => Boolean(c)).sort();
}

/* ----------------------------------------------------------------------------------------- subjects */

/** What the signed-in user may buy for, and whether they may pay at all. */
export async function subjectsFor(userId: string) {
  const db = await getDb();
  const [[player], club] = await Promise.all([
    db.select({ id: S.players.id, name: S.players.name, dob: S.players.dateOfBirth }).from(S.players).where(eq(S.players.userId, userId)),
    clubForUser(userId),
  ]);
  const minor = player ? ageOnDate(player.dob) < 18 : false;
  return {
    player: player ? { type: "user" as const, id: userId, name: player.name, minor } : null,
    /** Any account can back the game as a fan. The account is the subject; a player's own age still applies. */
    fan: { type: "user" as const, id: userId, name: "your account", minor },
    club: club ? { type: "club" as const, id: club.club.id, name: club.club.name, minor: false } : null,
  };
}

const AUDIENCE_SUBJECT: Record<Audience, "player" | "club" | "fan" | null> = { player: "player", club: "club", brand: null, fan: "fan", organisation: null };

/* ----------------------------------------------------------------------------------------- entitlement */

/** Expire subscriptions whose paid period is over, and keep club plans in step. Safe to call often. */
export async function expireDue() {
  const db = await getDb();
  const gone = await db.update(S.billingSubscriptions).set({ status: "expired" })
    .where(and(inArray(S.billingSubscriptions.status, ["active", "canceled"]), lte(S.billingSubscriptions.currentPeriodEnd, new Date())))
    .returning({ id: S.billingSubscriptions.id, subjectType: S.billingSubscriptions.subjectType, subjectId: S.billingSubscriptions.subjectId, userId: S.billingSubscriptions.userId });
  for (const s of gone) {
    if (s.subjectType === "club") await syncClubPlan(s.subjectId);
    await notifyUser(s.userId, { kind: "billing", title: "Your plan has ended", body: "Paid features are off until you renew.", href: "/billing" });
  }
  return gone.length;
}

/** Features a subject has right now. */
export async function featuresOf(subjectType: Subject["type"], subjectId: string): Promise<Set<string>> {
  const db = await getDb();
  const rows = await db.select({ feature: S.billingPlanFeatures.feature, status: S.billingSubscriptions.status, end: S.billingSubscriptions.currentPeriodEnd })
    .from(S.billingSubscriptions).innerJoin(S.billingPlanFeatures, eq(S.billingPlanFeatures.planId, S.billingSubscriptions.planId))
    .where(and(eq(S.billingSubscriptions.subjectType, subjectType), eq(S.billingSubscriptions.subjectId, subjectId), inArray(S.billingSubscriptions.status, ["active", "canceled"]), gt(S.billingSubscriptions.currentPeriodEnd, new Date())));
  return new Set(rows.filter((r) => entitled({ status: r.status, currentPeriodEnd: r.end })).map((r) => r.feature));
}
export const hasFeature = async (subjectType: Subject["type"], subjectId: string, f: Feature) => (await featuresOf(subjectType, subjectId)).has(f);

/** SQL: whether a player (by players.user_id) or club (by clubs.id) currently has a feature. For lists. */
export const featureSql = (subjectType: "user" | "club", idExpr: ReturnType<typeof sql>, f: Feature) => sql<boolean>`exists (select 1 from billing_subscriptions bs
  join billing_plan_features bf on bf.plan_id = bs.plan_id and bf.feature = ${f}
  where bs.subject_type = ${subjectType} and bs.subject_id = ${idExpr} and bs.status in ('active','canceled') and bs.current_period_end > now())`;

/** Club premium (custom domain) follows the club's entitlement. */
export async function syncClubPlan(clubId: string) {
  const db = await getDb();
  const on = await hasFeature("club", clubId, "club.custom_domain");
  await db.update(S.clubs).set(on ? { plan: "premium" } : { plan: "free", customDomain: null, domainToken: null, domainVerified: false })
    .where(and(eq(S.clubs.id, clubId), sql`${S.clubs.plan} <> ${on ? "premium" : "free"}`));
}

/* ----------------------------------------------------------------------------------------- checkout */

export type CheckoutInput = { userId: string; email: string; planCode: string; priceId: string; country: string | null; voucher: string; providerId: string; baseUrl: string; includeSandbox?: boolean; adult?: boolean };

/** Start paying for a plan. Returns where to send the browser, or an error to show. */
export async function startCheckout(i: CheckoutInput): Promise<{ redirect: string } | { error: string }> {
  const db = await getDb();
  const [plan] = await db.select().from(S.billingPlans).where(and(eq(S.billingPlans.code, i.planCode), eq(S.billingPlans.active, true)));
  if (!plan) return { error: "That plan is not available." };
  const subjects = await subjectsFor(i.userId);
  const key = AUDIENCE_SUBJECT[plan.audience as Audience];
  const subject = key ? subjects[key] : null;
  if (!subject) return { error: plan.audience === "player" ? "Player plans are for players who run their own channel. Claim your profile with the link from your club first." : plan.audience === "club" ? "Only the club's owner or an admin can buy a club plan." : "This plan cannot be bought online yet." };
  if (subject.minor) return { error: "Players under 18 cannot pay on the platform. A parent or guardian needs to arrange it with your club." };
  if (plan.audience === "fan" && !i.adult) return { error: "Confirm you are 18 or over. Fan plans are paid by adults." };
  const clash = await liveClash(subject, plan);
  if (clash) return { error: `You already have ${clash.name} until ${clash.end!.toISOString().slice(0, 10)}. You can move to ${plan.name} when it ends, or cancel it in Plans and billing.` };
  const prices = await db.select().from(S.billingPrices).where(eq(S.billingPrices.planId, plan.id));
  const price = pricesFor(prices, i.country).find((p) => p.id === i.priceId);
  if (!price) return { error: "Choose one of the prices shown." };
  let voucherId: string | null = null, discount = 0;
  if (i.voucher.trim()) {
    const [v] = await db.select().from(S.billingVouchers).where(eq(S.billingVouchers.code, i.voucher.trim().toUpperCase()));
    const problem = voucherProblem(v, plan.id, price.currency);
    if (problem) return { error: problem };
    voucherId = v!.id; discount = discountFor(v!, price.amountMinor);
  }
  const amount = price.amountMinor - discount;
  const provider = amount > 0 ? (await providersWithWallet(i.country, price.currency, { includeSandbox: i.includeSandbox })).find((p) => p.id === i.providerId) ?? null : null;
  if (amount > 0 && !provider) return { error: "Choose a way to pay that works in your country." };

  // One subscription per subject and plan, reused across renewals.
  let [sub] = await db.select().from(S.billingSubscriptions).where(and(eq(S.billingSubscriptions.subjectType, subject.type), eq(S.billingSubscriptions.subjectId, subject.id), eq(S.billingSubscriptions.planId, plan.id)))
    .orderBy(desc(S.billingSubscriptions.createdAt)).limit(1);
  if (!sub) [sub] = await db.insert(S.billingSubscriptions).values({ subjectType: subject.type, subjectId: subject.id, userId: i.userId, planId: plan.id, priceId: price.id }).returning();

  const description = `${plan.name} for ${subject.name}, ${INTERVALS[price.interval as Interval].label.toLowerCase()}`;
  return createPayment({
    purpose: "subscription", userId: i.userId, email: i.email, owner: { type: subject.type, id: subject.id }, beneficiary: { type: "gsn", id: null },
    source: { type: "subscription", id: sub.id }, amountMinor: amount, discountMinor: discount, currency: price.currency, description, provider, baseUrl: i.baseUrl,
    extra: { subscriptionId: sub.id, priceId: price.id, voucherId }, auditData: { plan: plan.code, price: price.id, voucher: i.voucher || undefined },
  });
}

/** A different live plan of the same kind the subject already has, if any. */
async function liveClash(subject: { type: string; id: string }, plan: { id: string; audience: string }) {
  const db = await getDb();
  const live = await db.select({ planId: S.billingSubscriptions.planId, audience: S.billingPlans.audience, name: S.billingPlans.name, end: S.billingSubscriptions.currentPeriodEnd })
    .from(S.billingSubscriptions).innerJoin(S.billingPlans, eq(S.billingPlans.id, S.billingSubscriptions.planId))
    .where(and(eq(S.billingSubscriptions.subjectType, subject.type), eq(S.billingSubscriptions.subjectId, subject.id), inArray(S.billingSubscriptions.status, ["active", "canceled"])));
  return planClash(live, plan) as (typeof live)[number] | null;
}

/** Supporter tier of each user, for showing badges next to names. */
export async function fanTiers(userIds: string[]) {
  const out = new Map<string, "VIP" | "Premium" | "Plus">();
  if (!userIds.length) return out;
  const db = await getDb();
  const rows = await db.select({ u: S.billingSubscriptions.subjectId, f: S.billingPlanFeatures.feature }).from(S.billingSubscriptions)
    .innerJoin(S.billingPlanFeatures, eq(S.billingPlanFeatures.planId, S.billingSubscriptions.planId))
    .where(and(eq(S.billingSubscriptions.subjectType, "user"), inArray(S.billingSubscriptions.subjectId, [...new Set(userIds)]), inArray(S.billingSubscriptions.status, ["active", "canceled"]), gt(S.billingSubscriptions.currentPeriodEnd, new Date()), sql`${S.billingPlanFeatures.feature} like 'fan.badge_%'`));
  const by = new Map<string, string[]>();
  for (const r of rows) by.set(r.u, [...(by.get(r.u) ?? []), r.f]);
  for (const [u, fs] of by) { const t = fanTier(fs); if (t) out.set(u, t); }
  return out;
}

/* ----------------------------------------------------------------------------------------- the payment service */

export type PaymentRequest = {
  purpose: Purpose; userId: string; email: string;
  owner: { type: string; id: string }; beneficiary: { type: Party; id: string | null }; source: { type: string; id: string | null };
  amountMinor: number; discountMinor?: number; currency: string; description: string;
  /** Null only when nothing is due (fully discounted). */
  provider: ActiveProvider | null; methods?: string[]; baseUrl: string;
  extra?: { subscriptionId?: string; priceId?: string; voucherId?: string | null }; auditData?: Record<string, unknown>;
};

/**
 * The one way any part of GSN starts a payment, whatever it is for and whichever provider takes it. Creates the
 * transaction with its own reference, owner, beneficiary, source and purpose, then hands the customer to the
 * provider's hosted checkout. Nothing is treated as paid here: only a provider-verified confirmation does that.
 */
export async function createPayment(r: PaymentRequest): Promise<{ redirect: string; paymentId: string } | { error: string }> {
  if (!Number.isInteger(r.amountMinor) || r.amountMinor < 0) return { error: "The amount is not valid." };
  if (r.amountMinor > 0 && !r.provider) return { error: "Choose a way to pay." };
  const db = await getDb();
  // Example clubs exist only to show what a club looks like: they never take money.
  if (r.beneficiary.type === "club" && r.beneficiary.id) {
    const [c] = await db.select({ ex: S.clubs.isExample }).from(S.clubs).where(eq(S.clubs.id, r.beneficiary.id));
    if (c?.ex) return { error: "This is an example club made by GSN to show how a club works. Nothing can be bought or paid here." };
  }
  const feeKind = r.beneficiary.type === "gsn" ? null : PURPOSE_FEE[r.purpose];
  const commissionBp = feeKind ? await feeRate(feeKind) : null;
  const [pay] = await db.insert(S.billingPayments).values({
    userId: r.userId, subscriptionId: r.extra?.subscriptionId ?? null, priceId: r.extra?.priceId ?? null, voucherId: r.extra?.voucherId ?? null,
    description: r.description, provider: r.provider?.id ?? "voucher", providerMode: r.provider?.mode ?? null,
    amountMinor: r.amountMinor, discountMinor: r.discountMinor ?? 0, currency: r.currency, reference: makeReference(), purpose: r.purpose,
    ownerType: r.owner.type, ownerId: r.owner.id, beneficiaryType: r.beneficiary.type, beneficiaryId: r.beneficiary.id,
    sourceType: r.source.type, sourceId: r.source.id, commissionBp, payoutStatus: r.beneficiary.type === "gsn" || r.beneficiary.type === "fund" || r.beneficiary.type === "wallet" ? "not_applicable" : "pending",
  }).returning();
  await audit(r.userId, "checkout.start", `payment:${pay.id}`, { reference: pay.reference, purpose: r.purpose, amount: r.amountMinor, currency: r.currency, provider: r.provider?.id, mode: r.provider?.mode, ...r.auditData });

  if (r.amountMinor === 0) { // fully discounted: nothing to collect
    await applySuccess(pay.id, { amountMinor: 0, currency: r.currency }, r.userId);
    return { redirect: `/billing/return/${pay.id}`, paymentId: pay.id };
  }
  try {
    const res = await r.provider!.startCheckout({ paymentId: pay.id, reference: pay.reference!, methods: r.methods, amountMinor: r.amountMinor, currency: r.currency, description: r.description, email: r.email, returnUrl: `${r.baseUrl}/billing/return/${pay.id}` });
    await db.update(S.billingPayments).set({ providerRef: res.providerRef }).where(eq(S.billingPayments.id, pay.id));
    return { redirect: res.redirectUrl, paymentId: pay.id };
  } catch (e) {
    const told = (e as { userMessage?: string }).userMessage; // e.g. not enough Grands: the customer reads it as it is
    await db.update(S.billingPayments).set({ status: "failed", failureReason: told ?? "The payment provider could not start the payment. No money was taken." }).where(eq(S.billingPayments.id, pay.id));
    if (told) return { error: told };
    await audit(null, "payment.start_failed", `payment:${pay.id}`, { provider: r.provider?.id, error: String((e as Error).message).slice(0, 300) });
    console.error("checkout start failed", e);
    return { error: "The payment could not be started. Please try again in a moment." };
  }
}

/* ----------------------------------------------------------------------------------------- confirmation */

/**
 * Ask the provider about a payment and apply the answer. Called from webhooks and when the customer returns.
 * Idempotent: the payment row is locked, and a payment already settled is left as it is.
 */
export async function reconcile(providerId: string, providerRef: string, actor: string | null = null) {
  const provider = await providerById(providerId);
  if (!provider) return "unknown provider";
  const db = await getDb();
  const [pay] = await db.select().from(S.billingPayments).where(and(eq(S.billingPayments.provider, providerId), eq(S.billingPayments.providerRef, providerRef)));
  if (!pay) return "unknown payment";
  if (pay.status !== "initiated") return `already ${pay.status}`;
  let v: Awaited<ReturnType<typeof provider.verify>>;
  try { v = await provider.verify(providerRef); } catch (e) {
    await db.update(S.billingPayments).set({ lastCheckedAt: new Date(), checks: sql`${S.billingPayments.checks} + 1` }).where(eq(S.billingPayments.id, pay.id));
    await audit(actor, "payment.verify_error", `payment:${pay.id}`, { error: String((e as Error).message).slice(0, 300) });
    return "provider unreachable: will ask again"; // a timeout never decides a payment either way
  }
  await db.update(S.billingPayments).set({ lastCheckedAt: new Date(), checks: sql`${S.billingPayments.checks} + 1` }).where(eq(S.billingPayments.id, pay.id));
  if (v.status === "pending") {
    if (Date.now() - pay.createdAt.getTime() > ABANDON_AFTER_MS) {
      const done = await db.update(S.billingPayments).set({ status: "abandoned", failureReason: "The payment was not completed." })
        .where(and(eq(S.billingPayments.id, pay.id), eq(S.billingPayments.status, "initiated"))).returning({ id: S.billingPayments.id });
      if (done.length) await audit(actor, "payment.abandoned", `payment:${pay.id}`);
      return "abandoned";
    }
    return "pending";
  }
  if (v.status === "failed") {
    const done = await db.update(S.billingPayments).set({ status: "failed", failureReason: v.failureReason ?? "The payment did not go through." })
      .where(and(eq(S.billingPayments.id, pay.id), eq(S.billingPayments.status, "initiated"))).returning({ id: S.billingPayments.id });
    if (done.length) {
      await audit(actor, "payment.failed", `payment:${pay.id}`, { reason: v.failureReason });
      await notifyUser(pay.userId, { kind: "billing", title: "Your payment did not go through", body: v.failureReason ?? "No money was taken. You can try again.", href: "/billing" });
    }
    return "failed";
  }
  if (v.amountMinor !== pay.amountMinor || v.currency !== pay.currency) {
    await audit(actor, "payment.mismatch", `payment:${pay.id}`, { expected: [pay.amountMinor, pay.currency], provider: [v.amountMinor, v.currency] });
    await db.update(S.billingPayments).set({ status: "failed", failureReason: "The amount paid did not match. Contact support." }).where(and(eq(S.billingPayments.id, pay.id), eq(S.billingPayments.status, "initiated")));
    return "amount mismatch";
  }
  return (await applySuccess(pay.id, v, actor)) ? "succeeded" : "already succeeded";
}

/**
 * Reconciliation sweep: ask the provider again about every unconfirmed payment that is due a check (backing off
 * from one minute to one hour), and close attempts the provider still has not seen paid after a day. Covers lost
 * webhooks, timeouts and late confirmations. Safe to run often and concurrently: each payment settles once.
 */
export async function reconcilePending(limit = 100) {
  const db = await getDb();
  const open = await db.select().from(S.billingPayments).where(and(eq(S.billingPayments.status, "initiated"), sql`${S.billingPayments.providerRef} is not null`))
    .orderBy(asc(S.billingPayments.createdAt)).limit(limit * 3);
  const results: Record<string, number> = {};
  for (const p of open.filter((x) => nextCheckDue(x.createdAt, x.checks, x.lastCheckedAt)).slice(0, limit)) {
    const r = await reconcile(p.provider, p.providerRef!, null);
    results[r] = (results[r] ?? 0) + 1;
  }
  return results;
}

/** Mark a payment paid and extend its subscription, once. Returns false when another call got there first. */
async function applySuccess(paymentId: string, v: { amountMinor: number; currency: string; providerFeeMinor?: number; method?: string }, actor: string | null) {
  const db = await getDb();
  const result = await db.transaction(async (tx) => {
    const [pay] = await tx.select().from(S.billingPayments).where(eq(S.billingPayments.id, paymentId)).for("update");
    if (!pay || pay.status !== "initiated") return null;
    const res = await tx.execute(sql`select nextval('billing_receipt_seq')::int as seq`) as unknown as { rows?: { seq: number }[] } & { seq: number }[];
    const seq = (res.rows ?? res)[0].seq;
    const now = new Date();
    const fee = Math.min(v.providerFeeMinor ?? 0, pay.amountMinor);
    const split = splitPayment({ grossMinor: pay.amountMinor, providerFeeMinor: fee, beneficiary: pay.beneficiaryType as Party, commissionBp: pay.commissionBp });
    await tx.update(S.billingPayments).set({
      status: "succeeded", confirmedAt: now, receiptNo: receiptNo(seq, now.getUTCFullYear()), method: v.method ?? pay.method,
      providerFeeMinor: fee, commissionMinor: split.commissionMinor, beneficiaryMinor: split.beneficiaryMinor,
      // the provider holds the money until it settles to GSN's account; nothing here is withdrawable by anyone
      payoutStatus: pay.beneficiaryType === "gsn" || pay.beneficiaryType === "fund" || pay.beneficiaryType === "wallet" ? "not_applicable" : "held_by_provider",
    }).where(eq(S.billingPayments.id, pay.id));
    if (pay.amountMinor > 0) {
      const entryId = randomUUID();
      await tx.insert(S.billingLedger).values(paymentLines({ grossMinor: pay.amountMinor, providerFeeMinor: fee, beneficiary: pay.beneficiaryType as Party, commissionMinor: split.commissionMinor })
        .map((l) => ({ ...l, entryId, paymentId: pay.id, currency: pay.currency, memo: `${pay.reference ?? ""} ${pay.description}`.trim() })));
    }
    if (pay.voucherId) await tx.update(S.billingVouchers).set({ used: sql`${S.billingVouchers.used} + 1` }).where(eq(S.billingVouchers.id, pay.voucherId));
    let sub = null;
    if (pay.subscriptionId) {
      const [s] = await tx.select().from(S.billingSubscriptions).where(eq(S.billingSubscriptions.id, pay.subscriptionId)).for("update");
      const [price] = pay.priceId ? await tx.select().from(S.billingPrices).where(eq(S.billingPrices.id, pay.priceId)) : [];
      if (s && price) {
        const firstEver = s.currentPeriodEnd === null;
        const p = nextPeriod(s, price.interval as Interval, now, firstEver ? price.trialDays : 0);
        [sub] = await tx.update(S.billingSubscriptions).set({ status: "active", priceId: price.id, currentPeriodStart: p.start, currentPeriodEnd: p.end, canceledAt: null, renewalRemindedAt: null })
          .where(eq(S.billingSubscriptions.id, s.id)).returning();
      }
    }
    let booking = null;
    if (pay.sourceType === "experience_booking" && pay.sourceId) {
      // Only an accepted booking becomes paid; anything else stays as it is and the payment can be refunded.
      [booking] = await tx.update(S.experienceBookings).set({ status: "paid", paymentId: pay.id })
        .where(and(eq(S.experienceBookings.id, pay.sourceId), eq(S.experienceBookings.status, "accepted"))).returning();
    }
    let tickets = 0;
    if (pay.sourceType === "org_ticket_order" && pay.sourceId) {
      // Issue one ticket per seat, once. A late payment after the hold lapsed still gets its tickets: the money was taken.
      const [o] = await tx.update(S.orgTicketOrders).set({ status: "paid", paymentId: pay.id })
        .where(and(eq(S.orgTicketOrders.id, pay.sourceId), eq(S.orgTicketOrders.status, "pending"))).returning();
      if (o) {
        const [ev] = await tx.select({ org: S.orgTicketEvents.organizationId }).from(S.orgTicketEvents).where(eq(S.orgTicketEvents.id, o.eventId));
        await tx.insert(S.tickets).values(Array.from({ length: o.quantity }, (_, i) => ({ orgOrderId: o.id, orgEventId: o.eventId, organizationId: ev.org, seq: i + 1, code: makeTicketCode() })));
        tickets = o.quantity;
      }
    }
    if (pay.sourceType === "video_purchase" && pay.sourceId) {
      // Pay-per-view: the buyer may now play the file. Only a pending purchase becomes paid.
      await tx.update(S.videoPurchases).set({ status: "paid", paymentId: pay.id })
        .where(and(eq(S.videoPurchases.id, pay.sourceId), eq(S.videoPurchases.status, "pending")));
    }
    if (pay.sourceType === "video_pass" && pay.sourceId) {
      // Season pass: the clock starts at confirmation, or when the fan's running pass for this club ends.
      const [vp] = await tx.select().from(S.videoPasses).where(and(eq(S.videoPasses.id, pay.sourceId), eq(S.videoPasses.status, "pending"))).for("update");
      if (vp) {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`video_pass:${vp.clubId}:${vp.userId}`}))`);
        const [cur] = await tx.select({ e: S.videoPasses.endsAt }).from(S.videoPasses)
          .where(and(eq(S.videoPasses.clubId, vp.clubId), eq(S.videoPasses.userId, vp.userId), eq(S.videoPasses.status, "paid"))).orderBy(desc(S.videoPasses.endsAt)).limit(1);
        const w = passWindow(now, vp.days, cur?.e ?? null);
        await tx.update(S.videoPasses).set({ status: "paid", paymentId: pay.id, startsAt: w.start, endsAt: w.end }).where(eq(S.videoPasses.id, vp.id));
      }
    }
    if (pay.sourceType === "market_order" && pay.sourceId) {
      // Second-hand gear: the order becomes paid and the listing sold. A late payment after a cancel still records the money.
      const [mo] = await tx.update(S.marketOrders).set({ status: "paid", paymentId: pay.id }).where(and(eq(S.marketOrders.id, pay.sourceId), inArray(S.marketOrders.status, ["pending", "cancelled"]))).returning();
      if (mo) await tx.update(S.marketListings).set({ status: "sold" }).where(eq(S.marketListings.id, mo.listingId));
    }
    if (pay.sourceType === "commission" && pay.sourceId) {
      await tx.update(S.commissions).set({ status: "paid", paidAt: now, payoutPaymentId: pay.id }).where(and(eq(S.commissions.id, pay.sourceId), eq(S.commissions.status, "pending")));
    }
    if (pay.sourceType === "player_bonus" && pay.sourceId) {
      // A late confirmation after the club cancelled the bonus still pays the player: the money was taken.
      await tx.update(S.playerBonuses).set({ status: "paid", paidAt: now, paymentId: pay.id })
        .where(and(eq(S.playerBonuses.id, pay.sourceId), inArray(S.playerBonuses.status, ["awaiting_payment", "cancelled"])));
    }
    if (pay.purpose === "wallet_topup" && split.beneficiaryMinor > 0) {
      // Grands bought: what reached GSN after the provider's fee becomes a lot behind this provider's balance. A guardian's
      // top-up goes to the child named as the beneficiary, never to the guardian.
      const holder = pay.beneficiaryId ?? pay.userId;
      const [lot] = await tx.insert(S.walletLots).values({ userId: holder, currency: pay.currency, provider: pay.provider, providerMode: pay.providerMode,
        valueMinor: split.beneficiaryMinor, remainingMinor: split.beneficiaryMinor, origin: "topup", paymentId: pay.id }).onConflictDoNothing().returning();
      if (lot) {
        await tx.insert(S.walletEntries).values({ userId: holder, lotId: lot.id, paymentId: pay.id, kind: "topup", amountMinor: split.beneficiaryMinor, currency: pay.currency, memo: pay.description });
        // Bonus Grands on a large bundle, at the published price: GSN's own cost, so clubs are paid in full when they are spent.
        const [rate] = await tx.select().from(S.walletRates).where(eq(S.walletRates.currency, pay.currency));
        const extra = rate ? bonusGrands(Math.round(pay.amountMinor / rate.minorPerGrand)) * rate.minorPerGrand : 0;
        if (extra > 0) {
          const [b] = await tx.insert(S.walletLots).values({ userId: holder, currency: pay.currency, provider: pay.provider, providerMode: pay.providerMode,
            valueMinor: extra, remainingMinor: extra, origin: "bonus", paymentId: pay.id }).onConflictDoNothing().returning();
          if (b) {
            await tx.insert(S.walletEntries).values({ userId: holder, lotId: b.id, paymentId: pay.id, kind: "bonus", amountMinor: extra, currency: pay.currency, memo: "Bonus Grands" });
            const eid = randomUUID();
            await tx.insert(S.billingLedger).values([
              { entryId: eid, paymentId: pay.id, account: "wallet_bonus", amountMinor: extra, currency: pay.currency, memo: "Bonus Grands" },
              { entryId: eid, paymentId: pay.id, account: "wallet_liability", amountMinor: -extra, currency: pay.currency, memo: "Bonus Grands" },
            ]);
          }
        }
      }
      if (pay.sourceType === "wallet_topup_request" && pay.sourceId) {
        await tx.update(S.walletTopupRequests).set({ status: "paid", paymentId: pay.id, guardianUserId: pay.userId, answeredAt: now })
          .where(and(eq(S.walletTopupRequests.id, pay.sourceId), inArray(S.walletTopupRequests.status, ["open", "cancelled", "declined"])));
      }
    }
    if (pay.provider === WALLET_PROVIDER && pay.amountMinor > 0) {
      // Paid with Grands: no money came through a provider just now. The lines above took it as provider cash; this
      // moves it to what GSN owed the fan (wallet_liability) and the discount GSN gave (wallet_discounts).
      const d = pay.walletDiscountMinor ?? 0, eid = randomUUID();
      await tx.insert(S.billingLedger).values([
        { entryId: eid, paymentId: pay.id, account: "provider_clearing", amountMinor: -pay.amountMinor, currency: pay.currency, memo: "Paid with GSN Grands" },
        { entryId: eid, paymentId: pay.id, account: "wallet_liability", amountMinor: pay.amountMinor - d, currency: pay.currency, memo: "Paid with GSN Grands" },
        { entryId: eid, paymentId: pay.id, account: "wallet_discounts", amountMinor: d, currency: pay.currency, memo: "Paid with GSN Grands" },
      ].filter((l) => l.amountMinor !== 0));
    }
    if (pay.sourceType === "bonus_run") {
      // One checkout for a squad's bonuses: every bonus it carries is paid, and each player is owed their own share of
      // what reached GSN, so each share goes to that player's payout balance and nowhere else.
      const run = await tx.select().from(S.playerBonuses).where(and(eq(S.playerBonuses.paymentId, pay.id), inArray(S.playerBonuses.status, ["awaiting_payment", "cancelled"])));
      if (run.length) {
        await tx.update(S.playerBonuses).set({ status: "paid", paidAt: now }).where(inArray(S.playerBonuses.id, run.map((b) => b.id)));
        const shares = splitShares(run.map((b) => b.amountMinor), split.beneficiaryMinor);
        await tx.insert(S.paymentSplits).values(run.map((b, i) => ({ paymentId: pay.id, partyType: "player", partyId: b.playerId, grossMinor: b.amountMinor, amountMinor: shares[i],
          sourceType: "player_bonus", sourceId: b.id }))).onConflictDoNothing();
      }
    }
    if (pay.sourceType === "club_membership" && pay.sourceId) {
      // The Stand: a paid year starts (or extends) when the money is confirmed, and a first payment gives the member number.
      const [m] = await tx.select().from(S.clubMembers).where(eq(S.clubMembers.id, pay.sourceId));
      if (m) await activateMember(tx, m.id, { paidUntil: nextPaidUntil(m.paidUntil, now), paymentId: pay.id, now });
    }
    if (pay.sourceType === "shop_order" && pay.sourceId) {
      // Club shop, club tickets and donations: only a still-requested order becomes paid, and it records the payment.
      const [o] = await tx.update(S.orders).set({ status: "paid", paymentId: pay.id }).where(and(eq(S.orders.id, pay.sourceId), eq(S.orders.status, "requested"))).returning();
      if (o?.referralLinkId) { // the referring player's commission, on what the buyer actually paid
        const [l] = await tx.select().from(S.referralLinks).where(eq(S.referralLinks.id, o.referralLinkId));
        const amt = l ? commissionFor(pay.amountMinor, l.commissionBp) : 0;
        if (l && amt > 0) await tx.insert(S.commissions).values({ referralLinkId: l.id, orderId: o.id, paymentId: pay.id, clubId: o.clubId, playerId: l.playerId, baseMinor: pay.amountMinor, amountMinor: amt, currency: pay.currency, holdUntil: holdUntil(now) }).onConflictDoNothing();
      }
    }
    await audit(actor, "payment.succeeded", `payment:${pay.id}`, { amount: v.amountMinor, currency: v.currency }, tx);
    return { pay, sub, booking, tickets };
  });
  if (!result) return false;
  if (result.sub?.subjectType === "club") await syncClubPlan(result.sub.subjectId);
  if (result.pay.sourceType === "org_ticket_order") {
    await notifyUser(result.pay.userId, { kind: "billing", title: result.tickets ? `Your ${result.tickets === 1 ? "ticket is" : `${result.tickets} tickets are`} ready` : "Payment received", body: result.pay.description, href: "/me/tickets" });
    return true;
  }
  if (result.pay.sourceType === "sponsorship_offer" && result.pay.sourceId) {
    // Sponsor and recipients both see the confirmed amount; "paid" on the deal is computed from confirmed payments only.
    const { recipientsOf, brandMemberIds } = await import("@/lib/sponsorship-data");
    const [o] = await (await getDb()).select().from(S.sponsorshipOffers).where(eq(S.sponsorshipOffers.id, result.pay.sourceId));
    if (o) {
      const amt = formatMoney(result.pay.amountMinor, result.pay.currency);
      for (const u of await brandMemberIds(o.brandId)) await notifyUser(u, { kind: "billing", title: `Sponsorship payment confirmed: ${amt}`, body: o.title, href: `/billing/receipts/${result.pay.id}` });
      for (const u of await recipientsOf(o)) await notifyUser(u, { kind: "offer", title: `Sponsorship payment received: ${amt}`, body: `${o.title}. GSN's programme fee and the provider's fee come off before payout.`, href: `/offers/${o.id}` });
    }
    return true;
  }
  if (result.pay.sourceType === "market_order" && result.pay.sourceId) {
    const [mo] = await (await getDb()).select().from(S.marketOrders).where(eq(S.marketOrders.id, result.pay.sourceId));
    if (mo) {
      const amt = formatMoney(result.pay.amountMinor, result.pay.currency);
      await notifyUser(mo.buyerId, { kind: "billing", title: `Payment confirmed: ${amt}`, body: mo.title, href: "/me/purchases" });
      await notifyUser(mo.sellerId, { kind: "market", title: `Sold through GSN: ${mo.title}`, body: `${amt}. Send it to the buyer and mark it sent.`, href: "/me/purchases" });
    }
    return true;
  }
  if (result.pay.sourceType === "commission" && result.pay.sourceId) {
    const [c] = await (await getDb()).select({ u: S.players.userId, amt: S.commissions.amountMinor, cur: S.commissions.currency }).from(S.commissions).innerJoin(S.players, eq(S.players.id, S.commissions.playerId)).where(eq(S.commissions.id, result.pay.sourceId));
    if (c?.u) await notifyUser(c.u, { kind: "billing", title: `Commission paid through GSN: ${formatMoney(c.amt, c.cur)}`, href: "/player/earnings" });
    return true;
  }
  if (result.pay.sourceType === "player_bonus" && result.pay.sourceId) {
    const [b] = await (await getDb()).select({ b: S.playerBonuses, u: S.players.userId, club: S.clubs.name }).from(S.playerBonuses)
      .innerJoin(S.players, eq(S.players.id, S.playerBonuses.playerId)).innerJoin(S.clubs, eq(S.clubs.id, S.playerBonuses.clubId)).where(eq(S.playerBonuses.id, result.pay.sourceId));
    const amt = formatMoney(result.pay.amountMinor, result.pay.currency);
    await notifyUser(result.pay.userId, { kind: "billing", title: `Bonus payment confirmed: ${amt}`, body: result.pay.description, href: `/billing/receipts/${result.pay.id}` });
    if (b?.u) await notifyUser(b.u, { kind: "billing", title: `${b.club} paid you a bonus of ${amt}`, body: `${b.b.reason}. It reaches your payouts once the 14-day refund hold ends.`, href: "/me/payouts?party=player" });
    return true;
  }
  if (result.pay.sourceType === "bonus_run") {
    const run = await (await getDb()).select({ b: S.playerBonuses, u: S.players.userId, club: S.clubs.name }).from(S.playerBonuses)
      .innerJoin(S.players, eq(S.players.id, S.playerBonuses.playerId)).innerJoin(S.clubs, eq(S.clubs.id, S.playerBonuses.clubId)).where(eq(S.playerBonuses.paymentId, result.pay.id));
    await notifyUser(result.pay.userId, { kind: "billing", title: `Bonus payment confirmed: ${formatMoney(result.pay.amountMinor, result.pay.currency)} for ${run.length} players`, body: result.pay.description, href: `/billing/receipts/${result.pay.id}` });
    for (const r of run) if (r.u) await notifyUser(r.u, { kind: "billing", title: `${r.club} paid you a bonus of ${formatMoney(r.b.amountMinor, r.b.currency)}`, body: `${r.b.reason}. It reaches your payouts once the 14-day refund hold ends.`, href: "/me/payouts?party=player" });
    return true;
  }
  if (result.pay.sourceType === "shop_order" && result.pay.sourceId) {
    const db2 = await getDb();
    const [o] = await db2.select({ o: S.orders, slug: S.clubs.slug, owner: S.clubs.ownerId }).from(S.orders).innerJoin(S.clubs, eq(S.clubs.id, S.orders.clubId)).where(eq(S.orders.id, result.pay.sourceId));
    if (o) {
      if (o.o.kind === "ticket") { const { issueTickets } = await import("@/lib/tickets-data"); await issueTickets(o.o.id); }
      const amt = formatMoney(result.pay.amountMinor, result.pay.currency);
      await notifyUser(result.pay.userId, { kind: "billing", title: `Payment confirmed: ${amt}`, body: o.o.itemName, href: `/clubs/${o.slug}/order/${o.o.id}` });
      await notifyUser(o.owner, { kind: "billing", title: `Paid through GSN: ${o.o.itemName}`, body: `${amt} from ${o.o.buyerName}`, href: "/dashboard/site" });
      const [c] = await db2.select({ p: S.players.userId }).from(S.commissions).innerJoin(S.players, eq(S.players.id, S.commissions.playerId)).where(eq(S.commissions.orderId, o.o.id));
      if (c?.p) await notifyUser(c.p, { kind: "billing", title: "A fan bought through your link", body: `${o.o.itemName}. Your commission is pending for ${REFUND_WINDOW_DAYS} days.`, href: "/player/earnings" });
    }
    return true;
  }
  if (result.pay.sourceType === "purchase_order" && result.pay.sourceId) {
    // The supplier sees the confirmed amount; "paid" on the order is computed from confirmed payments only.
    const [po] = await (await getDb()).select().from(S.purchaseOrders).where(eq(S.purchaseOrders.id, result.pay.sourceId));
    if (po) {
      const amt = formatMoney(result.pay.amountMinor, result.pay.currency);
      await notifyUser(result.pay.userId, { kind: "billing", title: `Order payment confirmed: ${amt}`, body: po.title, href: `/billing/receipts/${result.pay.id}` });
      await notifyUser(po.supplierId, { kind: "market", title: `Payment received for "${po.title}": ${amt}`, body: "GSN's fee and the provider's fee come off before payout.", href: `/po/${po.id}` });
    }
    return true;
  }
  if (result.pay.sourceType === "video_pass") {
    const db2 = await getDb();
    const [vp] = await db2.select({ ends: S.videoPasses.endsAt, slug: S.clubs.slug, owner: S.clubs.ownerId }).from(S.videoPasses).innerJoin(S.clubs, eq(S.clubs.id, S.videoPasses.clubId)).where(eq(S.videoPasses.id, result.pay.sourceId!));
    await notifyUser(result.pay.userId, { kind: "billing", title: "Your season pass is active", body: vp?.ends ? `${result.pay.description}. Runs until ${vp.ends.toISOString().slice(0, 10)}.` : result.pay.description, href: vp ? `/channel/${vp.slug}` : "/billing" });
    if (vp?.owner) await notifyUser(vp.owner, { kind: "video", title: `A fan bought a season pass: ${formatMoney(result.pay.amountMinor, result.pay.currency)}`, body: result.pay.description, href: "/dashboard/earnings" });
    return true;
  }
  if (result.pay.sourceType === "video_purchase") {
    const [vp] = await (await getDb()).select({ v: S.videoPurchases.videoId }).from(S.videoPurchases).where(eq(S.videoPurchases.id, result.pay.sourceId!));
    await notifyUser(result.pay.userId, { kind: "billing", title: "Paid: your video is ready to watch", body: result.pay.description, href: vp ? `/watch/${vp.v}` : "/billing" });
    const [to] = await (await getDb()).select({ u: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.id, result.pay.beneficiaryId!));
    if (to?.u) await notifyUser(to.u, { kind: "video", title: `A fan paid ${formatMoney(result.pay.amountMinor, result.pay.currency)} to watch`, body: result.pay.description, href: "/dashboard/earnings" });
    return true;
  }
  if (result.pay.purpose === "media") {
    await notifyUser(result.pay.userId, { kind: "billing", title: "Thank you: your support arrived", body: result.pay.description, href: `/billing/receipts/${result.pay.id}` });
    const db2 = await getDb();
    const [to] = result.pay.beneficiaryType === "club"
      ? await db2.select({ u: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.id, result.pay.beneficiaryId!))
      : await db2.select({ u: S.players.userId }).from(S.players).where(eq(S.players.id, result.pay.beneficiaryId!));
    if (to?.u) await notifyUser(to.u, { kind: "video", title: `A fan sent you ${formatMoney(result.pay.amountMinor, result.pay.currency)}`, body: result.pay.description,
      href: result.pay.beneficiaryType === "club" ? "/dashboard/earnings" : "/player/earnings" });
    return true;
  }
  if (result.pay.purpose === "access_fund") {
    await notifyUser(result.pay.userId, { kind: "billing", title: "Thank you: your gift reached the Player Access Fund", body: `${formatMoney(result.pay.amountMinor, result.pay.currency)} will pay for plans for players who cannot afford them.`, href: `/billing/receipts/${result.pay.id}` });
    return true;
  }
  if (result.pay.sourceType === "experience_booking") {
    await notifyUser(result.pay.userId, { kind: "billing", title: "Payment received: your booking is confirmed", body: result.pay.description, href: "/me/experiences" });
    if (result.booking) {
      const db2 = await getDb();
      const [pl] = await db2.select({ u: S.players.userId }).from(S.players).where(eq(S.players.id, result.booking.playerId));
      if (pl?.u) await notifyUser(pl.u, { kind: "market", title: "A fan paid for a booking", body: result.pay.description, href: "/player/experiences" });
    }
    return true;
  }
  await notifyUser(result.pay.userId, { kind: "billing", title: "Payment received: your plan is on",
    body: `${result.pay.description}. Paid until ${result.sub?.currentPeriodEnd?.toISOString().slice(0, 10) ?? "-"}.`, href: `/billing/receipts/${result.pay.id}` });
  return true;
}

/** Record a webhook once, then reconcile. */
export async function handleWebhook(providerId: string, headers: Headers, body: string) {
  const provider = await providerById(providerId);
  if (!provider) return { status: 404, result: "unknown provider" };
  const e = await provider.parseWebhook(headers, body);
  if (!e) return { status: 401, result: "bad signature" };
  const db = await getDb();
  const [fresh] = await db.insert(S.billingWebhookEvents).values({ provider: providerId, eventId: e.eventId, payload: body.slice(0, 20000) }).onConflictDoNothing().returning({ id: S.billingWebhookEvents.id });
  if (!fresh) return { status: 200, result: "duplicate event ignored" };
  let result: string;
  try { result = await reconcile(providerId, e.providerRef, null); } catch (err) { result = `error: ${String((err as Error).message).slice(0, 200)}`; }
  await db.update(S.billingWebhookEvents).set({ result }).where(eq(S.billingWebhookEvents.id, fresh.id));
  return { status: 200, result };
}

/* ----------------------------------------------------------------------------------------- managing */

export async function mySubscriptions(userId: string) {
  const db = await getDb();
  return db.select({ s: S.billingSubscriptions, plan: S.billingPlans, interval: S.billingPrices.interval, amountMinor: S.billingPrices.amountMinor, currency: S.billingPrices.currency })
    .from(S.billingSubscriptions).innerJoin(S.billingPlans, eq(S.billingPlans.id, S.billingSubscriptions.planId)).leftJoin(S.billingPrices, eq(S.billingPrices.id, S.billingSubscriptions.priceId))
    .where(and(eq(S.billingSubscriptions.userId, userId), or(inArray(S.billingSubscriptions.status, ["active", "canceled", "expired"]), eq(S.billingSubscriptions.complimentary, true)))).orderBy(desc(S.billingSubscriptions.createdAt));
}

export async function myPayments(userId: string) {
  const db = await getDb();
  return db.select().from(S.billingPayments).where(eq(S.billingPayments.userId, userId)).orderBy(desc(S.billingPayments.createdAt)).limit(100);
}

export async function setCanceled(userId: string, subscriptionId: string, cancel: boolean) {
  const db = await getDb();
  const [s] = await db.update(S.billingSubscriptions).set(cancel ? { status: "canceled", canceledAt: new Date() } : { status: "active", canceledAt: null })
    .where(and(eq(S.billingSubscriptions.id, subscriptionId), eq(S.billingSubscriptions.userId, userId), eq(S.billingSubscriptions.status, cancel ? "active" : "canceled"), gt(S.billingSubscriptions.currentPeriodEnd, new Date())))
    .returning();
  if (s) await audit(userId, cancel ? "subscription.cancel" : "subscription.resume", `subscription:${s.id}`);
  return Boolean(s);
}

export async function requestRefund(userId: string, paymentId: string, reason: string) {
  const db = await getDb();
  const [pay] = await db.select().from(S.billingPayments).where(and(eq(S.billingPayments.id, paymentId), eq(S.billingPayments.userId, userId), eq(S.billingPayments.status, "succeeded")));
  if (!pay || pay.amountMinor === 0) return "This payment cannot be refunded.";
  const [open] = await db.select({ id: S.billingRefunds.id }).from(S.billingRefunds).where(and(eq(S.billingRefunds.paymentId, pay.id), eq(S.billingRefunds.status, "requested")));
  if (open) return "You have already asked for a refund of this payment.";
  await db.insert(S.billingRefunds).values({ paymentId: pay.id, amountMinor: pay.amountMinor, reason, requestedBy: userId });
  await audit(userId, "refund.request", `payment:${pay.id}`, { reason });
  return null;
}

/** An administrator approves a refund: money goes back through the provider, then the records follow. */
export async function decideRefund(adminId: string, refundId: string, approve: boolean, amountMinor?: number) {
  const db = await getDb();
  const [r] = await db.select({ r: S.billingRefunds, pay: S.billingPayments }).from(S.billingRefunds).innerJoin(S.billingPayments, eq(S.billingPayments.id, S.billingRefunds.paymentId)).where(eq(S.billingRefunds.id, refundId));
  if (!r || r.r.status !== "requested") return "This refund is already decided.";
  if (!approve) {
    await db.update(S.billingRefunds).set({ status: "rejected", decidedBy: adminId, decidedAt: new Date() }).where(eq(S.billingRefunds.id, refundId));
    await audit(adminId, "refund.reject", `refund:${refundId}`);
    await notifyUser(r.pay.userId, { kind: "billing", title: "Your refund request was not approved", href: "/billing" });
    return null;
  }
  const already = await db.select({ n: sql<number>`coalesce(sum(${S.billingRefunds.amountMinor}),0)::int` }).from(S.billingRefunds).where(and(eq(S.billingRefunds.paymentId, r.pay.id), eq(S.billingRefunds.status, "completed")));
  const amount = Math.min(amountMinor ?? r.r.amountMinor, r.pay.amountMinor - already[0].n);
  if (amount <= 0) return "Nothing is left to refund on this payment.";
  if (r.pay.purpose === "access_fund") {
    // Money already granted to players cannot be returned: only what the fund still holds.
    const [b] = await db.select({ n: sql<number>`coalesce(-sum(${S.billingLedger.amountMinor}),0)::int` }).from(S.billingLedger)
      .where(and(eq(S.billingLedger.account, "access_fund"), eq(S.billingLedger.currency, r.pay.currency)));
    if (amount > b.n) return `The fund holds ${formatMoney(b.n, r.pay.currency)}, so this gift cannot be refunded in full: part of it already paid for players' plans.`;
  }
  const provider = await providerById(r.pay.provider);
  if (!provider || !r.pay.providerRef) return "This payment's provider is not available, so it cannot be refunded here.";
  // A Grands top-up is refundable only from Grands not yet spent: take them out of the wallet first.
  let topupLot: string | null = null, topupTake = 0, bonusLot: typeof S.walletLots.$inferSelect | null = null;
  if (r.pay.purpose === "wallet_topup") {
    const [lot] = await db.select().from(S.walletLots).where(and(eq(S.walletLots.paymentId, r.pay.id), eq(S.walletLots.origin, "topup")));
    const take = Math.min(amount, lot?.valueMinor ?? 0);
    const done = lot && take > 0 ? await db.update(S.walletLots).set({ remainingMinor: sql`${S.walletLots.remainingMinor} - ${take}` }).where(and(eq(S.walletLots.id, lot.id), gte(S.walletLots.remainingMinor, take))).returning({ id: S.walletLots.id }) : [];
    if (!done.length) return "Part of these Grands is already spent, so this top-up can't be refunded for that amount. Refund what is left, or refund the purchases instead.";
    topupLot = lot!.id; topupTake = take;
    // Bonus Grands came with the bundle: a refund takes them back, so they must still be unspent.
    const [bl] = await db.select().from(S.walletLots).where(and(eq(S.walletLots.paymentId, r.pay.id), eq(S.walletLots.origin, "bonus")));
    if (bl && bl.remainingMinor > 0) {
      const got = await db.update(S.walletLots).set({ remainingMinor: 0 }).where(and(eq(S.walletLots.id, bl.id), eq(S.walletLots.remainingMinor, bl.valueMinor))).returning({ id: S.walletLots.id });
      if (!got.length) {
        await db.update(S.walletLots).set({ remainingMinor: sql`${S.walletLots.remainingMinor} + ${take}` }).where(eq(S.walletLots.id, lot!.id));
        return "The bonus Grands from this bundle are already partly spent, so the top-up can't be refunded here. Refund the purchases instead.";
      }
      bonusLot = bl;
    } else if (bl) {
      await db.update(S.walletLots).set({ remainingMinor: sql`${S.walletLots.remainingMinor} + ${take}` }).where(eq(S.walletLots.id, lot!.id));
      return "The bonus Grands from this bundle are already spent, so the top-up can't be refunded here. Refund the purchases instead.";
    }
    await db.insert(S.walletEntries).values({ userId: lot!.userId, lotId: lot!.id, paymentId: r.pay.id, kind: "topup_refund", amountMinor: -take, currency: r.pay.currency, memo: "Top-up refunded" });
  }
  try { await provider.refund(r.pay.providerRef, amount); } catch (e) {
    if (topupLot) { // the provider said no: the Grands go back
      const take = Math.min(amount, (await db.select({ v: S.walletLots.valueMinor }).from(S.walletLots).where(eq(S.walletLots.id, topupLot)))[0].v);
      await db.update(S.walletLots).set({ remainingMinor: sql`${S.walletLots.remainingMinor} + ${take}` }).where(eq(S.walletLots.id, topupLot));
      if (bonusLot) await db.update(S.walletLots).set({ remainingMinor: bonusLot.valueMinor }).where(eq(S.walletLots.id, bonusLot.id));
      await db.insert(S.walletEntries).values({ userId: r.pay.beneficiaryId ?? r.pay.userId, lotId: topupLot, paymentId: r.pay.id, kind: "topup", amountMinor: take, currency: r.pay.currency, memo: "Top-up refund failed: Grands returned" });
    }
    return `The provider refused the refund: ${(e as Error).message}`;
  }
  if (topupLot) { // the money was owed to the fan as Grands, not GSN's: take it off what GSN owes
    const eid = randomUUID();
    await db.insert(S.billingLedger).values([
      { entryId: eid, paymentId: r.pay.id, account: "refunds", amountMinor: -topupTake, currency: r.pay.currency, memo: "Grands top-up refunded" },
      { entryId: eid, paymentId: r.pay.id, account: "wallet_liability", amountMinor: topupTake, currency: r.pay.currency, memo: "Grands top-up refunded" },
    ]);
    if (bonusLot) {
      const bid = randomUUID();
      await db.insert(S.walletEntries).values({ userId: bonusLot.userId, lotId: bonusLot.id, paymentId: r.pay.id, kind: "bonus_reversed", amountMinor: -bonusLot.valueMinor, currency: r.pay.currency, memo: "Bonus Grands taken back with the refund" });
      await db.insert(S.billingLedger).values([
        { entryId: bid, paymentId: r.pay.id, account: "wallet_liability", amountMinor: bonusLot.valueMinor, currency: r.pay.currency, memo: "Bonus Grands reversed" },
        { entryId: bid, paymentId: r.pay.id, account: "wallet_bonus", amountMinor: -bonusLot.valueMinor, currency: r.pay.currency, memo: "Bonus Grands reversed" },
      ]);
    }
  }
  const full = already[0].n + amount >= r.pay.amountMinor;
  await db.transaction(async (tx) => {
    await tx.update(S.billingRefunds).set({ status: "completed", amountMinor: amount, decidedBy: adminId, decidedAt: new Date() }).where(eq(S.billingRefunds.id, refundId));
    await tx.update(S.billingPayments).set({ status: full ? "refunded" : "partially_refunded" }).where(eq(S.billingPayments.id, r.pay.id));
    const entryId = randomUUID();
    await tx.insert(S.billingLedger).values((r.pay.purpose === "access_fund" ? giftRefundLines(amount) : ledgerLines("refund", amount)).map((l) => ({ ...l, entryId, paymentId: r.pay.id, currency: r.pay.currency, memo: `Refund ${r.pay.receiptNo ?? ""}` })));
    // A fully refunded booking is off: the player is told below and it no longer counts as booked.
    if (full && r.pay.sourceType === "experience_booking" && r.pay.sourceId) await tx.update(S.experienceBookings).set({ status: "cancelled" }).where(and(eq(S.experienceBookings.id, r.pay.sourceId), inArray(S.experienceBookings.status, ["paid", "accepted"])));
    if (full && r.pay.sourceType === "org_ticket_order" && r.pay.sourceId) {
      await tx.update(S.orgTicketOrders).set({ status: "refunded" }).where(eq(S.orgTicketOrders.id, r.pay.sourceId));
      await tx.update(S.tickets).set({ status: "void" }).where(and(eq(S.tickets.orgOrderId, r.pay.sourceId), eq(S.tickets.status, "valid")));
    }
    // A fully refunded pay-per-view purchase no longer unlocks the video.
    if (full && r.pay.sourceType === "video_pass" && r.pay.sourceId) await tx.update(S.videoPasses).set({ status: "refunded" }).where(eq(S.videoPasses.id, r.pay.sourceId));
    if (full && r.pay.sourceType === "video_purchase" && r.pay.sourceId) await tx.update(S.videoPurchases).set({ status: "refunded" }).where(eq(S.videoPurchases.id, r.pay.sourceId));
    if (full && r.pay.sourceType === "market_order" && r.pay.sourceId) {
      // Refunded before it was sent: the item goes back on sale. Once sent, it stays sold.
      const [mo] = await tx.update(S.marketOrders).set({ status: "refunded" }).where(eq(S.marketOrders.id, r.pay.sourceId)).returning();
      if (mo && !mo.shippedAt) await tx.update(S.marketListings).set({ status: "active" }).where(and(eq(S.marketListings.id, mo.listingId), eq(S.marketListings.status, "sold")));
    }
    if (full && r.pay.sourceType === "commission" && r.pay.sourceId) await tx.update(S.commissions).set({ status: "pending", paidAt: null, payoutPaymentId: null }).where(eq(S.commissions.id, r.pay.sourceId));
    if (r.pay.sourceType === "shop_order" && r.pay.sourceId) {
      // Any refund cancels a commission still in its window; a full one cancels the order.
      await tx.update(S.commissions).set({ status: "cancelled" }).where(and(eq(S.commissions.orderId, r.pay.sourceId), inArray(S.commissions.status, ["pending", "approved"])));
      if (full) await tx.update(S.orders).set({ status: "cancelled" }).where(eq(S.orders.id, r.pay.sourceId));
    }
    if (full && r.pay.subscriptionId) await tx.update(S.billingSubscriptions).set({ status: "expired", currentPeriodEnd: new Date() }).where(eq(S.billingSubscriptions.id, r.pay.subscriptionId));
    await audit(adminId, "refund.complete", `payment:${r.pay.id}`, { amount, full }, tx);
  });
  if (full && r.pay.sourceType === "shop_order" && r.pay.sourceId) { const { voidTickets } = await import("@/lib/tickets-data"); await voidTickets(r.pay.sourceId); }
  if (full && r.pay.subscriptionId) {
    const [s] = await db.select().from(S.billingSubscriptions).where(eq(S.billingSubscriptions.id, r.pay.subscriptionId));
    if (s?.subjectType === "club") await syncClubPlan(s.subjectId);
  }
  await notifyUser(r.pay.userId, { kind: "billing", title: `Refund sent: ${formatMoney(amount, r.pay.currency)}`, body: full && r.pay.subscriptionId ? "Your plan has ended." : undefined, href: "/billing" });
  if (full && r.pay.sourceType === "experience_booking" && r.pay.sourceId) {
    const [b] = await db.select({ u: S.players.userId }).from(S.experienceBookings).innerJoin(S.players, eq(S.players.id, S.experienceBookings.playerId)).where(eq(S.experienceBookings.id, r.pay.sourceId));
    if (b?.u) await notifyUser(b.u, { kind: "market", title: "A booking was refunded and cancelled", body: r.pay.description, href: "/player/experiences" });
  }
  return null;
}

/** An administrator gives a plan without payment, for a fixed time. */
export async function grantComplimentary(adminId: string, subject: { type: "user" | "club"; id: string; userId: string }, planCode: string, months: number) {
  const db = await getDb();
  const [plan] = await db.select().from(S.billingPlans).where(eq(S.billingPlans.code, planCode));
  if (!plan) return "Unknown plan.";
  const end = addInterval(new Date(), "month");
  end.setUTCMonth(end.getUTCMonth() + months - 1);
  await db.insert(S.billingSubscriptions).values({ subjectType: subject.type, subjectId: subject.id, userId: subject.userId, planId: plan.id, status: "active", complimentary: true, currentPeriodStart: new Date(), currentPeriodEnd: end });
  await audit(adminId, "subscription.grant", `${subject.type}:${subject.id}`, { plan: planCode, months });
  if (subject.type === "club") await syncClubPlan(subject.id);
  return null;
}

/** Remind people a week before their plan ends. Mobile money cannot be charged again automatically, so renewing is a new payment. */
export async function remindRenewals() {
  const db = await getDb();
  const soon = new Date(Date.now() + 7 * 86400000);
  const due = await db.update(S.billingSubscriptions).set({ renewalRemindedAt: new Date() })
    .where(and(eq(S.billingSubscriptions.status, "active"), eq(S.billingSubscriptions.complimentary, false), lt(S.billingSubscriptions.currentPeriodEnd, soon), gt(S.billingSubscriptions.currentPeriodEnd, new Date()), isNull(S.billingSubscriptions.renewalRemindedAt)))
    .returning();
  for (const s of due) await notifyUser(s.userId, { kind: "billing", title: "Your plan ends soon", body: `Renew before ${s.currentPeriodEnd!.toISOString().slice(0, 10)} to keep your paid features.`, href: "/billing" });
  return due.length;
}

/** The buyer's country: what they chose on the form, else the visitor's region. Empty when unknown: no country is assumed. */
export async function buyerCountry(chosen: string | string[] | undefined) {
  if (typeof chosen === "string") return /^[A-Z]{2}$/.test(chosen) ? chosen : "";
  const { visitorRegion } = await import("@/lib/region");
  return (await visitorRegion()).country;
}
