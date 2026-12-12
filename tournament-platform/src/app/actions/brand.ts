"use server";

import { and, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { createSession, getUser, hashPassword } from "@/lib/auth";
import { brandFor, offerFor, offerTarget } from "@/lib/brand-data";
import { rawValues } from "@/lib/form";
import { notifyUser } from "@/lib/notify";
import { clientIp, tooMany } from "@/lib/rate";
import { money, toCents } from "@/lib/site-data";
import { isReserved, slugify } from "@/lib/slug";
import { brandSchema, canMoveOffer, offerSchema, placementsFit, PLACEMENTS, type OfferStatus } from "@/lib/sponsor";
import type { FormState } from "./auth";

const account = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters for your password."),
});

export async function registerBrand(_p: FormState, fd: FormData): Promise<FormState> {
  const values = rawValues(fd); delete values.password;
  const parsed = brandSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const d = parsed.data;
  if (await tooMany(`brandreg:${await clientIp()}`, 6, 36e5)) return { error: "Too many sign-ups from this connection. Please try again in an hour.", values };
  const db = await getDb();
  let user = await getUser();
  let newAccount: { email: string; passwordHash: string } | null = null;
  if (!user) {
    const a = account.safeParse(Object.fromEntries(fd));
    if (!a.success) return { error: a.error.issues[0].message, values };
    const [existing] = await db.select({ id: S.users.id }).from(S.users).where(eq(S.users.email, a.data.email));
    if (existing) return { error: "An account with this email already exists. Sign in first, then come back to this page.", values };
    newAccount = { email: a.data.email, passwordHash: await hashPassword(a.data.password) };
  }
  const base = slugify(d.name) || "brand";
  let slug: string | null = null;
  for (let attempt = 0; attempt < 6 && !slug; attempt++) {
    const s = attempt === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
    if (isReserved(s)) continue;
    try {
      const userId = await db.transaction(async (tx) => {
        const uid = newAccount ? (await tx.insert(S.users).values(newAccount).returning({ id: S.users.id }))[0].id : user!.id;
        const [b] = await tx.insert(S.brands).values({ slug: s, name: d.name, industry: d.industry, contactEmail: d.contactEmail, website: d.website || null, country: d.country || null, about: d.about || null }).returning({ id: S.brands.id });
        await tx.insert(S.brandMembers).values({ brandId: b.id, userId: uid, role: "admin" });
        return uid;
      });
      if (newAccount) { await createSession(userId); user = { id: userId, email: newAccount.email }; newAccount = null; }
      slug = s;
    } catch { /* slug taken: retry with a suffix */ }
  }
  if (!slug) return { error: "Could not create the brand. Please try again.", values };
  redirect(`/brand/${slug}`);
}

export async function updateBrand(slug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await brandFor(slug);
  if (!ctx || ctx.role !== "admin") return { error: "Only a brand admin can change the profile." };
  const parsed = brandSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  const d = parsed.data;
  await (await getDb()).update(S.brands).set({ name: d.name, industry: d.industry, contactEmail: d.contactEmail, website: d.website || null, country: d.country || null, about: d.about || null }).where(eq(S.brands.id, ctx.brand.id));
  revalidatePath(`/brand/${slug}`, "layout");
  return { values: { saved: String(Date.now()) } };
}

export async function addBrandMember(slug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await brandFor(slug);
  if (!ctx || ctx.role !== "admin") return { error: "Only a brand admin can add people." };
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const role = fd.get("role") === "admin" ? "admin" : "manager";
  const db = await getDb();
  const [u] = await db.select({ id: S.users.id }).from(S.users).where(eq(S.users.email, email));
  if (!u) return { error: "No account uses that email yet. Ask them to sign up first, then add them here.", values: { email } };
  await db.insert(S.brandMembers).values({ brandId: ctx.brand.id, userId: u.id, role }).onConflictDoUpdate({ target: [S.brandMembers.brandId, S.brandMembers.userId], set: { role } });
  revalidatePath(`/brand/${slug}/settings`);
  return { values: { saved: String(Date.now()) } };
}

