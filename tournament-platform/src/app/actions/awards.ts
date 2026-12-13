"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { getUser } from "@/lib/auth";
import { audit } from "@/lib/billing/server";
import { walletBalances } from "@/lib/wallet-server";
import { gsnPath, minAccountHours, nextStage, nominationProblem, nomineeKey, type Stage } from "@/lib/awards";
import { tooMany } from "@/lib/rate";
import type { FormState } from "./auth";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const refresh = () => { revalidatePath("/awards", "layout"); revalidatePath("/admin/awards"); };

async function catWithEdition(categoryId: string) {
  const [r] = await (await getDb()).select({ c: S.awardCategories, e: S.awardEditions }).from(S.awardCategories).innerJoin(S.awardEditions, eq(S.awardEditions.id, S.awardCategories.editionId)).where(eq(S.awardCategories.id, categoryId));
  return r ?? null;
}

/* ------------------------------------------------------------------ fans */

export async function nominate(categoryId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in to nominate." };
  if (!(await walletBalances(user.id)).length) return { error: NEEDS_GRANDS };
  const r = await catWithEdition(categoryId);
  if (!r || r.e.stage !== "nominations") return { error: "Nominations for this award are closed." };
  const name = str(fd, "name"), reason = str(fd, "reason"), rawLink = str(fd, "link");
  const keep = { name, reason, link: rawLink };
  const bad = nominationProblem(name, reason);
  if (bad) return { error: bad, values: keep };
  const link = rawLink ? gsnPath(rawLink) : null;
  if (rawLink && !link) return { error: "Only links to a GSN player or club page can be added. Leave it empty otherwise.", values: keep };
  if (await tooMany(`nominate:${user.id}`, 30, 864e5)) return { error: "You've made many nominations today. Try again tomorrow.", values: keep };
  const db = await getDb();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(S.awardNominations).where(and(eq(S.awardNominations.categoryId, categoryId), eq(S.awardNominations.userId, user.id)));
  if (n >= 3) return { error: "You can nominate up to 3 people in each award.", values: keep };
  const done = await db.insert(S.awardNominations).values({ categoryId, nomineeKey: nomineeKey(name, link), nomineeName: name, link, reason, userId: user.id }).onConflictDoNothing().returning();
  if (!done.length) return { error: "You've already nominated them for this award.", values: keep };
  refresh();
  return { values: { saved: String(Date.now()) } };
}

const NEEDS_GRANDS = "Voting and nominating are for GSN members who hold Grands. Top up any amount in your wallet, then come back.";

/** One vote per account per award, only while voting is open, from accounts old enough. Never for yourself. */
export async function castVote(categoryId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in to vote." };
  if (!(await walletBalances(user.id)).length) return { error: NEEDS_GRANDS };
  const r = await catWithEdition(categoryId);
  if (!r || r.e.stage !== "voting") return { error: "Voting for this award is closed." };
  const db = await getDb();
  const [u] = await db.select({ createdAt: S.users.createdAt }).from(S.users).where(eq(S.users.id, user.id));
  const hours = minAccountHours();
  if (hours > 0 && u && Date.now() - u.createdAt.getTime() < hours * 36e5) return { error: `Accounts can vote ${hours} hours after they are created. This stops a rush of new accounts deciding an award. Come back tomorrow.` };
  const [f] = await db.select().from(S.awardFinalists).where(and(eq(S.awardFinalists.id, str(fd, "finalist")), eq(S.awardFinalists.categoryId, categoryId)));
  if (!f) return { error: "Choose one of the finalists." };
  if (f.link?.startsWith("/players/")) {
    const [p] = await db.select({ userId: S.players.userId }).from(S.players).where(eq(S.players.id, f.link.slice(9)));
    if (p?.userId === user.id) return { error: "You can't vote for yourself. Pick another finalist, or leave this one to your fans." };
  }
  if (await tooMany(`awardvote:${user.id}`, 60, 36e5)) return { error: "Too many votes in a short time. Try again later." };
  const done = await db.insert(S.awardVotes).values({ categoryId, userId: user.id, finalistId: f.id }).onConflictDoNothing().returning();
  if (!done.length) return { error: "You've already voted in this award." };
  refresh();
  return { values: { saved: String(Date.now()) } };
}

/* ------------------------------------------------------------------ the panel (GSN admins) */

