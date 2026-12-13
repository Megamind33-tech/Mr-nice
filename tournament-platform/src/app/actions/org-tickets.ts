"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { tooMany } from "@/lib/rate";
import { orgFor } from "@/lib/org-data";
import { audit, buyerCountry, createPayment } from "@/lib/billing/server";
import { providersWithWallet } from "@/lib/billing/providers";
import { toCents } from "@/lib/site-data";
import { orderProblem, orderTotal, seatsLeft } from "@/lib/tickets";
import { seatsTaken } from "@/lib/tickets-data";
import type { FormState } from "./auth";

const vals = (fd: FormData) => Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

const eventSchema = z.object({
  title: z.string().trim().min(3, "Name the event.").max(120), venue: z.string().trim().min(2, "Say where it is.").max(160),
  startsAt: z.string().min(1, "Choose the date and time."), price: z.string().trim().regex(/^\d{1,6}(\.\d{1,2})?$/, "Enter a price, for example 50."),
  capacity: z.coerce.number().int().min(1, "At least 1 seat.").max(200000), edition: z.string().optional(),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Choose a currency."),
});

/** An association adds a ticketed event. Needs the right to run competitions. Prices are in the currency the association chooses (its country's by default). */
export async function createOrgEvent(slug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await orgFor(slug, "manage_competitions"); if (!ctx) return { error: "Your role cannot sell tickets." };
  const d = eventSchema.safeParse(vals(fd)); if (!d.success) return { error: d.error.issues[0].message };
  const startsAt = new Date(d.data.startsAt);
  if (Number.isNaN(startsAt.getTime()) || startsAt.getTime() < Date.now()) return { error: "Choose a date and time in the future." };
  const priceMinor = toCents(d.data.price); if (priceMinor <= 0) return { error: "Tickets need a price. Free events don't need tickets here." };
  const db = await getDb();
  let edition: string | null = null;
  if (d.data.edition) {
    const [e] = await db.select({ id: S.competitionSeasons.id }).from(S.competitionSeasons).innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
      .where(and(eq(S.competitionSeasons.id, d.data.edition), eq(S.competitions.organizationId, ctx.org.id)));
    if (!e) return { error: "Choose one of your own leagues or cups." };
    edition = e.id;
  }
  const [ev] = await db.insert(S.orgTicketEvents).values({ organizationId: ctx.org.id, competitionSeasonId: edition, title: d.data.title, venue: d.data.venue, startsAt, priceMinor, currency: d.data.currency, capacity: d.data.capacity }).returning();
  await audit(ctx.user.id, "org_tickets.event_create", `org_ticket_event:${ev.id}`, { price: priceMinor, capacity: d.data.capacity });
  revalidatePath(`/org/${slug}/tickets`);
  return {};
}

export async function setOrgEventSale(slug: string, id: string, on: boolean): Promise<FormState> {
  const ctx = await orgFor(slug, "manage_competitions"); if (!ctx) return { error: "Your role cannot sell tickets." };
  await (await getDb()).update(S.orgTicketEvents).set({ onSale: on }).where(and(eq(S.orgTicketEvents.id, id), eq(S.orgTicketEvents.organizationId, ctx.org.id)));
  revalidatePath(`/org/${slug}/tickets`); revalidatePath(`/tickets/${id}`);
  return {};
}

const buySchema = z.object({ qty: z.coerce.number().int(), provider: z.string().min(1, "Choose a way to pay."), country: z.string().optional() });

/**
 * A fan buys seats. The seats are held (under a lock, so two buyers cannot take the last seat) while the payment is
 * open; tickets are issued only when the provider confirms it.
 */
export async function buyOrgTickets(eventId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser(); if (!user) return { error: "Sign in first." };
  const d = buySchema.safeParse(vals(fd)); if (!d.success) return { error: d.error.issues[0].message };
  if (await tooMany(`checkout:${user.id}`, 20, 36e5)) return { error: "Too many attempts. Please wait a few minutes." };
  const db = await getDb();
  const [ev] = await db.select({ e: S.orgTicketEvents, org: S.organizations.name, suspended: S.organizations.suspended }).from(S.orgTicketEvents)
    .innerJoin(S.organizations, eq(S.organizations.id, S.orgTicketEvents.organizationId)).where(eq(S.orgTicketEvents.id, eventId));
  if (!ev || ev.suspended) return { error: "This event is not available." };
  const country = await buyerCountry(d.data.country || undefined);
  const provider = (await providersWithWallet(country || null, ev.e.currency, { includeSandbox: isAdminEmail(user.email) })).find((p) => p.id === d.data.provider);
  if (!provider) return { error: "Choose a way to pay that works in your country." };
  const held = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`org_ticket_event:${eventId}`}))`);
    const t = await seatsTaken(tx, eventId);
    const problem = orderProblem(d.data.qty, seatsLeft(ev.e.capacity, t.paid, t.held), ev.e.onSale, ev.e.startsAt);
    if (problem) return { error: problem };
    const [o] = await tx.insert(S.orgTicketOrders).values({ eventId, userId: user.id, quantity: d.data.qty, amountMinor: orderTotal(ev.e.priceMinor, d.data.qty), currency: ev.e.currency }).returning();
    return { o };
  });
  if ("error" in held) return { error: held.error };
  const res = await createPayment({ purpose: "ticket", userId: user.id, email: user.email, owner: { type: "user", id: user.id }, beneficiary: { type: "organization", id: ev.e.organizationId },
    source: { type: "org_ticket_order", id: held.o.id }, amountMinor: held.o.amountMinor, currency: held.o.currency,
    description: `${held.o.quantity} × ${ev.e.title} (${ev.org})`, provider, baseUrl: await origin() });
  if ("error" in res) return { error: res.error };
  await db.update(S.orgTicketOrders).set({ paymentId: res.paymentId }).where(eq(S.orgTicketOrders.id, held.o.id));
  redirect(res.redirect);
}
