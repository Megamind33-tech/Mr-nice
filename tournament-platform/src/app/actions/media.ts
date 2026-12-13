"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { tooMany } from "@/lib/rate";
import { getVideo, videoTitle } from "@/lib/library";
import { ageOnDate } from "@/lib/billing/rules";
import { buyerCountry, createPayment } from "@/lib/billing/server";
import { providersWithWallet } from "@/lib/billing/providers";
import { toCents } from "@/lib/site-data";
import { ADULT_AGE, passLabel, passProblem, ppvPriceProblem, supportProblem } from "@/lib/media-earnings";
import { videoAccess } from "@/lib/media-data";
import { getClubByOwner } from "@/lib/data";
import { revalidatePath } from "next/cache";
import type { FormState } from "./auth";

const vals = (fd: FormData) => Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
const schema = z.object({ amount: z.string(), provider: z.string().min(1, "Choose a way to pay."), country: z.string().optional(), adult: z.literal("on", { error: "Confirm you are 18 or over." }) });

/**
 * A fan supports a club's match video or an adult player's channel. Counted only when the provider confirms it.
 * The creator gets the payment less GSN's media fee (10% by default) and the provider's fee.
 */
export async function supportCreator(kind: "video" | "player", id: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser(); if (!user) return { error: "Sign in first." };
  const d = schema.safeParse(vals(fd)); if (!d.success) return { error: d.error.issues[0].message };
  const amount = toCents(d.data.amount);
  const problem = supportProblem(amount); if (problem) return { error: problem };
  if (await tooMany(`checkout:${user.id}`, 20, 36e5)) return { error: "Too many attempts. Please wait a few minutes." };
  const db = await getDb();
  let target: { beneficiary: { type: "club" | "player"; id: string }; owner: string; currency: string; description: string; source: { type: string; id: string } };
  if (kind === "video") {
    const v = await getVideo(id); if (!v) return { error: "This video is not available." };
    const [c] = await db.select({ currency: S.clubs.currency, owner: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.id, v.clubId));
    target = { beneficiary: { type: "club", id: v.clubId }, owner: c.owner, currency: c.currency, description: `Support for ${v.clubName}: ${videoTitle(v)}`, source: { type: "match_video", id: v.id } };
  } else {
    const [p] = await db.select({ id: S.players.id, name: S.players.name, dob: S.players.dateOfBirth, userId: S.players.userId, currency: S.clubs.currency, suspended: S.clubs.suspended })
      .from(S.players).innerJoin(S.clubs, eq(S.clubs.id, S.players.clubId)).where(eq(S.players.id, id));
    // Players under 18 cannot receive money from fans here, as with experiences.
    if (!p || p.suspended || !p.userId || ageOnDate(p.dob) < ADULT_AGE) return { error: "This player cannot receive support." };
    target = { beneficiary: { type: "player", id: p.id }, owner: p.userId, currency: p.currency, description: `Support for ${p.name}`, source: { type: "player_channel", id: p.id } };
  }
  if (target.owner === user.id) return { error: "You cannot support your own channel." };
  const country = await buyerCountry(d.data.country || undefined);
  const provider = (await providersWithWallet(country || null, target.currency, { includeSandbox: isAdminEmail(user.email) })).find((p) => p.id === d.data.provider);
  if (!provider) return { error: "Choose a way to pay that works in your country." };
  const res = await createPayment({ purpose: "media", userId: user.id, email: user.email, owner: { type: "user", id: user.id }, beneficiary: target.beneficiary,
    source: target.source, amountMinor: amount, currency: target.currency, description: target.description, provider, baseUrl: await origin() });
  if ("error" in res) return { error: res.error };
  redirect(res.redirect);
}

const buySchema = z.object({ provider: z.string().min(1, "Choose a way to pay."), country: z.string().optional(), adult: z.literal("on", { error: "Confirm you are 18 or over." }) });

/**
 * Pay-per-view: a fan pays the club's price to watch one match video. Access opens only when the provider
 * confirms the payment (applySuccess), never on the return page. Same split as support: the media fee.
 */