export async function removeBrandMember(slug: string, userId: string): Promise<FormState> {
  const ctx = await brandFor(slug);
  if (!ctx || ctx.role !== "admin") return { error: "Only a brand admin can remove people." };
  if (userId === ctx.user.id) return { error: "You cannot remove yourself." };
  await (await getDb()).delete(S.brandMembers).where(and(eq(S.brandMembers.brandId, ctx.brand.id), eq(S.brandMembers.userId, userId)));
  revalidatePath(`/brand/${slug}/settings`);
}

export async function toggleShortlist(slug: string, kind: "club" | "player", id: string): Promise<FormState> {
  const ctx = await brandFor(slug);
  if (!ctx) return { error: "Sign in to your brand first." };
  if (!(await offerTarget(kind, id))) return { error: "This profile is not available." };
  const db = await getDb();
  const col = kind === "club" ? S.brandShortlist.clubId : S.brandShortlist.playerId;
  const gone = await db.delete(S.brandShortlist).where(and(eq(S.brandShortlist.brandId, ctx.brand.id), eq(col, id))).returning({ id: S.brandShortlist.id });
  if (!gone.length) await db.insert(S.brandShortlist).values({ brandId: ctx.brand.id, ...(kind === "club" ? { clubId: id } : { playerId: id }) });
  revalidatePath(`/brand/${slug}`, "layout");
}

