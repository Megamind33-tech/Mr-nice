"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { tooMany } from "@/lib/rate";
import { isAdminEmail } from "@/lib/admin";
import { notifyUser } from "@/lib/notify";
import { myPlayer } from "@/lib/player-studio";
import { ageOnDate } from "@/lib/billing/rules";
import { buyerCountry, createPayment } from "@/lib/billing/server";
import { providersWithWallet } from "@/lib/billing/providers";
import { toCents } from "@/lib/site-data";
import { ADULT_AGE, bookingSchema, EXPERIENCE_KINDS, moveBooking, offerSchema, type BookingStatus, type ExperienceKind } from "@/lib/experiences";
import { bookableOffer } from "@/lib/experiences-data";
import type { FormState } from "./auth";

const vals = (fd: FormData) => Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
const refresh = (playerId: string) => { revalidatePath("/player/experiences"); revalidatePath("/me/experiences"); revalidatePath(`/players/${playerId}`); };

/* ----------------------------------------------------------------------------------- the player's side */

async function adultPlayer() {
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) return { error: "Only a player with a claimed channel can offer experiences." } as const;
  if (ageOnDate(me.p.dateOfBirth) < ADULT_AGE) return { error: "Experiences are for players aged 18 and over." } as const;
  return { user: user!, me };
}

export async function createOffer(_p: FormState, fd: FormData): Promise<FormState> {
  const values = vals(fd);
  const a = await adultPlayer(); if ("error" in a) return { error: a.error, values };
  const d = offerSchema.safeParse(values);
  if (!d.success) return { error: d.error.issues[0].message, values };
  const db = await getDb();
  const timed = EXPERIENCE_KINDS[d.data.kind].timed;
  await db.insert(S.experienceOffers).values({ playerId: a.me.p.id, kind: d.data.kind, title: d.data.title, description: d.data.description, priceMinor: toCents(d.data.price), currency: a.me.currency,
    durationMinutes: timed ? Number(d.data.duration) : null, place: timed ? d.data.place : null });
  refresh(a.me.p.id);
}

export async function setOfferActive(id: string, active: boolean): Promise<FormState> {
  const a = await adultPlayer(); if ("error" in a) return { error: a.error };
  await (await getDb()).update(S.experienceOffers).set({ active }).where(and(eq(S.experienceOffers.id, id), eq(S.experienceOffers.playerId, a.me.p.id)));
  refresh(a.me.p.id);
}

async function playerBooking(id: string) {
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) return null;
  const [b] = await (await getDb()).select().from(S.experienceBookings).where(and(eq(S.experienceBookings.id, id), eq(S.experienceBookings.playerId, me.p.id)));
  return b ? { b, me } : null;
}

export async function respondBooking(id: string, accept: boolean, _p: FormState, fd: FormData): Promise<FormState> {
  const values = vals(fd);
  const r = await playerBooking(id); if (!r) return { error: "That booking is not yours.", values };
  if (accept && ageOnDate(r.me.p.dateOfBirth) < ADULT_AGE) return { error: "Experiences are for players aged 18 and over.", values };
  const to: BookingStatus = accept ? "accepted" : "declined";
  const bad = moveBooking(r.b.status as BookingStatus, to, "player"); if (bad) return { error: bad, values };
  const note = (values.note ?? "").trim().slice(0, 500);
  let agreedAt: Date | null = null;
  if (accept && values.when) { agreedAt = new Date(values.when); if (Number.isNaN(agreedAt.getTime()) || agreedAt < new Date()) return { error: "Choose a date and time in the future.", values }; }
  const db = await getDb();
  const done = await db.update(S.experienceBookings).set({ status: to, respondedAt: new Date(), playerNote: note || null, agreedAt })
    .where(and(eq(S.experienceBookings.id, id), eq(S.experienceBookings.status, r.b.status))).returning({ id: S.experienceBookings.id });
  if (!done.length) return { error: "Someone changed this booking just now. Reload the page.", values };
  await notifyUser(r.b.fanUserId, { kind: "market", title: accept ? `${r.me.p.name} accepted your booking: pay to confirm it` : `${r.me.p.name} declined your booking`, body: note || undefined, href: "/me/experiences" });
  refresh(r.me.p.id);
}

export async function completeBooking(id: string): Promise<FormState> {
  const r = await playerBooking(id); if (!r) return { error: "That booking is not yours." };
  const bad = moveBooking(r.b.status as BookingStatus, "completed", "player"); if (bad) return { error: bad };
  await (await getDb()).update(S.experienceBookings).set({ status: "completed", completedAt: new Date() }).where(and(eq(S.experienceBookings.id, id), eq(S.experienceBookings.status, "paid")));
  await notifyUser(r.b.fanUserId, { kind: "market", title: `${r.me.p.name} marked your booking done`, href: "/me/experiences" });
  refresh(r.me.p.id);
}

