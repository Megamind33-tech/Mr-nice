"use server";
import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { notifyUser } from "@/lib/notify";
import { getCampaigns, toCents } from "@/lib/site-data";
import { canAskAgain, canVerify, milestoneProblem, spendProblem, type VerifyStatus } from "@/lib/campaign";
import { clubAssociations } from "@/lib/campaign-verify-data";
import { orgFor } from "@/lib/org-data";
import type { FormState } from "./auth";

const money = z.string().trim().regex(/^\d{1,7}(\.\d{1,2})?$/, "Enter an amount, for example 2500.");
const key = z.string().regex(/^[a-f0-9-]{36}\.(jpg|png|webp)$/).or(z.literal("")).optional();
const vals = (fd: FormData) => Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));

/** The campaign, with its numbers, if the signed-in user runs its club. */
async function mine(campaignId: string) {
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) return null;
  const c = (await getCampaigns(ctx.club.id, true)).find((x) => x.id === campaignId);
  return c ? { user: user!, club: ctx.club, c } : null;
}
const refresh = (slug: string, id: string) => { revalidatePath(`/dashboard/campaigns/${id}`); revalidatePath(`/clubs/${slug}/support`); revalidatePath("/dashboard/site/giving"); };

/** Tell signed-in donors to this campaign. Guests gave an email only; they are not emailed from here. */
async function tellDonors(clubId: string, campaignId: string, title: string, href: string) {
  const db = await getDb();
  const rows = await db.selectDistinct({ u: S.orders.userId }).from(S.orders)
    .where(and(eq(S.orders.clubId, clubId), eq(S.orders.kind, "donation"), eq(S.orders.itemId, campaignId), inArray(S.orders.status, ["paid", "fulfilled"])));
  for (const r of rows) if (r.u) await notifyUser(r.u, { kind: "post", title, href });
}

export async function addMilestone(campaignId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const values = vals(fd);
  const m = await mine(campaignId); if (!m) return { error: "You cannot change this campaign.", values };
  const d = z.object({ title: z.string().trim().min(3, "Say what this step pays for.").max(120), target: money }).safeParse(values);
  if (!d.success) return { error: d.error.issues[0].message, values };
  const target = toCents(d.data.target);
  const problem = milestoneProblem(m.c.goalCents, target, m.c.milestones.map((x) => x.targetCents));
  if (problem) return { error: problem, values };
  await (await getDb()).insert(S.campaignMilestones).values({ campaignId, title: d.data.title, targetCents: target });
  refresh(m.club.slug, campaignId);
}

export async function removeMilestone(campaignId: string, id: string): Promise<FormState> {
  const m = await mine(campaignId); if (!m) return { error: "You cannot change this campaign." };
  const ms = m.c.milestones.find((x) => x.id === id);
  if (ms?.deliveredAt) return { error: "A delivered step stays on record." };
  await (await getDb()).delete(S.campaignMilestones).where(and(eq(S.campaignMilestones.id, id), eq(S.campaignMilestones.campaignId, campaignId)));
  refresh(m.club.slug, campaignId);
}

export async function deliverMilestone(campaignId: string, id: string, _p: FormState, fd: FormData): Promise<FormState> {
  const values = vals(fd);
  const m = await mine(campaignId); if (!m) return { error: "You cannot change this campaign.", values };
  const note = z.string().trim().min(10, "Tell donors what was done.").max(1000).safeParse(values.note ?? "");
  if (!note.success) return { error: note.error.issues[0].message, values };
  const ms = m.c.milestones.find((x) => x.id === id);
  if (!ms) return { error: "That step is gone.", values };
  if (ms.deliveredAt) return { error: "Already marked done.", values };
  await (await getDb()).update(S.campaignMilestones).set({ deliveredAt: new Date(), deliveredNote: note.data }).where(eq(S.campaignMilestones.id, id));
  await tellDonors(m.club.id, campaignId, `${m.club.name}: "${ms.title}" is done`, `/clubs/${m.club.slug}/support`);
  refresh(m.club.slug, campaignId);
}

export async function postCampaignUpdate(campaignId: string, kind: "update" | "spend", _p: FormState, fd: FormData): Promise<FormState> {
  const values = vals(fd);
  const m = await mine(campaignId); if (!m) return { error: "You cannot change this campaign.", values };
  const d = z.object({ body: z.string().trim().min(kind === "spend" ? 5 : 20, kind === "spend" ? "Say what the money paid for." : "Write a little more for donors.").max(2000), amount: kind === "spend" ? money : z.string().optional(), receiptKey: key }).safeParse(values);
  if (!d.success) return { error: d.error.issues[0].message, values };
  const amount = kind === "spend" ? toCents(d.data.amount!) : null;
  if (amount !== null) { const p = spendProblem(m.c.raisedCents, m.c.spentCents, amount); if (p) return { error: p, values }; }
  await (await getDb()).insert(S.campaignUpdates).values({ campaignId, kind, body: d.data.body, amountCents: amount, receiptKey: d.data.receiptKey || null, authorId: m.user.id });
  await tellDonors(m.club.id, campaignId, kind === "spend" ? `${m.club.name} reported spending on ${m.c.title}` : `News from ${m.c.title}`, `/clubs/${m.club.slug}/support`);
  refresh(m.club.slug, campaignId);
}

/** News can be taken down; spending records cannot, so the books stay honest. */
export async function removeCampaignUpdate(campaignId: string, id: string): Promise<FormState> {
  const m = await mine(campaignId); if (!m) return { error: "You cannot change this campaign." };
  await (await getDb()).delete(S.campaignUpdates).where(and(eq(S.campaignUpdates.id, id), eq(S.campaignUpdates.campaignId, campaignId), eq(S.campaignUpdates.kind, "update")));
  refresh(m.club.slug, campaignId);
}

