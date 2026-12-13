"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { isAdminEmail } from "@/lib/admin";
import { brandFor, offerFor, offerTarget, targetValues } from "@/lib/brand-data";
import { recipientsOf, brandMemberIds, feeRate } from "@/lib/sponsorship-data";
import { offerMoneyOf, sponsorshipBeneficiary } from "@/lib/sponsorship-money-data";
import { audit, buyerCountry, createPayment } from "@/lib/billing/server";
import { providersFor } from "@/lib/billing/providers";
import { formatMoney, parseMajor } from "@/lib/billing/rules";
import { notifyUser } from "@/lib/notify";
import { tooMany } from "@/lib/rate";
import { canMoveDelivery, commitmentProblem, CONTRIBUTION_KINDS, instalmentProblem, isContributionKind, renewalDates, splitEqually, type Delivery } from "@/lib/sponsorship-money";
import type { TargetKind } from "@/lib/sponsor";
import type { FormState } from "./auth";

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

/**
 * The sponsor pays an accepted cash sponsorship through GSN, all at once or in instalments. The payment counts only
 * when the provider confirms it. GSN's sponsorship fee (from fee rules) is taken from each payment and shown on it.
 */
export async function payOffer(offerId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await offerFor(offerId);
  if (!ctx || ctx.side !== "brand") return { error: "Only the sponsor can pay this sponsorship." };
  const o = ctx.offer.o;
  if (o.status !== "accepted") return { error: "Only an accepted sponsorship can be paid." };
  if (o.contributionKind !== "cash") return { error: "This sponsorship is not paid in cash." };
  const amount = parseMajor(String(fd.get("amount") ?? ""), o.currency);
  if (amount === null) return { error: "Enter an amount to pay, for example 1500 or 1500.50." };
  const m = await offerMoneyOf(o);
  const problem = instalmentProblem(amount, m.outstanding); if (problem) return { error: problem };
  const db = await getDb();
  const [u] = await db.select({ email: S.users.email }).from(S.users).where(eq(S.users.id, ctx.userId));
  if (await tooMany(`checkout:${ctx.userId}`, 20, 36e5)) return { error: "Too many attempts. Please wait a few minutes." };
  const country = await buyerCountry(String(fd.get("country") ?? "") || undefined);
  const provider = (await providersFor(country || null, o.currency, { includeSandbox: isAdminEmail(u.email) })).find((p) => p.id === fd.get("provider"));
  if (!provider) return { error: "Choose a way to pay that works for this currency." };
  const beneficiary = await sponsorshipBeneficiary(o);
  if (!beneficiary) return { error: "This sponsorship's recipient is no longer available." };
  const res = await createPayment({ purpose: "sponsorship", userId: ctx.userId, email: u.email, owner: { type: "brand", id: o.brandId }, beneficiary,
    source: { type: "sponsorship_offer", id: o.id }, amountMinor: amount, currency: o.currency, description: `Sponsorship: ${o.title}`, provider, baseUrl: await origin(),
    auditData: { offer: o.id, outstandingBefore: m.outstanding } });
  if ("error" in res) return { error: res.error };
  redirect(res.redirect);
}

/** A non-cash contribution: the sponsor marks it delivered; the beneficiary confirms it, or says it didn't arrive. */
export async function moveDelivery(offerId: string, to: Delivery): Promise<FormState> {
  const ctx = await offerFor(offerId);
  if (!ctx) return { error: "You cannot change this sponsorship." };
  const o = ctx.offer.o;
  if (o.status !== "accepted" && o.status !== "completed") return { error: "Deliveries are for accepted sponsorships." };
  const from = (o.deliveryStatus ?? "pending") as Delivery;
  if (!canMoveDelivery(from, to, ctx.side)) return { error: "That isn't possible now. Refresh to see the latest state." };
  const db = await getDb();
  const done = await db.update(S.sponsorshipOffers).set({ deliveryStatus: to, ...(to === "delivered" ? { deliveredAt: new Date() } : to === "confirmed" ? { confirmedAt: new Date() } : { deliveredAt: null }) })
    .where(and(eq(S.sponsorshipOffers.id, offerId), o.deliveryStatus === null ? eq(S.sponsorshipOffers.status, o.status) : eq(S.sponsorshipOffers.deliveryStatus, from))).returning({ id: S.sponsorshipOffers.id });
  if (!done.length) return { error: "Someone else changed this just now. Refresh." };
  await audit(ctx.userId, `sponsorship.delivery_${to}`, `offer:${offerId}`, { kind: o.contributionKind });
  const title = to === "delivered" ? `${ctx.offer.brandName} says "${o.title}" was delivered` : to === "confirmed" ? `"${o.title}" was confirmed as received` : `"${o.title}" was reported as not received`;
  const notify = ctx.side === "brand" ? await recipientsOf(o) : await brandMemberIds(o.brandId);
  for (const uid of notify) await notifyUser(uid, { kind: "offer", title, href: ctx.side === "brand" ? `/offers/${offerId}` : `/brand/${ctx.offer.brandSlug}/offers/${offerId}` });
  revalidatePath(`/offers/${offerId}`); revalidatePath(`/brand/${ctx.offer.brandSlug}/offers/${offerId}`);
}