/* ----------------------------------------------------------------------------------- the fan's side */

export async function requestBooking(offerId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect(`/login?next=/experiences/${offerId}`);
  const values = vals(fd);
  const r = await bookableOffer(offerId);
  if (!r) return { error: "This experience is not available.", values };
  if (r.playerUser === user.id) return { error: "You cannot book your own experience.", values };
  const d = bookingSchema.safeParse(values);
  if (!d.success) return { error: d.error.issues[0].message, values };
  const kind = r.o.kind as ExperienceKind;
  let preferredAt: Date | null = null;
  if (EXPERIENCE_KINDS[kind].timed) {
    preferredAt = d.data.preferred ? new Date(d.data.preferred) : null;
    if (!preferredAt || Number.isNaN(preferredAt.getTime()) || preferredAt < new Date()) return { error: "Suggest a date and time in the future.", values };
  } else if (d.data.delivery.length < 5) return { error: "Say where the item should go: an address, or collect at the club.", values };
  const db = await getDb();
  const [{ n }] = await db.select({ n: S.experienceBookings.id }).from(S.experienceBookings).where(and(eq(S.experienceBookings.offerId, offerId), eq(S.experienceBookings.fanUserId, user.id), inArray(S.experienceBookings.status, ["requested", "accepted"]))).then((x) => [{ n: x.length }]);
  if (n) return { error: "You already have an open booking for this. See My bookings.", values };
  if (await tooMany(`booking:${user.id}`, 10, 864e5)) return { error: "Too many booking requests today. Try again tomorrow.", values };
  await db.insert(S.experienceBookings).values({ offerId, playerId: r.o.playerId, fanUserId: user.id, preferredAt, message: d.data.message || null, delivery: kind === "signed_item" ? d.data.delivery : null, priceMinor: r.o.priceMinor, currency: r.o.currency });
  await notifyUser(r.playerUser!, { kind: "market", title: `New booking request: ${r.o.title}`, href: "/player/experiences" });
  refresh(r.o.playerId);
  redirect("/me/experiences");
}

export async function cancelBooking(id: string): Promise<FormState> {
  const user = await getUser(); if (!user) return { error: "Sign in first." };
  const db = await getDb();
  const [b] = await db.select().from(S.experienceBookings).where(and(eq(S.experienceBookings.id, id), eq(S.experienceBookings.fanUserId, user.id)));
  if (!b) return { error: "That booking is not yours." };
  const bad = moveBooking(b.status as BookingStatus, "cancelled", "fan"); if (bad) return { error: bad };
  await db.update(S.experienceBookings).set({ status: "cancelled" }).where(and(eq(S.experienceBookings.id, id), eq(S.experienceBookings.status, b.status)));
  refresh(b.playerId);
}

const paySchema = z.object({ provider: z.string().max(40), country: z.string().regex(/^([A-Z]{2})?$/).default("") });

/** Start paying for an accepted booking. The booking becomes paid only when the provider confirms the payment. */
export async function payBooking(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser(); if (!user) return { error: "Sign in first." };
  const d = paySchema.safeParse(vals(fd)); if (!d.success) return { error: "Choose a way to pay." };
  const db = await getDb();
  const [r] = await db.select({ b: S.experienceBookings, title: S.experienceOffers.title, player: S.players.name }).from(S.experienceBookings)
    .innerJoin(S.experienceOffers, eq(S.experienceOffers.id, S.experienceBookings.offerId)).innerJoin(S.players, eq(S.players.id, S.experienceBookings.playerId))
    .where(and(eq(S.experienceBookings.id, id), eq(S.experienceBookings.fanUserId, user.id)));
  if (!r) return { error: "That booking is not yours." };
  if (r.b.status !== "accepted") return { error: r.b.status === "paid" ? "This booking is already paid." : "Only an accepted booking can be paid." };
  if (await tooMany(`checkout:${user.id}`, 20, 36e5)) return { error: "Too many attempts. Please wait a few minutes." };
  const country = await buyerCountry(d.data.country || undefined);
  const provider = (await providersWithWallet(country || null, r.b.currency, { includeSandbox: isAdminEmail(user.email) })).find((p) => p.id === d.data.provider);
  if (!provider) return { error: "Choose a way to pay that works in your country." };
  const res = await createPayment({ purpose: "experience", userId: user.id, email: user.email, owner: { type: "user", id: user.id }, beneficiary: { type: "player", id: r.b.playerId },
    source: { type: "experience_booking", id: r.b.id }, amountMinor: r.b.priceMinor, currency: r.b.currency, description: `${r.title} with ${r.player}`, provider, baseUrl: await origin() });
  if ("error" in res) return { error: res.error };
  redirect(res.redirect);
}