export async function setCampaignOpen(campaignId: string, open: boolean): Promise<FormState> {
  const m = await mine(campaignId); if (!m) return { error: "You cannot change this campaign." };
  await (await getDb()).update(S.campaigns).set({ active: open }).where(eq(S.campaigns.id, campaignId));
  refresh(m.club.slug, campaignId);
}

/* ----------------------------------------------------------------------------------- association verification */

/** The club asks one of its associations to verify a campaign. */
export async function askVerification(campaignId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const m = await mine(campaignId); if (!m) return { error: "That campaign is not yours." };
  const orgId = String(fd.get("org") ?? "");
  const org = (await clubAssociations(m.club.id)).find((o) => o.id === orgId);
  if (!org) return { error: "Choose an association your club is an approved member of." };
  const db = await getDb();
  const [cur] = await db.select().from(S.campaignVerifications).where(and(eq(S.campaignVerifications.campaignId, campaignId), eq(S.campaignVerifications.organizationId, org.id)));
  if (!canAskAgain((cur?.status as VerifyStatus) ?? null)) return { error: cur!.status === "verified" ? `${org.name} has already verified this campaign.` : `${org.name} has not decided yet.` };
  if (cur) await db.update(S.campaignVerifications).set({ status: "requested", note: null, requestedBy: m.user.id, decidedBy: null, decidedAt: null, createdAt: new Date() }).where(eq(S.campaignVerifications.id, cur.id));
  else await db.insert(S.campaignVerifications).values({ campaignId, organizationId: org.id, requestedBy: m.user.id });
  refresh(m.club.slug, campaignId);
  return {};
}

/** The association verifies, declines, or withdraws a verification. Needs the right to approve affiliations. */
export async function decideVerification(slug: string, id: string, to: "verified" | "declined" | "revoked", _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await orgFor(slug, "approve_affiliations"); if (!ctx) return { error: "Your role cannot decide this." };
  const note = String(fd.get("note") ?? "").trim().slice(0, 500) || null;
  if (to !== "verified" && !note) return { error: "Tell the club why." };
  const db = await getDb();
  const [v] = await db.select({ v: S.campaignVerifications, title: S.campaigns.title, owner: S.clubs.ownerId, clubSlug: S.clubs.slug }).from(S.campaignVerifications)
    .innerJoin(S.campaigns, eq(S.campaigns.id, S.campaignVerifications.campaignId)).innerJoin(S.clubs, eq(S.clubs.id, S.campaigns.clubId))
    .where(and(eq(S.campaignVerifications.id, id), eq(S.campaignVerifications.organizationId, ctx.org.id)));
  if (!v || !canVerify(v.v.status as VerifyStatus, to)) return { error: "This was already decided." };
  const done = await db.update(S.campaignVerifications).set({ status: to, note, decidedBy: ctx.user.id, decidedAt: new Date() })
    .where(and(eq(S.campaignVerifications.id, id), eq(S.campaignVerifications.status, v.v.status))).returning({ id: S.campaignVerifications.id });
  if (!done.length) return { error: "This was already decided." };
  await db.insert(S.auditLog).values({ actorId: ctx.user.id, action: `campaign.${to}`, target: `campaign:${v.v.campaignId}`, data: JSON.stringify({ org: ctx.org.id, note }) });
  const title = to === "verified" ? `${ctx.org.name} verified your campaign` : to === "declined" ? `${ctx.org.name} did not verify your campaign` : `${ctx.org.name} withdrew its verification`;
  await notifyUser(v.owner, { kind: "competition", title, body: note ? `${v.title}: ${note}` : v.title, href: `/dashboard/campaigns/${v.v.campaignId}` });
  revalidatePath(`/org/${slug}/approvals`); refresh(v.clubSlug, v.v.campaignId);
  return {};
}

/* ----------------------------------------------------------------------------------- editing */
const editSchema = z.object({
  title: z.string().trim().min(3, "Name the campaign.").max(100), description: z.string().trim().min(20, "Explain what the money is for.").max(3000),
  goal: z.string().trim().regex(/^(\d{1,7}(\.\d{1,2})?)?$/, "Goal must be a number."), category: z.enum(["general", "infrastructure", "equipment", "travel", "development", "medical"]),
});

/**
 * The club edits a campaign. Changing what an association checked (title, description, goal or category) sends
 * every verification back to waiting, so a "Verified by" mark never covers words or numbers nobody checked.
 */
export async function editCampaign(campaignId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const m = await mine(campaignId); if (!m) return { error: "That campaign is not yours." };
  const d = editSchema.safeParse(vals(fd)); if (!d.success) return { error: d.error.issues[0].message };
  const goalCents = d.data.goal ? toCents(d.data.goal) : null;
  const changed = d.data.title !== m.c.title || d.data.description !== m.c.description || goalCents !== m.c.goalCents || d.data.category !== m.c.category;
  if (!changed) return {};
  const db = await getDb();
  await db.update(S.campaigns).set({ title: d.data.title, description: d.data.description, goalCents, category: d.data.category }).where(eq(S.campaigns.id, campaignId));
  const reset = await db.update(S.campaignVerifications).set({ status: "requested", note: "The club changed the campaign after it was checked.", decidedBy: null, decidedAt: null, createdAt: new Date() })
    .where(and(eq(S.campaignVerifications.campaignId, campaignId), inArray(S.campaignVerifications.status, ["verified", "requested"]))).returning({ id: S.campaignVerifications.id });
  await db.insert(S.auditLog).values({ actorId: m.user.id, action: "campaign.edit", target: `campaign:${campaignId}`, data: JSON.stringify({ reverify: reset.length }) });
  refresh(m.club.slug, campaignId);
  return {};
}