/** The sponsor offers to renew a deal for the same length, starting the day after it ends. The recipient answers as usual. */
export async function renewOffer(offerId: string): Promise<FormState> {
  const ctx = await offerFor(offerId);
  if (!ctx || ctx.side !== "brand") return { error: "Only the sponsor can renew." };
  const o = ctx.offer.o;
  if (o.status !== "accepted" && o.status !== "completed") return { error: "Only a live or completed deal can be renewed." };
  const db = await getDb();
  const [already] = await db.select({ id: S.sponsorshipOffers.id }).from(S.sponsorshipOffers).where(and(eq(S.sponsorshipOffers.renewsOfferId, o.id), eq(S.sponsorshipOffers.status, "sent")));
  if (already) redirect(`/brand/${ctx.offer.brandSlug}/offers/${already.id}`);
  const d = renewalDates(o.startsOn, o.endsOn);
  const [n] = await db.insert(S.sponsorshipOffers).values({
    brandId: o.brandId, clubId: o.clubId, playerId: o.playerId, tournamentId: o.tournamentId, competitionSeasonId: o.competitionSeasonId,
    title: o.title, placements: o.placements, brief: o.brief, amountCents: o.amountCents, currency: o.currency, startsOn: d.startsOn, endsOn: d.endsOn,
    contributionKind: o.contributionKind, renewsOfferId: o.id, commitmentId: o.commitmentId, sentBy: ctx.userId,
  }).returning({ id: S.sponsorshipOffers.id });
  await audit(ctx.userId, "sponsorship.renewal_sent", `offer:${n.id}`, { renews: o.id });
  for (const uid of await recipientsOf(o)) await notifyUser(uid, { kind: "offer", title: `${ctx.offer.brandName} wants to renew "${o.title}"`, body: `${d.startsOn} to ${d.endsOn}`, href: `/offers/${n.id}` });
  redirect(`/brand/${ctx.offer.brandSlug}/offers/${n.id}`);
}

/**
 * One commitment split across several clubs or players. Each beneficiary gets its own sponsorship offer, which it
 * accepts or declines; nothing is paid or allocated until it accepts and the sponsor pays it.
 */
export async function createCommitment(slug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await brandFor(slug); if (!ctx) return { error: "Sign in to your business first." };
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const currency = s("currency").toUpperCase(), kind = s("kind"), split = s("split");
  if (!/^[A-Z]{3}$/.test(currency)) return { error: "Choose a currency." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s("startsOn")) || !/^\d{4}-\d{2}-\d{2}$/.test(s("endsOn")) || s("endsOn") < s("startsOn")) return { error: "Set when the sponsorship starts and ends." };
  if (s("brief").length < 20) return { error: "Describe what the sponsorship is for (at least 20 characters)." };
  const picks = fd.getAll("b").map(String).filter((v) => /^(club|player):[0-9a-f-]{36}$/i.test(v));
  let amounts: (number | null)[];
  if (split === "equal") {
    const total = parseMajor(s("total"), currency); if (total === null) return { error: "Enter the total you commit." };
    if (total < picks.length) return { error: "The total is too small to share." };
    amounts = splitEqually(total, picks.length);
  } else amounts = picks.map((p) => parseMajor(s(`amount:${p}`), currency));
  const lines = picks.map((p, i) => ({ p, grossMinor: amounts[i] ?? 0 }));
  const problem = commitmentProblem({ title: s("title"), kind, lines }); if (problem) return { error: problem };
  if (!isContributionKind(kind)) return { error: "Choose what you are contributing." };
  const targets: { k: TargetKind; id: string; grossMinor: number }[] = [];
  for (const l of lines) {
    const [k, id] = l.p.split(":") as [TargetKind, string];
    const t = await offerTarget(k, id);
    if (!t) return { error: "One of the chosen clubs or players is no longer available." };
    targets.push({ k, id, grossMinor: l.grossMinor });
  }
  if (await tooMany(`offer:${ctx.brand.id}`, 40, 864e5)) return { error: "You have sent a lot of offers today. Please try again tomorrow." };
  const total = lines.reduce((n, l) => n + l.grossMinor, 0);
  const bp = await feeRate("sponsorship");
  const db = await getDb();
  const cid = await db.transaction(async (tx) => {
    const [c] = await tx.insert(S.sponsorshipCommitments).values({ brandId: ctx.brand.id, title: s("title").slice(0, 120), brief: s("brief").slice(0, 4000), contributionKind: kind, currency, totalMinor: total, feeBpShown: bp, startsOn: s("startsOn"), endsOn: s("endsOn"), createdBy: ctx.user.id }).returning({ id: S.sponsorshipCommitments.id });
    await tx.insert(S.sponsorshipOffers).values(targets.map((x) => ({ brandId: ctx.brand.id, ...targetValues(x.k, x.id), title: s("title").slice(0, 120), placements: [], brief: s("brief").slice(0, 4000),
      amountCents: x.grossMinor, currency, startsOn: s("startsOn"), endsOn: s("endsOn"), contributionKind: kind, commitmentId: c.id, sentBy: ctx.user.id })));
    await audit(ctx.user.id, "sponsorship.commitment_created", `commitment:${c.id}`, { total, currency, kind, beneficiaries: targets.length, feeBpShown: bp }, tx);
    return c.id;
  });
  const offers = await db.select({ id: S.sponsorshipOffers.id, clubId: S.sponsorshipOffers.clubId, playerId: S.sponsorshipOffers.playerId, amountCents: S.sponsorshipOffers.amountCents }).from(S.sponsorshipOffers).where(eq(S.sponsorshipOffers.commitmentId, cid));
  for (const o of offers) for (const uid of await recipientsOf({ clubId: o.clubId, playerId: o.playerId }))
    await notifyUser(uid, { kind: "offer", title: `${ctx.brand.name} offers you sponsorship: ${s("title")}`, body: `${CONTRIBUTION_KINDS[kind]} worth ${formatMoney(o.amountCents, currency)}`, href: `/offers/${o.id}` });
  revalidatePath(`/brand/${slug}`, "layout");
  redirect(`/brand/${slug}/commitments`);
}
