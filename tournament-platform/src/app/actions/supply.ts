"use server";

/**
 * Club needs and supplier quotes. Every rule is checked here from the database: the browser never decides who may act
 * or what state a quote is in. No money moves: the club and the supplier agree payment directly.
 */
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { parseMajor, formatMoney } from "@/lib/billing/rules";
import { clubForUser } from "@/lib/club-studio";
import { rawValues } from "@/lib/form";
import { notifyUser } from "@/lib/notify";
import { tooMany } from "@/lib/rate";
import { MAX_REQUESTS_PER_NEED, moveQuote, needLabel, needSchema, NEED_STATUS, quoteSchema, requestSchema, type QuoteAction } from "@/lib/supply";
import type { FormState } from "./auth";

const UUID = /^[0-9a-f-]{36}$/;
const fail = (error: string, fd?: FormData): FormState => ({ error, values: fd ? rawValues(fd) : undefined });
const saved = (): FormState => ({ values: { saved: String(Date.now()) } });

async function club() {
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  return ctx && !ctx.club.suspended ? { user: user!, club: ctx.club } : null;
}

const touch = (needId?: string) => { revalidatePath("/dashboard/needs"); if (needId) revalidatePath(`/dashboard/needs/${needId}`); revalidatePath("/me/quotes"); revalidatePath("/dashboard"); };

export async function saveNeed(_p: FormState, fd: FormData): Promise<FormState> {
  const c = await club();
  if (!c) return fail("Only the club owner or a club admin can post needs.");
  const parsed = needSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail(parsed.error.issues[0].message, fd);
  const d = parsed.data;
  let budget: number | null = null;
  if (d.budget) {
    budget = parseMajor(d.budget, d.currency);
    if (budget == null) return fail(`Enter the budget in ${d.currency}, for example 2500, or leave it empty.`, fd);
  }
  if (d.neededBy && d.neededBy < new Date().toISOString().slice(0, 10)) return fail("The date has already passed.", fd);
  if (await tooMany(`need:${c.club.id}`, 20, 864e5)) return fail("You have posted a lot of needs today. Please try again tomorrow.", fd);
  const [n] = await (await getDb()).insert(S.clubNeeds).values({
    clubId: c.club.id, kind: d.kind, title: d.title, detail: d.detail, budgetMinor: budget, currency: d.currency,
    neededBy: d.neededBy || null, city: d.city || null, country: d.country || null, onBoard: fd.get("onBoard") === "on", createdBy: c.user.id,
  }).returning({ id: S.clubNeeds.id });
  touch();
  redirect(`/dashboard/needs/${n.id}`);
}

export async function setNeedStatus(needId: string, status: string): Promise<FormState> {
  const c = await club();
  if (!c || !UUID.test(needId)) return fail("Only the club owner or a club admin can change this.");
  if (!(status in NEED_STATUS)) return fail("Choose a status.");
  const db = await getDb();
  const done = await db.update(S.clubNeeds).set({ status }).where(and(eq(S.clubNeeds.id, needId), eq(S.clubNeeds.clubId, c.club.id))).returning({ id: S.clubNeeds.id });
  if (!done.length) return fail("This need was not found.");
  if (status !== "open") { // requests still waiting on the supplier are withdrawn so nobody prices a closed need
    await db.update(S.quoteRequests).set({ status: "withdrawn", decidedAt: new Date() }).where(and(eq(S.quoteRequests.needId, needId), eq(S.quoteRequests.status, "sent")));
  }
  touch(needId);
  return saved();
}