export async function buyVideo(videoId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser(); if (!user) return { error: "Sign in first." };
  const d = buySchema.safeParse(vals(fd)); if (!d.success) return { error: d.error.issues[0].message };
  const v = await getVideo(videoId); if (!v || v.priceMinor === null) return { error: "This video is not for sale." };
  if (await videoAccess(v, user)) return { error: "You can already watch this video." };
  if (await tooMany(`checkout:${user.id}`, 20, 36e5)) return { error: "Too many attempts. Please wait a few minutes." };
  const db = await getDb();
  const [c] = await db.select({ currency: S.clubs.currency }).from(S.clubs).where(eq(S.clubs.id, v.clubId));
  const country = await buyerCountry(d.data.country || undefined);
  const provider = (await providersWithWallet(country || null, c.currency, { includeSandbox: isAdminEmail(user.email) })).find((p) => p.id === d.data.provider);
  if (!provider) return { error: "Choose a way to pay that works in your country." };
  // The price is fixed into the purchase now, so a later price change doesn't touch it.
  const [p] = await db.insert(S.videoPurchases).values({ videoId: v.id, userId: user.id, amountMinor: v.priceMinor, currency: c.currency }).returning();
  const res = await createPayment({ purpose: "media", userId: user.id, email: user.email, owner: { type: "user", id: user.id }, beneficiary: { type: "club", id: v.clubId },
    source: { type: "video_purchase", id: p.id }, amountMinor: v.priceMinor, currency: c.currency, description: `Watch ${videoTitle(v)} (${v.clubName})`, provider, baseUrl: await origin() });
  if ("error" in res) return { error: res.error };
  redirect(res.redirect);
}

/** The posting club sets a pay-per-view price on one of its videos, or clears it to make the video free again. */
export async function setVideoPrice(videoId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser(); if (!user) return { error: "Sign in first." };
  const club = await getClubByOwner(user.id); if (!club) return { error: "Only the club that posted this video can price it." };
  const raw = String(fd.get("price") ?? "").trim();
  const price = raw === "" ? null : toCents(raw);
  if (price !== null) { const problem = ppvPriceProblem(price); if (problem) return { error: problem }; }
  const db = await getDb();
  const [v] = await db.select({ club: S.matches.clubId }).from(S.matchVideos).innerJoin(S.matches, eq(S.matches.id, S.matchVideos.matchId)).where(eq(S.matchVideos.id, videoId));
  if (!v || v.club !== club.id) return { error: "Only the club that posted this video can price it." };
  await db.update(S.matchVideos).set({ priceMinor: price }).where(eq(S.matchVideos.id, videoId));
  revalidatePath("/dashboard/videos"); revalidatePath(`/watch/${videoId}`);
  return { values: { saved: String(Date.now()) } };
}

/** A fan buys a season pass: every priced video of this club, for the club's chosen number of days. */
export async function buyPass(clubId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser(); if (!user) return { error: "Sign in first." };
  const d = buySchema.safeParse(vals(fd)); if (!d.success) return { error: d.error.issues[0].message };
  const db = await getDb();
  const [c] = await db.select({ id: S.clubs.id, name: S.clubs.name, owner: S.clubs.ownerId, currency: S.clubs.currency, price: S.clubs.videoPassPriceMinor, days: S.clubs.videoPassDays, suspended: S.clubs.suspended }).from(S.clubs).where(eq(S.clubs.id, clubId));
  if (!c || c.suspended || c.price === null || !c.days) return { error: "This club has no season pass on sale." };
  if (c.owner === user.id) return { error: "You already watch your own videos." };
  if (await tooMany(`checkout:${user.id}`, 20, 36e5)) return { error: "Too many attempts. Please wait a few minutes." };
  const country = await buyerCountry(d.data.country || undefined);
  const provider = (await providersWithWallet(country || null, c.currency, { includeSandbox: isAdminEmail(user.email) })).find((p) => p.id === d.data.provider);
  if (!provider) return { error: "Choose a way to pay that works in your country." };
  const [p] = await db.insert(S.videoPasses).values({ clubId: c.id, userId: user.id, amountMinor: c.price, currency: c.currency, days: c.days }).returning();
  const res = await createPayment({ purpose: "media", userId: user.id, email: user.email, owner: { type: "user", id: user.id }, beneficiary: { type: "club", id: c.id },
    source: { type: "video_pass", id: p.id }, amountMinor: c.price, currency: c.currency, description: `${c.name} season pass (${passLabel(c.days)})`, provider, baseUrl: await origin() });
  if ("error" in res) return { error: res.error };
  redirect(res.redirect);
}

/** The club puts a season pass on sale, changes it, or takes it off sale (empty price). Passes already sold keep their terms. */
export async function setVideoPass(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser(); if (!user) return { error: "Sign in first." };
  const club = await getClubByOwner(user.id); if (!club) return { error: "Only a club can sell a season pass." };
  const raw = String(fd.get("price") ?? "").trim();
  const price = raw === "" ? null : toCents(raw), days = Number(fd.get("days"));
  const problem = passProblem(price, days); if (problem) return { error: problem };
  await (await getDb()).update(S.clubs).set({ videoPassPriceMinor: price, videoPassDays: price === null ? null : days }).where(eq(S.clubs.id, club.id));
  revalidatePath("/dashboard/videos");
  return { values: { saved: String(Date.now()) } };
}
