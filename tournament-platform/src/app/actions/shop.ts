"use server";
/**
 * Club shop checkout through GSN, promo codes and player referral links. A shop order is paid through the central
 * payment engine (owner: the buyer; beneficiary: the club). Nothing is paid until the provider confirms it.
 */
import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { isAdminEmail } from "@/lib/admin";
import { getUser } from "@/lib/auth";
import { audit, buyerCountry, createPayment } from "@/lib/billing/server";
import { providersFor, providersWithWallet } from "@/lib/billing/providers";
import { parseMajor } from "@/lib/billing/rules";
import { requireClub } from "@/lib/guard";
import { notifyUser } from "@/lib/notify";
import { tooMany } from "@/lib/rate";
import { commissionRateProblem, normCode, ORDER_PURPOSE, promoShapeProblem } from "@/lib/shop-checkout";
import type { FormState } from "./auth";

const saved = (): FormState => ({ values: { saved: String(Date.now()) } });
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const keep = (fd: FormData) => Object.fromEntries([...fd].map(([k, v]) => [k, String(v)]));

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

/** The buyer pays a requested order through GSN. Signed-in only, so the payment and receipt have an owner. */
export async function payShopOrder(orderId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in to pay online." };
  if (!/^[0-9a-f-]{36}$/.test(orderId)) return { error: "Order not found." };
  const db = await getDb();
  const [r] = await db.select({ o: S.orders, club: S.clubs }).from(S.orders).innerJoin(S.clubs, eq(S.clubs.id, S.orders.clubId)).where(eq(S.orders.id, orderId));
  if (!r) return { error: "Order not found." };
  const o = r.o;
  if (o.status !== "requested") return { error: "This order is already paid or closed." };
  if (o.userId && o.userId !== user.id) return { error: "This order belongs to another account." };
  if (!o.userId && o.buyerEmail !== user.email.toLowerCase()) return { error: `Sign in as ${o.buyerEmail} to pay this order.` };
  const open = await db.select({ id: S.billingPayments.id, at: S.billingPayments.createdAt }).from(S.billingPayments)
    .where(and(eq(S.billingPayments.sourceType, "shop_order"), eq(S.billingPayments.sourceId, o.id), eq(S.billingPayments.status, "pending")));
  if (open.some((p) => Date.now() - p.at.getTime() < 30 * 6e4)) return { error: "A payment for this order is already waiting for the provider. Try again in a few minutes." };
  if (await tooMany(`checkout:${user.id}`, 20, 36e5)) return { error: "Too many attempts. Please wait a few minutes." };
  const country = await buyerCountry(str(fd, "country") || undefined);
  const provider = o.amountCents === 0 ? null : (await providersWithWallet(country || null, o.currency, { includeSandbox: isAdminEmail(user.email) })).find((p) => p.id === fd.get("provider"));
  if (o.amountCents > 0 && !provider) return { error: "Choose a way to pay that works for this currency." };
  if (!o.userId) await db.update(S.orders).set({ userId: user.id }).where(eq(S.orders.id, o.id));
  const res = await createPayment({ purpose: ORDER_PURPOSE[o.kind as keyof typeof ORDER_PURPOSE] ?? "merchandise", userId: user.id, email: user.email,
    owner: { type: "user", id: user.id }, beneficiary: { type: "club", id: o.clubId }, source: { type: "shop_order", id: o.id },
    amountMinor: o.amountCents, discountMinor: o.discountCents, currency: o.currency, description: `${r.club.name}: ${o.itemName}${o.quantity > 1 ? ` x${o.quantity}` : ""}`,
    provider: provider ?? null, baseUrl: await origin(), auditData: { order: o.id } });
  if ("error" in res) return { error: res.error };
  redirect(res.redirect);
}

export async function savePromo(_p: FormState, fd: FormData): Promise<FormState> {
  const club = await requireClub();
  const code = normCode(str(fd, "code"));
  const pctRaw = str(fd, "percentOff"), amtRaw = str(fd, "amountOff");
  const d = { code, percentOff: pctRaw ? Number(pctRaw) : null, amountOffMinor: amtRaw ? parseMajor(amtRaw, club.currency) : null, startsOn: str(fd, "startsOn"), endsOn: str(fd, "endsOn") };
  if (amtRaw && d.amountOffMinor == null) return { error: `Enter the amount off in ${club.currency}, for example 5.`, values: keep(fd) };
  const p = promoShapeProblem(d); if (p) return { error: p, values: keep(fd) };
  const appliesTo = ["all", "product", "ticket"].includes(str(fd, "appliesTo")) ? str(fd, "appliesTo") : "all";
  const max = str(fd, "maxUses") ? Number(str(fd, "maxUses")) : null;
  if (max != null && (!Number.isInteger(max) || max < 1)) return { error: "Leave the limit empty or enter a whole number.", values: keep(fd) };
  const added = await (await getDb()).insert(S.promoCodes).values({ clubId: club.id, code, percentOff: d.percentOff, amountOffMinor: d.amountOffMinor, appliesTo, maxUses: max, startsOn: d.startsOn || null, endsOn: d.endsOn || null })
    .onConflictDoNothing().returning({ id: S.promoCodes.id });
  if (!added.length) return { error: "You already have a code with that name.", values: keep(fd) };
  revalidatePath("/dashboard/shop-codes");
  return saved();
}

