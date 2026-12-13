"use server";
/**
 * Purchase orders: what happens after a club accepts a supplier's price. Paid through the central payment engine
 * (purpose equipment or marketplace, beneficiary the supplier), delivered by the supplier, confirmed by the club.
 */
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { isAdminEmail } from "@/lib/admin";
import { audit, buyerCountry, createPayment } from "@/lib/billing/server";
import { providersFor } from "@/lib/billing/providers";
import { formatMoney, parseMajor } from "@/lib/billing/rules";
import { termsHash } from "@/lib/commerce";
import { notifyUser } from "@/lib/notify";
import { canMovePo, cancelProblem, poPurpose, PO_STATUS, ratingProblem, supplyAgreementProblem, supplyTerms, type PoStatus } from "@/lib/procurement";
import { poFor, poMoneyOf } from "@/lib/procurement-data";
import { tooMany } from "@/lib/rate";
import { instalmentProblem } from "@/lib/sponsorship-money";
import type { FormState } from "./auth";

const saved = (): FormState => ({ values: { saved: String(Date.now()) } });
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

async function clubPeople(clubId: string) {
  const db = await getDb();
  const [c] = await db.select({ ownerId: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.id, clubId));
  const admins = await db.select({ id: S.clubStaff.userId }).from(S.clubStaff).where(and(eq(S.clubStaff.clubId, clubId), eq(S.clubStaff.role, "admin")));
  return [...new Set([c?.ownerId, ...admins.map((a) => a.id)].filter(Boolean) as string[])];
}

async function tellOtherSide(ctx: NonNullable<Awaited<ReturnType<typeof poFor>>>, title: string, body?: string) {
  const ids = ctx.side === "club" ? [ctx.po.supplierId] : await clubPeople(ctx.po.clubId);
  for (const id of ids) await notifyUser(id, { kind: "market", title, body, href: `/po/${ctx.po.id}` });
}

const touch = (id: string) => { revalidatePath(`/po/${id}`); revalidatePath("/dashboard/purchase-orders"); revalidatePath("/me/purchase-orders"); };

/** The club pays the supplier through GSN, all at once or in parts. Counts only once the provider confirms it. */
export async function payPo(poId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await poFor(poId);
  if (!ctx || ctx.side !== "club") return { error: "Only the club can pay this order." };
  const po = ctx.po;
  if (po.status === "cancelled") return { error: "This order was cancelled." };
  if (po.paidOutside) return { error: "The supplier recorded this order as paid directly." };
  const amount = parseMajor(str(fd, "amount"), po.currency);
  if (amount === null) return { error: "Enter an amount to pay, for example 1500 or 1500.50." };
  const m = await poMoneyOf(po);
  const problem = instalmentProblem(amount, m.outstanding); if (problem) return { error: problem.replace("sponsorship", "order") };
  if (await tooMany(`checkout:${ctx.user.id}`, 20, 36e5)) return { error: "Too many attempts. Please wait a few minutes." };
  const country = await buyerCountry(str(fd, "country") || undefined);
  const provider = (await providersFor(country || null, po.currency, { includeSandbox: isAdminEmail(ctx.user.email) })).find((p) => p.id === fd.get("provider"));
  if (!provider) return { error: "Choose a way to pay that works for this currency." };
  const res = await createPayment({ purpose: poPurpose(po.listingKind), userId: ctx.user.id, email: ctx.user.email, owner: { type: "club", id: po.clubId },
    beneficiary: { type: "seller", id: po.supplierId }, source: { type: "purchase_order", id: po.id }, amountMinor: amount, currency: po.currency,
    description: `Purchase order: ${po.title}`, provider, baseUrl: await origin(), auditData: { po: po.id, outstandingBefore: m.outstanding } });
  if ("error" in res) return { error: res.error };
  redirect(res.redirect);
}

export async function movePo(poId: string, to: PoStatus, _p?: FormState, fd?: FormData): Promise<FormState> {
  const ctx = await poFor(poId);
  if (!ctx) return { error: "You can't change this order." };
  const po = ctx.po;
  if (!canMovePo(po.status, to, ctx.side)) return { error: "That isn't possible now. Refresh to see the latest state." };
  if (to === "cancelled") { const m = await poMoneyOf(po); const p = cancelProblem(m.paid, m.pending); if (p) return { error: p }; }
  const note = fd ? str(fd, "note").slice(0, 1000) : "";
  if (to === "disputed" && note.length < 5) return { error: "Say what is wrong so the supplier can fix it." };
  const now = new Date();
  const db = await getDb();
  const done = await db.update(S.purchaseOrders).set({ status: to, ...(to === "dispatched" ? { dispatchedAt: now } : to === "delivered" ? { deliveredAt: now } : to === "received" ? { receivedAt: now } : {}) })
    .where(and(eq(S.purchaseOrders.id, poId), eq(S.purchaseOrders.status, po.status))).returning({ id: S.purchaseOrders.id });
  if (!done.length) return { error: "Someone else changed this just now. Refresh." };
  await db.insert(S.poEvents).values({ poId, actorId: ctx.user.id, kind: to, note: note || null });
  await audit(ctx.user.id, `po.${to}`, `po:${poId}`, { from: po.status });
  await tellOtherSide(ctx, `"${po.title}": ${PO_STATUS[to]}`, note || undefined);
  touch(poId);
  return saved();
}

