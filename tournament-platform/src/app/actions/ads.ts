"use server";
/** Advertising distribution. Each step is checked here from the database; figures keep estimated and measured apart. */
import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { audit } from "@/lib/billing/server";
import { brandFor } from "@/lib/brand-data";
import { brandMemberIds } from "@/lib/sponsorship-data";
import { campaignProblem, canMovePlacement, isChannel, PLACEMENT_STATUS, proofProblem, type PlacementStatus } from "@/lib/ads";
import { clubSubscribers, placementFor } from "@/lib/ads-data";
import { notifyUser } from "@/lib/notify";
import { tooMany } from "@/lib/rate";
import type { FormState } from "./auth";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const keep = (fd: FormData) => Object.fromEntries([...fd].map(([k, v]) => [k, String(v)]));

async function clubPeople(clubId: string) {
  const db = await getDb();
  const [c] = await db.select({ ownerId: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.id, clubId));
  const admins = await db.select({ id: S.clubStaff.userId }).from(S.clubStaff).where(and(eq(S.clubStaff.clubId, clubId), eq(S.clubStaff.role, "admin")));
  return [...new Set([c?.ownerId, ...admins.map((a) => a.id)].filter(Boolean) as string[])];
}

export async function createCampaign(slug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await brandFor(slug);
  if (!ctx) return { error: "Sign in to your business first." };
  const d = { title: str(fd, "title").slice(0, 120), message: str(fd, "message").slice(0, 2000), linkUrl: str(fd, "linkUrl"), startsOn: str(fd, "startsOn"), endsOn: str(fd, "endsOn"),
    channels: fd.getAll("channel").map(String), clubs: [...new Set(fd.getAll("club").map(String))] };
  const problem = campaignProblem(d, new Date().toISOString().slice(0, 10));
  if (problem) return { error: problem, values: keep(fd) };
  if (await tooMany(`adcamp:${ctx.brand.id}`, 10, 864e5)) return { error: "You have created a lot of campaigns today. Try again tomorrow.", values: keep(fd) };
  const db = await getDb();
  // Only clubs on this business's shortlist can be invited.
  const short = await db.select({ clubId: S.brandShortlist.clubId }).from(S.brandShortlist).where(and(eq(S.brandShortlist.brandId, ctx.brand.id), inArray(S.brandShortlist.clubId, d.clubs)));
  const clubs = short.map((s) => s.clubId).filter(Boolean) as string[];
  if (!clubs.length) return { error: "Choose clubs from your shortlist.", values: keep(fd) };
  const imageKey = str(fd, "imageKey");
  const [c] = await db.insert(S.adCampaigns).values({ brandId: ctx.brand.id, title: d.title, message: d.message, linkUrl: d.linkUrl || null, imageKey: /^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(imageKey) ? imageKey : null,
    channels: d.channels.filter(isChannel), startsOn: d.startsOn, endsOn: d.endsOn, createdBy: ctx.user.id }).returning({ id: S.adCampaigns.id });
  await db.insert(S.adPlacements).values(clubs.map((clubId) => ({ campaignId: c.id, clubId }))).onConflictDoNothing();
  await audit(ctx.user.id, "ads.campaign_created", `ad_campaign:${c.id}`, { clubs: clubs.length });
  for (const clubId of clubs) for (const uid of await clubPeople(clubId)) await notifyUser(uid, { kind: "offer", title: `${ctx.brand.name} invited you to run a campaign`, body: d.title, href: "/dashboard/ads" });
  revalidatePath(`/brand/${slug}/campaigns`);
  return { values: { saved: c.id } };
}

/** Club or business moves one placement. Proof and review notes travel with the move. */
export async function movePlacement(id: string, to: PlacementStatus, _p?: FormState, fd?: FormData): Promise<FormState> {
  const ctx = await placementFor(id);
  if (!ctx) return { error: "You can't change this campaign." };
  const p = ctx.p;
  if (!canMovePlacement(p.status, to, ctx.side)) return { error: "That isn't possible now. Refresh to see the latest state." };
  const set: Partial<typeof S.adPlacements.$inferInsert> = { status: to };
  const now = new Date();
  if (to === "approved") { set.approvedAt = now; set.reachEstimated = await clubSubscribers(p.clubId); }
  if (to === "published") {
    const url = fd ? str(fd, "proofUrl") : "", note = fd ? str(fd, "proofNote").slice(0, 1000) : "";
    const problem = proofProblem(url, note); if (problem) return { error: problem, values: fd ? keep(fd) : undefined };
    Object.assign(set, { proofUrl: url || null, proofNote: note || null, publishedAt: now, reviewNote: null });
  }
  if (to === "proof_rejected") {
    const note = fd ? str(fd, "reviewNote").slice(0, 1000) : "";
    if (note.length < 5) return { error: "Say what is missing so the club can fix it." };
    set.reviewNote = note;
  }
  if (to === "verified") set.verifiedAt = now;
  const db = await getDb();
  const done = await db.update(S.adPlacements).set(set).where(and(eq(S.adPlacements.id, id), eq(S.adPlacements.status, p.status))).returning({ id: S.adPlacements.id });
  if (!done.length) return { error: "Someone else changed this just now. Refresh." };
  await audit(ctx.user.id, `ads.${to}`, `ad_placement:${id}`, { campaign: p.campaignId });
  const title = `"${ctx.c.title}": ${PLACEMENT_STATUS[to]}`;
  if (ctx.side === "club") for (const uid of await brandMemberIds(ctx.c.brandId)) await notifyUser(uid, { kind: "offer", title: `${ctx.clubName} · ${title}`, href: `/brand/${ctx.brandSlug}/campaigns` });
  else for (const uid of await clubPeople(p.clubId)) await notifyUser(uid, { kind: "offer", title: `${ctx.brandName} · ${title}`, body: set.reviewNote ?? undefined, href: "/dashboard/ads" });
  revalidatePath("/dashboard/ads"); revalidatePath(`/brand/${ctx.brandSlug}/campaigns`);
  return { values: { saved: String(Date.now()) } };
}
