"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, gt } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { isAdminEmail } from "@/lib/admin";
import { getUser } from "@/lib/auth";
import { audit, buyerCountry, createPayment } from "@/lib/billing/server";
import { providersWithWallet } from "@/lib/billing/providers";
import { clubForUser } from "@/lib/club-studio";
import { tooMany } from "@/lib/rate";
import { isActive, memberLabel, pollProblem } from "@/lib/stand";
import { activateMember, myMembership, standSettings } from "@/lib/stand-server";
import type { FormState } from "./auth";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https")}://${host}`;
}
const paths = (slug: string) => { revalidatePath(`/clubs/${slug}/members`); revalidatePath("/me/memberships"); revalidatePath("/dashboard/members"); };

/** Join a club's Stand. Free clubs: the member number is given at once. Paid: after the provider confirms the year's fee. */
export async function joinStand(clubId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in to join." };
  const db = await getDb();
  const [club] = await db.select().from(S.clubs).where(eq(S.clubs.id, clubId));
  if (!club) return { error: "This club isn't on GSN." };
  if (club.isExample) return { error: "This is an example club made by GSN to show how The Stand works. Join a real club's Stand instead." };
  const set = await standSettings(club.id);
  if (!set.open) return { error: `${club.name} isn't taking new members right now.` };
  const existing = await myMembership(club.id, user.id);
  if (existing && isActive(existing) && set.feeMinor === null) return { error: `You're already member ${memberLabel(existing.memberNo!)}.` };
  if (await tooMany(`stand:${user.id}`, 20, 864e5)) return { error: "Too many attempts today. Try again tomorrow." };
  const [m] = existing ? [existing] : await db.insert(S.clubMembers).values({ clubId: club.id, userId: user.id }).onConflictDoNothing().returning();
  const member = m ?? await myMembership(club.id, user.id);
  if (!member) return { error: "Something went wrong. Try again." };
  if (member.status === "left") await db.update(S.clubMembers).set({ status: member.memberNo ? "active" : "pending" }).where(eq(S.clubMembers.id, member.id));
  if (set.feeMinor === null) {
    const done = await db.transaction((tx) => activateMember(tx, member.id, { paidUntil: null }));
    await audit(user.id, "stand.join", `club:${club.id}`, { memberNo: done?.memberNo });
    paths(club.slug);
    return { values: { saved: String(Date.now()), memberNo: String(done?.memberNo ?? "") } };
  }
  const country = await buyerCountry(str(fd, "country") || undefined);
  const provider = (await providersWithWallet(country || null, club.currency, { includeSandbox: isAdminEmail(user.email) })).find((p) => p.id === fd.get("provider"));
  if (!provider) return { error: "Choose a way to pay that works for this currency." };
  const res = await createPayment({ purpose: "membership", userId: user.id, email: user.email, owner: { type: "user", id: user.id }, beneficiary: { type: "club", id: club.id },
    source: { type: "club_membership", id: member.id }, amountMinor: set.feeMinor, currency: club.currency,
    description: `${isActive(member) ? "Renewal" : "Membership"} of ${club.name} for a year`, provider, baseUrl: await origin(), auditData: { clubId: club.id } });
  if ("error" in res) return { error: res.error };
  redirect(res.redirect);
}

export async function setOnWall(clubId: string, on: boolean): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in first." };
  const db = await getDb();
  const [c] = await db.update(S.clubMembers).set({ onWall: on }).where(and(eq(S.clubMembers.clubId, clubId), eq(S.clubMembers.userId, user.id))).returning({ id: S.clubMembers.id });
  if (!c) return { error: "You're not a member of this club." };
  const [club] = await db.select({ slug: S.clubs.slug }).from(S.clubs).where(eq(S.clubs.id, clubId));
  paths(club.slug);
  return { values: { saved: String(Date.now()) } };
}

