"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { brandFor, offerFor } from "@/lib/brand-data";
import { rawValues } from "@/lib/form";
import { notifyUser } from "@/lib/notify";
import { tooMany } from "@/lib/rate";
import { money, toCents } from "@/lib/site-data";
import { deliverableSchema, interestsSchema, offerSchema, packageSchema, parseCountries, placementsFit, PLACEMENTS, proofSchema } from "@/lib/sponsor";
import { brandMemberIds, brandProfile, recipientsOf, sponsorableFor } from "@/lib/sponsorship-data";
import type { FormState } from "./auth";

type Owner = { kind: "club" | "player"; id: string };
const UUID = /^[0-9a-f-]{36}$/i;

/** The club or player the signed-in user may act for, or null. */
async function actingFor(owner: Owner) {
  const user = await getUser();
  if (!user || !UUID.test(owner.id)) return null;
  const mine = await sponsorableFor(user.id);
  const t = mine.find((m) => m.kind === owner.kind && m.id === owner.id);
  return t ? { user, target: t } : null;
}

/* ------------------------------------------------------------------ packages (what a club or player sells) */

export async function savePackage(owner: Owner, packageId: string | null, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await actingFor(owner);
  if (!ctx) return { error: "You cannot manage sponsorship for this profile." };
  const values = rawValues(fd);
  const parsed = packageSchema.safeParse({ ...Object.fromEntries(fd), placements: fd.getAll("placements") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const d = parsed.data;
  if (!placementsFit(d.placements, owner.kind)) return { error: "A player cannot sell shirt, sleeve, training kit or ground board placements; those belong to the club.", values };
  const row = { title: d.title, placements: d.placements, description: d.description, priceMinor: d.price ? toCents(d.price) : null, currency: d.currency, period: d.period, slots: d.slots };
  const db = await getDb();
  if (packageId) {
    if (!UUID.test(packageId)) return { error: "This package no longer exists." };
    const col = owner.kind === "club" ? S.sponsorshipPackages.clubId : S.sponsorshipPackages.playerId;
    const done = await db.update(S.sponsorshipPackages).set(row).where(and(eq(S.sponsorshipPackages.id, packageId), eq(col, owner.id))).returning({ id: S.sponsorshipPackages.id });
    if (!done.length) return { error: "This package no longer exists." };
  } else {
    await db.insert(S.sponsorshipPackages).values({ ...row, ...(owner.kind === "club" ? { clubId: owner.id } : { playerId: owner.id }) });
  }
  revalidatePath("/offers", "layout");
  redirect(`/offers/packages?as=${owner.kind}-${owner.id}`);
}

export async function setPackageActive(owner: Owner, packageId: string, active: boolean): Promise<FormState> {
  const ctx = await actingFor(owner);
  if (!ctx || !UUID.test(packageId)) return { error: "You cannot change this package." };
  const col = owner.kind === "club" ? S.sponsorshipPackages.clubId : S.sponsorshipPackages.playerId;
  await (await getDb()).update(S.sponsorshipPackages).set({ active }).where(and(eq(S.sponsorshipPackages.id, packageId), eq(col, owner.id)));
  revalidatePath("/offers", "layout");
}

/* ------------------------------------------------------------------ brand interests */

export async function saveInterests(slug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await brandFor(slug);
  if (!ctx || ctx.role !== "admin") return { error: "Only a brand admin can change what the brand looks for." };
  const values = rawValues(fd);
  const parsed = interestsSchema.safeParse({
    budgetMin: fd.get("budgetMin") ?? "", budgetMax: fd.get("budgetMax") ?? "", budgetCurrency: fd.get("budgetCurrency") ?? "",
    targetCountries: fd.get("targetCountries") ?? "", wantedPlacements: fd.getAll("wantedPlacements"), objectives: fd.getAll("objectives"),
    openToApplications: fd.get("openToApplications") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const d = parsed.data;
  await (await getDb()).update(S.brands).set({
    budgetMinMinor: d.budgetMin ? toCents(d.budgetMin) : null, budgetMaxMinor: d.budgetMax ? toCents(d.budgetMax) : null,
    budgetCurrency: d.budgetMin || d.budgetMax ? d.budgetCurrency : null,
    targetCountries: parseCountries(d.targetCountries), wantedPlacements: d.wantedPlacements, objectives: d.objectives, openToApplications: d.openToApplications,
  }).where(eq(S.brands.id, ctx.brand.id));
  revalidatePath(`/brand/${slug}`, "layout");
  revalidatePath("/offers/brands");
  return { values: { saved: String(Date.now()) } };
}

/* ------------------------------------------------------------------ applications (a club or player approaches a brand) */

export async function applyToBrand(brandId: string, owner: Owner, packageId: string | null, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await actingFor(owner);
  if (!ctx) return { error: "You cannot apply for this profile." };
  const values = rawValues(fd);
  const brand = await brandProfile(brandId);
  if (!brand || !brand.openToApplications) return { error: "This brand is not taking applications right now.", values };
  const parsed = offerSchema.safeParse({ ...Object.fromEntries(fd), placements: fd.getAll("placements") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const d = parsed.data;
  if (!placementsFit(d.placements, owner.kind)) return { error: "A player cannot offer shirt, sleeve, training kit or ground board placements. Choose what a person can do.", values };
  const db = await getDb();
  const col = owner.kind === "club" ? S.sponsorshipOffers.clubId : S.sponsorshipOffers.playerId;
  const [open] = await db.select({ id: S.sponsorshipOffers.id }).from(S.sponsorshipOffers)
    .where(and(eq(S.sponsorshipOffers.brandId, brandId), eq(col, owner.id), eq(S.sponsorshipOffers.origin, "recipient"), eq(S.sponsorshipOffers.status, "sent")));
  if (open) return { error: `${ctx.target.name} already has an application waiting with ${brand.name}. Follow it up in its messages.`, values };
  if (await tooMany(`apply:${ctx.user.id}`, 20, 864e5)) return { error: "You have sent a lot of applications today. Please try again tomorrow.", values };
  let pkg: string | null = null;
  if (packageId && UUID.test(packageId)) {
    const [p] = await db.select({ id: S.sponsorshipPackages.id, clubId: S.sponsorshipPackages.clubId, playerId: S.sponsorshipPackages.playerId }).from(S.sponsorshipPackages).where(eq(S.sponsorshipPackages.id, packageId));
    if (p && (owner.kind === "club" ? p.clubId : p.playerId) === owner.id) pkg = p.id;
  }
  const [o] = await db.insert(S.sponsorshipOffers).values({
    brandId, ...(owner.kind === "club" ? { clubId: owner.id } : { playerId: owner.id }), origin: "recipient", packageId: pkg,
    title: d.title, placements: d.placements, brief: d.brief, amountCents: toCents(d.amount), currency: d.currency, startsOn: d.startsOn, endsOn: d.endsOn, sentBy: ctx.user.id,
  }).returning({ id: S.sponsorshipOffers.id });
  const what = d.placements.map((p) => PLACEMENTS[p]).join(", ");
  for (const uid of await brandMemberIds(brandId))
    await notifyUser(uid, { kind: "offer", title: `${ctx.target.name} applied for sponsorship`, body: `${money(toCents(d.amount), d.currency)} · ${what}`, href: `/brand/${brand.slug}/offers/${o.id}` });
  revalidatePath("/offers", "layout");
  revalidatePath(`/brand/${brand.slug}`, "layout");
  redirect(`/offers/${o.id}`);
}

/* ------------------------------------------------------------------ deliverables on an accepted deal */

async function dealFor(offerId: string) {
  const ctx = await offerFor(offerId);
  if (!ctx || !["accepted", "completed"].includes(ctx.offer.o.status)) return null;
  return ctx;
}
function refresh(offerId: string, brandSlug: string) {
  revalidatePath(`/offers/${offerId}`);
  revalidatePath(`/brand/${brandSlug}/offers/${offerId}`);
}
async function tellOtherSide(ctx: NonNullable<Awaited<ReturnType<typeof offerFor>>>, title: string) {
  const { offer, side } = ctx;
  const ids = side === "brand" ? await recipientsOf(offer.o) : await brandMemberIds(offer.o.brandId);
  for (const uid of ids) if (uid !== ctx.userId)
    await notifyUser(uid, { kind: "offer", title, href: side === "brand" ? `/offers/${offer.o.id}` : `/brand/${offer.brandSlug}/offers/${offer.o.id}` });
}

export async function addDeliverable(offerId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await dealFor(offerId);
  if (!ctx || ctx.offer.o.status !== "accepted") return { error: "Deliverables can be added while the deal is live." };
  const values = rawValues(fd);
  const parsed = deliverableSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const db = await getDb();
  const count = (await db.select({ id: S.offerDeliverables.id }).from(S.offerDeliverables).where(eq(S.offerDeliverables.offerId, offerId))).length;
  if (count >= 40) return { error: "A deal can have up to 40 deliverables.", values };
  await db.insert(S.offerDeliverables).values({ offerId, title: parsed.data.title, dueOn: parsed.data.dueOn || null, createdBy: ctx.userId });
  await tellOtherSide(ctx, `New deliverable on "${ctx.offer.o.title}": ${parsed.data.title}`);
  refresh(offerId, ctx.offer.brandSlug);
  return { values: { saved: String(Date.now()) } };
}

/** The club or player shows it was done, with a link or a note. */
export async function markDelivered(offerId: string, deliverableId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await dealFor(offerId);
  if (!ctx || ctx.side !== "recipient" || !UUID.test(deliverableId)) return { error: "Only the club or player marks a deliverable as done." };
  const values = rawValues(fd);
  const parsed = proofSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const done = await (await getDb()).update(S.offerDeliverables).set({ status: "delivered", proofUrl: parsed.data.proofUrl || null, proofNote: parsed.data.proofNote || null, deliveredAt: new Date() })
    .where(and(eq(S.offerDeliverables.id, deliverableId), eq(S.offerDeliverables.offerId, offerId), eq(S.offerDeliverables.status, "due"))).returning({ title: S.offerDeliverables.title });
  if (!done.length) return { error: "This deliverable has already been marked. Refresh to see it." };
  await tellOtherSide(ctx, `Delivered on "${ctx.offer.o.title}": ${done[0].title}. Please confirm.`);
  refresh(offerId, ctx.offer.brandSlug);
  return { values: { saved: String(Date.now()) } };
}

/** The brand confirms it received what was delivered, or sends it back. */
export async function reviewDeliverable(offerId: string, deliverableId: string, ok: boolean): Promise<FormState> {
  const ctx = await dealFor(offerId);
  if (!ctx || ctx.side !== "brand" || !UUID.test(deliverableId)) return { error: "Only the brand confirms a deliverable." };
  const done = await (await getDb()).update(S.offerDeliverables).set(ok ? { status: "confirmed", confirmedAt: new Date() } : { status: "due", deliveredAt: null })
    .where(and(eq(S.offerDeliverables.id, deliverableId), eq(S.offerDeliverables.offerId, offerId), eq(S.offerDeliverables.status, "delivered"))).returning({ title: S.offerDeliverables.title });
  if (!done.length) return { error: "This deliverable has changed. Refresh to see it." };
  await tellOtherSide(ctx, ok ? `${ctx.offer.brandName} confirmed "${done[0].title}"` : `${ctx.offer.brandName} asked you to redo "${done[0].title}". See the messages.`);
  refresh(offerId, ctx.offer.brandSlug);
}