export async function requestQuote(needId: string, listingId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const c = await club();
  if (!c) return fail("Only the club owner or a club admin can ask for quotes.");
  if (!UUID.test(needId) || !UUID.test(listingId)) return fail("Choose a need.");
  const parsed = requestSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail(parsed.error.issues[0].message, fd);
  const db = await getDb();
  const [need] = await db.select().from(S.clubNeeds).where(and(eq(S.clubNeeds.id, needId), eq(S.clubNeeds.clubId, c.club.id)));
  if (!need) return fail("Choose one of your club's needs.");
  if (need.status !== "open") return fail("This need is no longer open.");
  const [l] = await db.select().from(S.marketListings).where(eq(S.marketListings.id, listingId));
  if (!l || l.hidden || l.status !== "active") return fail("This listing is no longer available.");
  if (l.sellerId === c.user.id || l.sellerId === c.club.ownerId) return fail("This is your own listing.");
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(S.quoteRequests).where(eq(S.quoteRequests.needId, needId));
  if (n >= MAX_REQUESTS_PER_NEED) return fail(`You have asked ${MAX_REQUESTS_PER_NEED} suppliers for this need. Wait for their prices before asking more.`);
  if (await tooMany(`quote:${c.club.id}`, 30, 864e5)) return fail("You have asked for a lot of quotes today. Please try again tomorrow.", fd);
  const added = await db.insert(S.quoteRequests).values({ needId, supplierId: l.sellerId, listingId, message: parsed.data.message || null, requestedBy: c.user.id })
    .onConflictDoNothing().returning({ id: S.quoteRequests.id });
  if (!added.length) return fail("You already asked this supplier for this need.");
  await notifyUser(l.sellerId, { kind: "market", title: `${c.club.name} asked you for a quote`, body: `${needLabel(need.kind)}: ${need.title}`, href: "/me/quotes" });
  touch(needId); revalidatePath(`/market/${listingId}`);
  return saved();
}

async function supplierRequest(requestId: string) {
  const user = await getUser();
  if (!user || !UUID.test(requestId)) return null;
  const db = await getDb();
  const [r] = await db.select({ q: S.quoteRequests, need: S.clubNeeds }).from(S.quoteRequests).innerJoin(S.clubNeeds, eq(S.clubNeeds.id, S.quoteRequests.needId))
    .where(and(eq(S.quoteRequests.id, requestId), eq(S.quoteRequests.supplierId, user.id)));
  return r ? { user, ...r } : null;
}

async function notifyClub(clubId: string, title: string, body: string, href: string) {
  const db = await getDb();
  const [c] = await db.select({ ownerId: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.id, clubId));
  const admins = await db.select({ id: S.clubStaff.userId }).from(S.clubStaff).where(and(eq(S.clubStaff.clubId, clubId), eq(S.clubStaff.role, "admin")));
  for (const id of new Set([c?.ownerId, ...admins.map((a) => a.id)].filter(Boolean) as string[])) await notifyUser(id, { kind: "market", title, body, href });
}

export async function sendQuote(requestId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const r = await supplierRequest(requestId);
  if (!r) return fail("Only the supplier who was asked can answer.");
  const parsed = quoteSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail(parsed.error.issues[0].message, fd);
  const m = moveQuote(r.q, "quote", "supplier");
  if ("error" in m) return fail(m.error);
  const d = parsed.data;
  const price = parseMajor(d.price, d.currency);
  if (price == null) return fail(`Enter the price in ${d.currency}, for example 1200.`, fd);
  const validUntil = new Date(Date.now() + d.validDays * 864e5).toISOString().slice(0, 10);
  const db = await getDb();
  const done = await db.update(S.quoteRequests).set({ status: m.to, priceMinor: price, currency: d.currency, note: d.note, validUntil, respondedAt: new Date() })
    .where(and(eq(S.quoteRequests.id, requestId), eq(S.quoteRequests.status, "sent"))).returning({ id: S.quoteRequests.id });
  if (!done.length) return fail("This request changed. Refresh the page.");
  await notifyClub(r.need.clubId, `New price for "${r.need.title}"`, `${formatMoney(price, d.currency)}, valid until ${validUntil}`, `/dashboard/needs/${r.need.id}`);
  touch(r.need.id);
  return saved();
}

export async function declineQuote(requestId: string): Promise<FormState> {
  const r = await supplierRequest(requestId);
  if (!r) return fail("Only the supplier who was asked can answer.");
  const m = moveQuote(r.q, "decline", "supplier");
  if ("error" in m) return fail(m.error);
  await (await getDb()).update(S.quoteRequests).set({ status: m.to, respondedAt: new Date() }).where(and(eq(S.quoteRequests.id, requestId), eq(S.quoteRequests.status, "sent")));
  await notifyClub(r.need.clubId, `A supplier can't quote for "${r.need.title}"`, "Ask another supplier from the need page.", `/dashboard/needs/${r.need.id}`);
  touch(r.need.id);
  return saved();
}