/** Members vote once. The vote can't be changed, and only members whose membership is active can vote. */
export async function vote(pollId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in to vote." };
  const db = await getDb();
  const [poll] = await db.select().from(S.clubPolls).where(eq(S.clubPolls.id, pollId));
  if (!poll || poll.status !== "open" || poll.closesAt <= new Date()) return { error: "This vote has closed." };
  if (!isActive(await myMembership(poll.clubId, user.id))) return { error: "Only members can vote. Join the club's Stand first." };
  const optionId = str(fd, "option");
  const [opt] = await db.select().from(S.clubPollOptions).where(and(eq(S.clubPollOptions.id, optionId), eq(S.clubPollOptions.pollId, poll.id)));
  if (!opt) return { error: "Choose one of the options." };
  const done = await db.insert(S.clubPollVotes).values({ pollId: poll.id, userId: user.id, optionId: opt.id }).onConflictDoNothing().returning();
  if (!done.length) return { error: "You've already voted on this." };
  const [club] = await db.select({ slug: S.clubs.slug }).from(S.clubs).where(eq(S.clubs.id, poll.clubId));
  paths(club.slug);
  return { values: { saved: String(Date.now()) } };
}

/* ------------------------------------------------------------------ club side */

export async function saveStandSettings(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx || !user) return { error: "Only the club's owner or admins can change this." };
  const raw = str(fd, "fee");
  const fee = raw === "" ? null : Math.round(Number(raw) * 100);
  if (fee !== null && (!Number.isFinite(fee) || fee <= 0 || fee > 100_000_000)) return { error: "Enter the yearly fee as an amount, for example 20, or leave it empty for free membership." };
  const founders = Number(str(fd, "founders") || "100");
  if (!Number.isInteger(founders) || founders < 0 || founders > 100000) return { error: "Founders must be a whole number from 0 to 100,000." };
  const perks = str(fd, "perks").slice(0, 1000) || null;
  const open = fd.get("open") === "on";
  await (await getDb()).insert(S.clubStandSettings).values({ clubId: ctx.club.id, open, feeMinor: fee, founderLimit: founders, perks })
    .onConflictDoUpdate({ target: S.clubStandSettings.clubId, set: { open, feeMinor: fee, founderLimit: founders, perks, updatedAt: new Date() } });
  await audit(user.id, "stand.settings", `club:${ctx.club.id}`, { open, fee, founders });
  paths(ctx.club.slug);
  return { values: { saved: String(Date.now()) } };
}

export async function createPoll(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx || !user) return { error: "Only the club's owner or admins can start a vote." };
  const question = str(fd, "question");
  const options = String(fd.get("options") ?? "").split("\n").map((o) => o.trim()).filter(Boolean);
  const bad = pollProblem(question, options);
  if (bad) return { error: bad, values: { question, options: options.join("\n") } };
  const days = Number(str(fd, "days") || "7");
  if (!Number.isInteger(days) || days < 1 || days > 60) return { error: "A vote stays open for 1 to 60 days." };
  const db = await getDb();
  const open = await db.select({ id: S.clubPolls.id }).from(S.clubPolls).where(and(eq(S.clubPolls.clubId, ctx.club.id), eq(S.clubPolls.status, "open"), gt(S.clubPolls.closesAt, new Date())));
  if (open.length >= 3) return { error: "Three votes are already open. Close one first." };
  await db.transaction(async (tx) => {
    const [p] = await tx.insert(S.clubPolls).values({ clubId: ctx.club.id, question, details: str(fd, "details").slice(0, 1000) || null, binding: fd.get("binding") === "on",
      closesAt: new Date(Date.now() + days * 864e5), createdBy: user.id }).returning();
    await tx.insert(S.clubPollOptions).values(options.map((label, i) => ({ pollId: p.id, label, position: i })));
  });
  await audit(user.id, "stand.poll", `club:${ctx.club.id}`, { question, options });
  paths(ctx.club.slug);
  return { values: { saved: String(Date.now()) } };
}

/** Close early. A vote can't be deleted or edited once open: its result stays public. */
export async function closePoll(pollId: string): Promise<FormState> {
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx || !user) return { error: "Only the club's owner or admins can close a vote." };
  const db = await getDb();
  const [p] = await db.update(S.clubPolls).set({ status: "closed", closedAt: new Date() }).where(and(eq(S.clubPolls.id, pollId), eq(S.clubPolls.clubId, ctx.club.id), eq(S.clubPolls.status, "open"))).returning();
  if (!p) return { error: "This vote is already closed." };
  await audit(user.id, "stand.poll_close", `poll:${p.id}`);
  paths(ctx.club.slug);
  return { values: { saved: String(Date.now()) } };
}