/** People who answer for a club (owner, admin and finance staff) or a player (the player, or their club if unclaimed). */
async function recipientsOf(target: { clubId: string | null; playerId: string | null }) {
  const db = await getDb();
  let clubId = target.clubId;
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

export async function sendOffer(slug: string, kind: "club" | "player", targetId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await brandFor(slug);
  if (!ctx) return { error: "Sign in to your brand first." };
  const values = rawValues(fd);
  const parsed = offerSchema.safeParse({ ...Object.fromEntries(fd), placements: fd.getAll("placements") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const d = parsed.data;
  if (!placementsFit(d.placements, kind)) return { error: "A player cannot carry shirt, sleeve, training kit or ground board placements. Choose what a person can do.", values };
  const target = await offerTarget(kind, targetId);
  if (!target) return { error: "This profile is not available for sponsorship.", values };
  if (await tooMany(`offer:${ctx.brand.id}`, 40, 864e5)) return { error: "You have sent a lot of offers today. Please try again tomorrow.", values };
  const db = await getDb();
  const [o] = await db.insert(S.sponsorshipOffers).values({
    brandId: ctx.brand.id, ...(kind === "club" ? { clubId: targetId } : { playerId: targetId }),
    title: d.title, placements: d.placements, brief: d.brief, amountCents: toCents(d.amount), currency: d.currency, startsOn: d.startsOn, endsOn: d.endsOn, sentBy: ctx.user.id,
  }).returning({ id: S.sponsorshipOffers.id });
  const what = d.placements.map((p) => PLACEMENTS[p]).join(", ");
  for (const uid of await recipientsOf({ clubId: kind === "club" ? targetId : null, playerId: kind === "player" ? targetId : null }))
    await notifyUser(uid, { kind: "offer", title: `${ctx.brand.name} sent ${target.name} a sponsorship offer`, body: `${money(toCents(d.amount), d.currency)} · ${what}`, href: `/offers/${o.id}` });
  revalidatePath(`/brand/${slug}`, "layout");
  redirect(`/brand/${slug}/offers/${o.id}`);
}

export async function moveOffer(offerId: string, to: OfferStatus): Promise<FormState> {
  const ctx = await offerFor(offerId);
  if (!ctx) return { error: "You cannot change this offer." };
  const { offer, side } = ctx;
  if (!canMoveOffer(offer.o.status as OfferStatus, to, side)) return { error: "This offer can no longer be changed that way. Refresh to see its latest state." };
  const db = await getDb();
  const done = await db.update(S.sponsorshipOffers).set({ status: to, decidedBy: ctx.userId, decidedAt: new Date() })
    .where(and(eq(S.sponsorshipOffers.id, offerId), eq(S.sponsorshipOffers.status, offer.o.status))).returning({ id: S.sponsorshipOffers.id });
  if (!done.length) return { error: "Someone else changed this offer just now. Refresh to see its latest state." };
  await syncClubSponsor(offer.o, to);
  const target = offer.clubName ?? offer.playerName ?? "the recipient";
  const verb: Record<string, string> = { accepted: "accepted", declined: "declined", withdrawn: "withdrew", completed: "marked as completed", cancelled: "cancelled" };
  const notify = side === "recipient"
    ? (await db.select({ id: S.brandMembers.userId }).from(S.brandMembers).where(eq(S.brandMembers.brandId, offer.o.brandId))).map((m) => m.id)
    : await recipientsOf(offer.o);
  const who = side === "recipient" ? target : offer.brandName;
  for (const uid of notify) if (uid !== ctx.userId)
    await notifyUser(uid, { kind: "offer", title: `${who} ${verb[to]} "${offer.o.title}"`, href: side === "recipient" ? `/brand/${offer.brandSlug}/offers/${offerId}` : `/offers/${offerId}` });
  revalidatePath(`/brand/${offer.brandSlug}`, "layout");
  revalidatePath("/offers", "layout");
}

export async function postOfferMessage(offerId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await offerFor(offerId);
  if (!ctx) return { error: "You cannot reply to this offer." };
  const body = String(fd.get("body") ?? "").trim();
  if (body.length < 1) return { error: "Write a message first." };
  if (body.length > 2000) return { error: "Keep messages under 2000 characters.", values: { body } };
  if (await tooMany(`offermsg:${ctx.userId}`, 60, 36e5)) return { error: "You are sending messages too quickly. Please wait a little.", values: { body } };
  const db = await getDb();
  await db.insert(S.offerMessages).values({ offerId, userId: ctx.userId, side: ctx.side, body });
  const { offer, side } = ctx;
  const notify = side === "recipient"
    ? (await db.select({ id: S.brandMembers.userId }).from(S.brandMembers).where(eq(S.brandMembers.brandId, offer.o.brandId))).map((m) => m.id)
    : await recipientsOf(offer.o);
  const who = side === "recipient" ? (offer.clubName ?? offer.playerName ?? "The recipient") : offer.brandName;
  for (const uid of notify) if (uid !== ctx.userId)
    await notifyUser(uid, { kind: "offer", title: `${who} replied about "${offer.o.title}"`, body, href: side === "recipient" ? `/brand/${offer.brandSlug}/offers/${offerId}` : `/offers/${offerId}` });
  revalidatePath(`/brand/${offer.brandSlug}/offers/${offerId}`);
  revalidatePath(`/offers/${offerId}`);
  return { values: { saved: String(Date.now()) } };
}

/**
 * A club deal that is accepted puts the brand among the club's sponsors (logo and link on the club website); a deal
 * cancelled after acceptance takes it off again. Sponsors the club added by hand are never touched.
 */
async function syncClubSponsor(o: typeof S.sponsorshipOffers.$inferSelect, to: OfferStatus) {
  if (!o.clubId) return;
  const db = await getDb();
  if (to === "accepted") {
    const [b] = await db.select().from(S.brands).where(eq(S.brands.id, o.brandId));
    if (b) await db.insert(S.sponsors).values({ clubId: o.clubId, name: b.name, url: b.website, logoKey: b.logoKey, brandId: b.id, offerId: o.id }).onConflictDoNothing();
  } else if (to === "cancelled") {
    await db.delete(S.sponsors).where(eq(S.sponsors.offerId, o.id));
  }
  const [c] = await db.select({ slug: S.clubs.slug }).from(S.clubs).where(eq(S.clubs.id, o.clubId));
  if (c) revalidatePath(`/clubs/${c.slug}`, "layout");
}