export async function createEdition(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admins only." };
  const name = str(fd, "name");
  if (name.length < 4) return { error: "Name the edition, for example GSN Awards 2027." };
  const weight = Number(str(fd, "jury") || "30");
  const day = str(fd, "ceremony"); const ceremonyAt = /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T18:00:00Z`) : null;
  if (!Number.isInteger(weight) || weight < 0 || weight > 100) return { error: "The jury share is a whole percentage from 0 to 100." };
  const done = await (await getDb()).insert(S.awardEditions).values({ slug: slugify(name), name, intro: str(fd, "intro").slice(0, 1200) || null, juryWeightBp: weight * 100, ceremonyAt }).onConflictDoNothing().returning();
  if (!done.length) return { error: "An edition with this name already exists." };
  await audit(admin.id, "awards.edition", `award:${done[0].id}`, { name });
  refresh();
  return { values: { saved: String(Date.now()) } };
}

export async function addCategory(editionId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admins only." };
  const db = await getDb();
  const [e] = await db.select().from(S.awardEditions).where(eq(S.awardEditions.id, editionId));
  if (!e || !["draft", "nominations"].includes(e.stage)) return { error: "Awards can be added only before nominations close." };
  const name = str(fd, "name"), kind = str(fd, "kind");
  if (name.length < 3) return { error: "Name the award, for example Player of the Year." };
  if (!["player", "club", "person", "moment"].includes(kind)) return { error: "Choose who can be nominated." };
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(S.awardCategories).where(eq(S.awardCategories.editionId, editionId));
  const done = await db.insert(S.awardCategories).values({ editionId, slug: slugify(name), name, description: str(fd, "description").slice(0, 600) || null, nomineeKind: kind, position: n }).onConflictDoNothing().returning();
  if (!done.length) return { error: "This edition already has an award with that name." };
  refresh();
  return { values: { saved: String(Date.now()) } };
}

/** Stages only move forward, one at a time, and voting needs at least two finalists in every award. */
export async function advanceStage(editionId: string): Promise<FormState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admins only." };
  const db = await getDb();
  const [e] = await db.select().from(S.awardEditions).where(eq(S.awardEditions.id, editionId));
  const to = e && nextStage(e.stage as Stage);
  if (!e || !to) return { error: "This edition is already finished." };
  const cats = await db.select().from(S.awardCategories).where(eq(S.awardCategories.editionId, e.id));
  if (to === "nominations" && !cats.length) return { error: "Add at least one award first." };
  if (to === "voting") {
    const fin = cats.length ? await db.select({ c: S.awardFinalists.categoryId, n: sql<number>`count(*)::int` }).from(S.awardFinalists).where(inArray(S.awardFinalists.categoryId, cats.map((c) => c.id))).groupBy(S.awardFinalists.categoryId) : [];
    const short = cats.filter((c) => (fin.find((x) => x.c === c.id)?.n ?? 0) < 2);
    if (short.length) return { error: `Each award needs at least two finalists before voting opens: ${short.map((c) => c.name).join(", ")}.` };
  }
  const done = await db.update(S.awardEditions).set({ stage: to }).where(and(eq(S.awardEditions.id, e.id), eq(S.awardEditions.stage, e.stage))).returning();
  if (!done.length) return { error: "Someone else moved this edition on. Refresh." };
  await audit(admin.id, "awards.stage", `award:${e.id}`, { from: e.stage, to });
  refresh();
  return { values: { saved: String(Date.now()) } };
}

/** Finalists are set while the panel shortlists; once voting opens the list is fixed. */
export async function addFinalist(categoryId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admins only." };
  const r = await catWithEdition(categoryId);
  if (!r || !["nominations", "shortlisting"].includes(r.e.stage)) return { error: "Finalists can only change before voting opens." };
  const name = str(fd, "name"); const link = str(fd, "link") ? gsnPath(str(fd, "link")) : null;
  if (name.length < 2) return { error: "Enter the finalist's name." };
  const db = await getDb();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(S.awardFinalists).where(eq(S.awardFinalists.categoryId, categoryId));
  if (n >= 8) return { error: "An award can have at most 8 finalists." };
  const done = await db.insert(S.awardFinalists).values({ categoryId, nomineeKey: str(fd, "key") || nomineeKey(name, link), name, link, blurb: str(fd, "blurb").slice(0, 300) || null, position: n }).onConflictDoNothing().returning();
  if (!done.length) return { error: "They're already a finalist." };
  refresh();
  return { values: { saved: String(Date.now()) } };
}

export async function removeFinalist(finalistId: string): Promise<FormState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admins only." };
  const db = await getDb();
  const [f] = await db.select().from(S.awardFinalists).where(eq(S.awardFinalists.id, finalistId));
  const r = f && await catWithEdition(f.categoryId);
  if (!r || !["nominations", "shortlisting"].includes(r.e.stage)) return { error: "Finalists can only change before voting opens." };
  await db.delete(S.awardFinalists).where(eq(S.awardFinalists.id, finalistId));
  refresh();
  return { values: { saved: String(Date.now()) } };
}

/** Jury points are entered after voting closes, while votes are counted, and are fixed once results are out. */
export async function setJuryPoints(finalistId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admins only." };
  const db = await getDb();
  const [f] = await db.select().from(S.awardFinalists).where(eq(S.awardFinalists.id, finalistId));
  const r = f && await catWithEdition(f.categoryId);
  if (!r || r.e.stage !== "counting") return { error: "Jury points are entered while votes are being counted." };
  const pts = Number(str(fd, "points"));
  if (!Number.isInteger(pts) || pts < 0 || pts > 1000) return { error: "Points are a whole number from 0 to 1,000." };
  await db.update(S.awardFinalists).set({ juryPoints: pts }).where(eq(S.awardFinalists.id, f.id));
  await audit(admin.id, "awards.jury", `finalist:${f.id}`, { points: pts });
  refresh();
  return { values: { saved: String(Date.now()) } };
}

export async function hideNomination(nominationId: string): Promise<FormState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admins only." };
  await (await getDb()).update(S.awardNominations).set({ hidden: true }).where(eq(S.awardNominations.id, nominationId));
  refresh();
  return { values: { saved: String(Date.now()) } };
}


export async function setCeremony(editionId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admins only." };
  const day = str(fd, "ceremony");
  if (day && !/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "Choose a date." };
  await (await getDb()).update(S.awardEditions).set({ ceremonyAt: day ? new Date(`${day}T18:00:00Z`) : null }).where(eq(S.awardEditions.id, editionId));
  refresh();
  return { values: { saved: String(Date.now()) } };
}