/** The supplier records that the club paid outside GSN. Shown as such and never counted as a GSN payment. */
export async function markPaidOutside(poId: string): Promise<FormState> {
  const ctx = await poFor(poId);
  if (!ctx || ctx.side !== "supplier") return { error: "Only the supplier can record a direct payment." };
  const m = await poMoneyOf(ctx.po);
  if (m.paid > 0 || m.pending > 0) return { error: "Part of this order is paid through GSN already." };
  const db = await getDb();
  await db.update(S.purchaseOrders).set({ paidOutside: true }).where(eq(S.purchaseOrders.id, poId));
  await db.insert(S.poEvents).values({ poId, actorId: ctx.user.id, kind: "paid_outside" });
  await audit(ctx.user.id, "po.paid_outside", `po:${poId}`, {});
  await tellOtherSide(ctx, `"${ctx.po.title}" recorded as paid directly`, "The supplier says you paid outside GSN.");
  touch(poId);
  return saved();
}

export async function ratePo(poId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await poFor(poId);
  if (!ctx || ctx.side !== "club") return { error: "Only the club can rate the supplier." };
  const stars = Number(str(fd, "rating"));
  const p = ratingProblem(stars, ctx.po.status); if (p) return { error: p };
  const db = await getDb();
  await db.update(S.purchaseOrders).set({ rating: stars, ratingNote: str(fd, "ratingNote").slice(0, 1000) || null, ratedAt: new Date() }).where(eq(S.purchaseOrders.id, poId));
  await db.insert(S.poEvents).values({ poId, actorId: ctx.user.id, kind: "rated", note: `${stars} of 5` });
  touch(poId);
  return saved();
}

/** From a purchase order, the club proposes an ongoing supply agreement. Both sides accept it on the agreement page. */
export async function proposeSupplyAgreement(poId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await poFor(poId);
  if (!ctx || ctx.side !== "club") return { error: "Only the club can propose a supply agreement." };
  if (ctx.po.agreementId) redirect(`/agreements/${ctx.po.agreementId}`);
  const d = { startsOn: str(fd, "startsOn"), endsOn: str(fd, "endsOn"), exclusive: fd.get("exclusive") === "on", scope: str(fd, "scope").slice(0, 200) };
  const problem = supplyAgreementProblem(d, new Date().toISOString().slice(0, 10)); if (problem) return { error: problem, values: Object.fromEntries([...fd].map(([k, v]) => [k, String(v)])) };
  const value = parseMajor(str(fd, "value"), ctx.po.currency);
  const terms = supplyTerms({ club: ctx.clubName, supplier: ctx.supplierEmail, title: str(fd, "title").slice(0, 200) || ctx.po.title, value: value ? formatMoney(value, ctx.po.currency) : "per purchase order",
    ...d, extra: str(fd, "extra").slice(0, 2000) });
  const db = await getDb();
  const [a] = await db.insert(S.agreements).values({ kind: "procurement", title: `Supply: ${ctx.po.title}`, partyAType: "club", partyAId: ctx.po.clubId, partyBType: "seller", partyBId: ctx.po.supplierId,
    valueMinor: value, currency: ctx.po.currency, startsOn: d.startsOn, endsOn: d.endsOn, terms, termsHash: termsHash(terms), sourceType: "purchase_order", sourceId: ctx.po.id }).returning({ id: S.agreements.id });
  await db.update(S.purchaseOrders).set({ agreementId: a.id }).where(eq(S.purchaseOrders.id, poId));
  await audit(ctx.user.id, "agreement.proposed", `agreement:${a.id}`, { po: poId, exclusive: d.exclusive });
  await notifyUser(ctx.po.supplierId, { kind: "market", title: `${ctx.clubName} proposed a supply agreement`, body: `${d.startsOn} to ${d.endsOn}`, href: `/agreements/${a.id}` });
  redirect(`/agreements/${a.id}`);
}
