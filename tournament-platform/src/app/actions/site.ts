"use server";
import { cookies } from "next/headers";
import { isRefCode, normCode, promoDiscount, promoProblem, REF_COOKIE } from "@/lib/shop-checkout";

import { and, eq, gt, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { notifyFollowers } from "@/lib/notify";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireClub } from "@/lib/guard";
import type { ClubArea } from "@/lib/club-access";
import { getUser } from "@/lib/auth";
import { rawValues } from "@/lib/form";
import { toCents } from "@/lib/site-data";
import { sendEmail } from "@/lib/email";
import type { FormState } from "./auth";

const S = schema;
const key = z.string().regex(/^[a-f0-9-]{36}\.(jpg|png|webp)$/).or(z.literal("")).optional();
const price = z.string().trim().regex(/^\d+(\.\d{1,2})?$/, "Enter a price such as 45 or 45.50.").refine((v) => Number(v) <= 100000, "Price is too high.");
const url = z.string().trim().max(200).refine((v) => v === "" || /^https?:\/\//i.test(v), "Links must start with https://");

async function run<T extends z.ZodType>(schemaT: T, fd: FormData, then: (club: Awaited<ReturnType<typeof requireClub>>, d: z.infer<T>) => Promise<void>, area: ClubArea = "manage"): Promise<FormState> {
  const club = await requireClub(area);
  const parsed = schemaT.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  await then(club, parsed.data);
  revalidatePath("/dashboard/site");
  return { values: { saved: String(Date.now()) } };
}

export async function saveBranding(_p: FormState, fd: FormData) {
  return run(z.object({
    tagline: z.string().trim().max(120), email: z.string().trim().max(120), phone: z.string().trim().max(40), address: z.string().trim().max(200),
    payInstructions: z.string().trim().max(600), currency: z.string().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code such as USD."),
    logoKey: key, heroKey: key, facebook: url, instagram: url, x: url, youtube: url, tiktok: url, whatsapp: url,
  }), fd, async (club, d) => {
    const social = JSON.stringify({ facebook: d.facebook, instagram: d.instagram, x: d.x, youtube: d.youtube, tiktok: d.tiktok, whatsapp: d.whatsapp });
    await (await getDb()).update(S.clubs).set({
      tagline: d.tagline || null, email: d.email || null, phone: d.phone || null, address: d.address || null, payInstructions: d.payInstructions || null,
      currency: d.currency, social, ...(d.logoKey ? { logoKey: d.logoKey } : {}), ...(d.heroKey ? { heroKey: d.heroKey } : {}),
    }).where(eq(S.clubs.id, club.id));
    revalidatePath(`/clubs/${club.slug}`);
  });
}

export async function addPost(_p: FormState, fd: FormData) {
  return run(z.object({ title: z.string().trim().min(4, "Add a headline.").max(140), category: z.string().trim().min(2).max(24), body: z.string().trim().min(20, "Write at least a couple of sentences.").max(8000), imageKey: key }), fd,
    async (club, d) => {
      const [post] = await (await getDb()).insert(S.posts).values({ clubId: club.id, title: d.title, category: d.category, body: d.body, imageKey: d.imageKey || null }).returning({ id: S.posts.id });
      after(() => notifyFollowers(club.id, { kind: "post", title: `${club.name}: ${d.title}`, body: d.body.slice(0, 160), href: `/clubs/${club.slug}/news/${post.id}` }));
    }, "media");
}
export async function addProduct(_p: FormState, fd: FormData) {
  return run(z.object({ name: z.string().trim().min(2, "Name the product.").max(100), description: z.string().trim().max(1500), price, sizes: z.string().trim().max(60), imageKey: key, playerId: z.string().regex(/^([0-9a-f-]{36})?$/i, "Choose a player.").optional() }), fd,
    async (club, d) => {
      const db = await getDb();
      // A product can be tagged to one of the club's own players: it then shows on that player's channel.
      const [own] = d.playerId ? await db.select({ id: S.players.id }).from(S.players).where(and(eq(S.players.id, d.playerId), eq(S.players.clubId, club.id))) : [];
      await db.insert(S.products).values({ clubId: club.id, name: d.name, description: d.description || null, priceCents: toCents(d.price), sizes: d.sizes || null, imageKey: d.imageKey || null, playerId: own?.id ?? null });
    });
}
export async function addTicketEvent(_p: FormState, fd: FormData) {
  return run(z.object({ title: z.string().trim().min(3, "Name the match or event.").max(120), opponent: z.string().trim().max(80), startsAt: z.string().min(8, "Choose the date and time."), venue: z.string().trim().max(120), price, capacity: z.string().trim().regex(/^\d*$/, "Capacity must be a number.") }), fd,
    async (club, d) => {
      const when = new Date(d.startsAt);
      if (Number.isNaN(when.getTime())) throw new Error("Invalid date");
      await (await getDb()).insert(S.ticketEvents).values({ clubId: club.id, title: d.title, opponent: d.opponent || null, startsAt: when, venue: d.venue || null, priceCents: toCents(d.price), capacity: d.capacity ? Number(d.capacity) : null });
      revalidatePath("/dashboard/tickets"); revalidatePath("/tickets");
    }, "tickets");
}
export async function addCampaign(_p: FormState, fd: FormData) {
  return run(z.object({ title: z.string().trim().min(3, "Name the campaign.").max(100), description: z.string().trim().min(20, "Explain what the money is for.").max(3000), goal: z.string().trim().regex(/^(\d+(\.\d{1,2})?)?$/, "Goal must be a number."), imageKey: key, category: z.enum(["general", "infrastructure", "equipment", "travel", "development", "medical"]).default("general") }), fd,
    async (club, d) => { await (await getDb()).insert(S.campaigns).values({ clubId: club.id, title: d.title, description: d.description, goalCents: d.goal ? toCents(d.goal) : null, imageKey: d.imageKey || null, category: d.category }); });
}
export async function addSponsor(_p: FormState, fd: FormData) {
  return run(z.object({ name: z.string().trim().min(2, "Name the sponsor.").max(80), url, logoKey: key }), fd,
    async (club, d) => { await (await getDb()).insert(S.sponsors).values({ clubId: club.id, name: d.name, url: d.url || null, logoKey: d.logoKey || null }); });
}

const tables = { posts: S.posts, products: S.products, events: S.ticketEvents, campaigns: S.campaigns, sponsors: S.sponsors } as const;
/** Staff remove only what their area publishes: media its news, ticket staff the club's events. */
const REMOVE_AREA: Record<keyof typeof tables, ClubArea> = { posts: "media", events: "tickets", products: "manage", campaigns: "manage", sponsors: "manage" };
export async function removeItem(kind: keyof typeof tables, id: string) {
  if (!(kind in tables)) return;
  const club = await requireClub(REMOVE_AREA[kind]);
  const t = tables[kind];
  if (kind === "campaigns") {
    // A campaign that has taken money stays on record with its spending; the club can close it instead.
    const [given] = await (await getDb()).select({ id: S.orders.id }).from(S.orders).where(and(eq(S.orders.clubId, club.id), eq(S.orders.kind, "donation"), eq(S.orders.itemId, id), inArray(S.orders.status, ["paid", "fulfilled"]))).limit(1);
    if (given) return;
  }
  await (await getDb()).delete(t).where(and(eq(t.id, id), eq(t.clubId, club.id)));
  revalidatePath("/dashboard/site");
  if (kind === "events") { revalidatePath("/dashboard/tickets"); revalidatePath("/tickets"); }
}
export async function setOrderStatus(id: string, status: "requested" | "paid" | "fulfilled" | "cancelled") {
  const club = await requireClub();
  const [o] = await (await getDb()).update(S.orders).set({ status }).where(and(eq(S.orders.id, id), eq(S.orders.clubId, club.id))).returning({ kind: S.orders.kind });
  if (o?.kind === "ticket") {
    const { issueTickets, voidTickets } = await import("@/lib/tickets-data");
    if (status === "paid" || status === "fulfilled") await issueTickets(id); else await voidTickets(id);
  }
  revalidatePath("/dashboard/site");
}
export async function setPlayerTeam(playerId: string, team: "first" | "women" | "academy") {
  if (!["first", "women", "academy"].includes(team)) return;
  const club = await requireClub("squad");
  await (await getDb()).update(S.players).set({ team }).where(and(eq(S.players.id, playerId), eq(S.players.clubId, club.id)));
  revalidatePath("/dashboard");
}

/** Public checkout request (no account needed). Returns the order id to show payment instructions. */
const buyer = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  phone: z.string().trim().max(40),
  note: z.string().trim().max(400),
});
const EXAMPLE_REFUSAL = "This is an example club made by GSN to show how a club works. Nothing can be bought or paid here.";