export async function setPromoActive(id: string, active: boolean): Promise<FormState | void> {
  const club = await requireClub();
  await (await getDb()).update(S.promoCodes).set({ active }).where(and(eq(S.promoCodes.id, id), eq(S.promoCodes.clubId, club.id)));
  revalidatePath("/dashboard/shop-codes");
}

/** A referral link for one of the club's players, with the commission the club pays on sales through it. */
export async function saveReferral(_p: FormState, fd: FormData): Promise<FormState> {
  const club = await requireClub();
  const db = await getDb();
  const [pl] = await db.select().from(S.players).where(and(eq(S.players.id, str(fd, "playerId")), eq(S.players.clubId, club.id)));
  if (!pl) return { error: "Choose one of your players." };
  const pct = Number(str(fd, "percent"));
  const bp = Math.round(pct * 100);
  const p = commissionRateProblem(bp); if (p) return { error: p, values: keep(fd) };
  const code = randomBytes(8).toString("hex").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  const done = await db.insert(S.referralLinks).values({ code, clubId: club.id, playerId: pl.id, commissionBp: bp })
    .onConflictDoUpdate({ target: [S.referralLinks.clubId, S.referralLinks.playerId], set: { commissionBp: bp, active: true } }).returning({ code: S.referralLinks.code });
  await audit(club.ownerId, "referral.saved", `player:${pl.id}`, { bp });
  if (pl.userId) await notifyUser(pl.userId, { kind: "billing", title: `${club.name} gave you a shop link`, body: `You earn ${pct}% on what fans pay through it.`, href: "/player/earnings" });
  revalidatePath("/dashboard/shop-codes");
  return { values: { saved: done[0].code } };
}

export async function setReferralActive(id: string, active: boolean): Promise<FormState | void> {
  const club = await requireClub();
  await (await getDb()).update(S.referralLinks).set({ active }).where(and(eq(S.referralLinks.id, id), eq(S.referralLinks.clubId, club.id)));
  revalidatePath("/dashboard/shop-codes");
}

/** The club records that it paid an approved commission to the player (outside GSN's ledger). */
export async function markCommissionPaid(id: string): Promise<FormState | void> {
  const club = await requireClub();
  const db = await getDb();
  const [c] = await db.select().from(S.commissions).where(and(eq(S.commissions.id, id), eq(S.commissions.clubId, club.id)));
  if (!c) return { error: "Commission not found." };
  if (c.status !== "pending" || new Date() < c.holdUntil) return { error: "Only an approved commission (refund window passed) can be marked paid." };
  await db.update(S.commissions).set({ status: "paid", paidAt: new Date() }).where(and(eq(S.commissions.id, id), eq(S.commissions.status, "pending")));
  await audit(club.ownerId, "commission.paid", `commission:${id}`, { amount: c.amountMinor });
  const [pl] = await db.select({ u: S.players.userId }).from(S.players).where(eq(S.players.id, c.playerId));
  if (pl?.u) await notifyUser(pl.u, { kind: "billing", title: `${club.name} paid your commission`, href: "/player/earnings" });
  revalidatePath("/dashboard/shop-codes");
}

/** The club pays an approved commission to the player through GSN. It counts as paid once the provider confirms. */
export async function payCommission(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  const club = await requireClub();
  const user = (await getUser())!;
  const db = await getDb();
  const [c] = await db.select().from(S.commissions).where(and(eq(S.commissions.id, id), eq(S.commissions.clubId, club.id)));
  if (!c) return { error: "Commission not found." };
  if (c.status !== "pending" || new Date() < c.holdUntil) return { error: "Only an approved commission (refund window passed) can be paid." };
  const open = await db.select({ at: S.billingPayments.createdAt }).from(S.billingPayments)
    .where(and(eq(S.billingPayments.sourceType, "commission"), eq(S.billingPayments.sourceId, c.id), eq(S.billingPayments.status, "pending")));
  if (open.some((p) => Date.now() - p.at.getTime() < 30 * 6e4)) return { error: "A payment for this commission is already waiting for the provider." };
  const country = await buyerCountry(str(fd, "country") || undefined);
  const provider = (await providersFor(country || null, c.currency, { includeSandbox: isAdminEmail(user.email) })).find((p) => p.id === fd.get("provider"));
  if (!provider) return { error: "Choose a way to pay that works for this currency." };
  const res = await createPayment({ purpose: "commission", userId: user.id, email: user.email, owner: { type: "club", id: club.id }, beneficiary: { type: "player", id: c.playerId },
    source: { type: "commission", id: c.id }, amountMinor: c.amountMinor, currency: c.currency, description: "Referral commission", provider, baseUrl: await origin(), auditData: { commission: c.id } });
  if ("error" in res) return { error: res.error };
  redirect(res.redirect);
}