export async function decideQuote(requestId: string, action: "accept" | "reject" | "withdraw"): Promise<FormState> {
  const c = await club();
  if (!c || !UUID.test(requestId)) return fail("Only the club owner or a club admin can do this.");
  if (!["accept", "reject", "withdraw"].includes(action)) return fail("Unknown action.");
  const db = await getDb();
  const [r] = await db.select({ q: S.quoteRequests, need: S.clubNeeds }).from(S.quoteRequests).innerJoin(S.clubNeeds, eq(S.clubNeeds.id, S.quoteRequests.needId))
    .where(and(eq(S.quoteRequests.id, requestId), eq(S.clubNeeds.clubId, c.club.id)));
  if (!r) return fail("This quote was not found.");
  const m = moveQuote(r.q, action as QuoteAction, "club");
  if ("error" in m) return fail(m.error);
  const done = await db.update(S.quoteRequests).set({ status: m.to, decidedAt: new Date() })
    .where(and(eq(S.quoteRequests.id, requestId), eq(S.quoteRequests.status, r.q.status))).returning({ id: S.quoteRequests.id });
  if (!done.length) return fail("This quote changed. Refresh the page.");
  if (action === "accept" && r.q.priceMinor) { // the accepted price becomes a purchase order, paid and tracked on GSN
    const [l] = r.q.listingId ? await db.select({ kind: S.marketListings.kind }).from(S.marketListings).where(eq(S.marketListings.id, r.q.listingId)) : [];
    const [po] = await db.insert(S.purchaseOrders).values({ quoteRequestId: r.q.id, needId: r.need.id, clubId: c.club.id, supplierId: r.q.supplierId, listingKind: l?.kind ?? null,
      title: r.need.title, currency: r.q.currency ?? r.need.currency, totalMinor: r.q.priceMinor, createdBy: c.user.id }).onConflictDoNothing().returning({ id: S.purchaseOrders.id });
    if (po) {
      await db.insert(S.poLines).values({ poId: po.id, description: r.q.note ? `${r.need.title}: ${r.q.note}`.slice(0, 500) : r.need.title, quantity: 1, unitMinor: r.q.priceMinor });
      await db.insert(S.poEvents).values({ poId: po.id, actorId: c.user.id, kind: "issued" });
      await notifyUser(r.q.supplierId, { kind: "market", title: `${c.club.name} sent you a purchase order`, body: `${r.need.title}: ${formatMoney(r.q.priceMinor, r.q.currency ?? r.need.currency)}`, href: `/po/${po.id}` });
      touch(r.need.id);
      redirect(`/po/${po.id}`);
    }
  }
  const words = { accept: `${c.club.name} accepted your price`, reject: `${c.club.name} went with another supplier`, withdraw: `${c.club.name} withdrew a quote request` }[action];
  await notifyUser(r.q.supplierId, { kind: "market", title: words, body: r.need.title, href: "/me/quotes" });
  touch(r.need.id);
  return saved();
}

/** "Ask for a quote" on a listing page: the club picks which of its open needs the quote is for. */
export async function requestQuoteForListing(listingId: string, p: FormState, fd: FormData): Promise<FormState> {
  return requestQuote(String(fd.get("needId") ?? ""), listingId, p, fd);
}

/** Show or hide a need on the public demand board (never with the club's name). */
export async function setNeedOnBoard(needId: string, onBoard: boolean): Promise<FormState> {
  const c = await club();
  if (!c || !UUID.test(needId)) return fail("Only the club owner or a club admin can change this.");
  await (await getDb()).update(S.clubNeeds).set({ onBoard }).where(and(eq(S.clubNeeds.id, needId), eq(S.clubNeeds.clubId, c.club.id)));
  touch(needId); revalidatePath("/demand");
  return saved();
}