export async function placeOrder(clubId: string, kind: "product" | "ticket" | "donation", itemId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const values = rawValues(fd);
  const fail = (error: string): FormState => ({ error, values });
  const b = buyer.safeParse(Object.fromEntries(fd));
  if (!b.success) return fail(b.error.issues[0].message);
  const db = await getDb();
  const [club] = await db.select().from(S.clubs).where(eq(S.clubs.id, clubId));
  if (!club) return fail("Club not found.");
  if (club.isExample) return fail(EXAMPLE_REFUSAL);
  const hourAgo = new Date(Date.now() - 36e5);
  const [{ n: recent }] = await db.select({ n: sql<number>`count(*)::int` }).from(S.orders).where(and(eq(S.orders.clubId, clubId), eq(S.orders.buyerEmail, b.data.email), gt(S.orders.createdAt, hourAgo)));
  if (recent >= 5) return fail("Too many requests from this email address. Please try again later.");
  const qty = Math.min(20, Math.max(1, Number(fd.get("quantity") ?? 1) | 0));
  let name = "", amount = 0, size: string | null = null, refId: string | null = itemId || null;

  if (kind === "product") {
    const [p] = await db.select().from(S.products).where(and(eq(S.products.id, itemId), eq(S.products.clubId, clubId), eq(S.products.active, true)));
    if (!p) return fail("This product is no longer available.");
    const sizes = (p.sizes ?? "").split(",").map((x) => x.trim()).filter(Boolean);
    size = String(fd.get("size") ?? "") || null;
    if (sizes.length && (!size || !sizes.includes(size))) return fail("Choose a size.");
    name = p.name; amount = p.priceCents * qty;
  } else if (kind === "ticket") {
    const [e] = await db.select().from(S.ticketEvents).where(and(eq(S.ticketEvents.id, itemId), eq(S.ticketEvents.clubId, clubId), eq(S.ticketEvents.active, true), eq(S.ticketEvents.status, "published")));
    if (!e) return fail("This event is no longer available.");
    if (e.capacity != null) {
      const { getTicketEvent } = await import("@/lib/site-data");
      const ev = await getTicketEvent(clubId, itemId);
      if (!ev || ev.soldOut || ev.sold + qty > (e.capacity ?? 0)) return fail("Not enough tickets left for that quantity.");
    }
    name = `${e.title} ticket`; amount = e.priceCents * qty;
  } else {
    const [c] = itemId ? await db.select().from(S.campaigns).where(and(eq(S.campaigns.id, itemId), eq(S.campaigns.clubId, clubId), eq(S.campaigns.active, true))) : [];
    const raw = String(fd.get("amount") ?? "");
    if (!/^\d+(\.\d{1,2})?$/.test(raw) || Number(raw) < 1 || Number(raw) > 100000) return fail("Enter a donation amount, for example 10.");
    name = c ? `Donation: ${c.title}` : "Donation to the club"; amount = toCents(raw); refId = c?.id ?? null;
  }
  const user = await getUser();
  // A promo code is checked here, against the database; its use is counted only if still under its limit.
  let discount = 0, promoId: string | null = null;
  const code = normCode(String(fd.get("promo") ?? ""));
  if (code) {
    const [pc] = await db.select().from(S.promoCodes).where(and(eq(S.promoCodes.clubId, clubId), eq(S.promoCodes.code, code)));
    const problem = promoProblem(pc ?? null, kind, new Date().toISOString().slice(0, 10));
    if (problem) return fail(problem);
    const took = await db.update(S.promoCodes).set({ used: sql`${S.promoCodes.used} + 1` })
      .where(and(eq(S.promoCodes.id, pc.id), sql`(${S.promoCodes.maxUses} is null or ${S.promoCodes.used} < ${S.promoCodes.maxUses})`)).returning({ id: S.promoCodes.id });
    if (!took.length) return fail("That code has been used up.");
    discount = promoDiscount(pc, amount); promoId = pc.id;
  }
  // A player's referral link, if the fan arrived through one for this club.
  const refCode = (await cookies()).get(REF_COOKIE)?.value ?? "";
  const [refLink] = isRefCode(refCode) ? await db.select({ id: S.referralLinks.id }).from(S.referralLinks).where(and(eq(S.referralLinks.code, refCode), eq(S.referralLinks.clubId, clubId), eq(S.referralLinks.active, true))) : [];
  const [row] = await db.insert(S.orders).values({
    userId: user?.id ?? null, clubId, kind, itemId: refId, itemName: name, size, quantity: kind === "donation" ? 1 : qty, amountCents: amount - discount, currency: club.currency,
    buyerName: b.data.name, buyerEmail: b.data.email, buyerPhone: b.data.phone || null, note: b.data.note || null,
    discountCents: discount, promoCodeId: promoId, referralLinkId: refLink?.id ?? null,
  }).returning({ id: S.orders.id });
  const ref = row.id.slice(0, 8).toUpperCase();
  const [owner] = await db.select({ email: S.users.email }).from(S.users).where(eq(S.users.id, club.ownerId));
  await sendEmail(b.data.email, `Your request to ${club.name} (${ref})`, `Hi ${b.data.name},\n\nWe received your request for ${name} (reference ${ref}).\n\n${club.payInstructions ?? `${club.name} will contact you with payment details.`}\n`);
  if (owner) await sendEmail(owner.email, `New ${kind} request: ${name}`, `${b.data.name} <${b.data.email}> requested ${name}. Reference ${ref}. Open your dashboard to follow up and mark it paid.`);
  return { values: { orderId: row.id } };
}

export async function setPlayerPhoto(playerId: string, photoKey: string) {
  const club = await requireClub("squad");
  if (photoKey && !/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(photoKey)) return;
  await (await getDb()).update(S.players).set({ photoKey: photoKey || null }).where(and(eq(S.players.id, playerId), eq(S.players.clubId, club.id)));
  revalidatePath("/dashboard");
  revalidatePath("/players");
}
