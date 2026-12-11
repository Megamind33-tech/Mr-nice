"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { createSession, getUser, hashPassword } from "@/lib/auth";
import { rawValues } from "@/lib/form";
import { canTransition, defaultRules, type SportProfile, type StatusOf } from "@/lib/governance";
import { orgFor } from "@/lib/org-data";
import { clientIp, tooMany } from "@/lib/rate";
import { toCents } from "@/lib/site-data";
import { isReserved, slugify } from "@/lib/slug";
import type { FormState } from "./auth";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const AGE = z.string().regex(/^(open|U\d{1,2})$/, "Choose an age group.");

const orgSchema = z.object({
  name: z.string().trim().min(3, "Enter the organisation's name.").max(100, "The name is too long."),
  shortName: z.string().trim().max(20, "The short name is too long."),
  kind: z.enum(["association", "league_operator"], { message: "Choose what kind of organisation this is." }),
  sportId: z.string().uuid("Choose a sport."),
  country: z.string().trim().max(60),
});
const account = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters.").max(200),
});

/** Creates an association or organiser, its admin membership and, when signed out, the account. */
export async function registerOrganisation(_p: FormState, fd: FormData): Promise<FormState> {
  const values = rawValues(fd); delete values.password;
  const parsed = orgSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const d = parsed.data;
  if (await tooMany(`orgreg:${await clientIp()}`, 6, 36e5)) return { error: "Too many sign-ups from this connection. Please try again in an hour.", values };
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
  const base = slugify(d.name) || "organisation";
  let slug: string | null = null;
  for (let attempt = 0; attempt < 6 && !slug; attempt++) {
    const s = attempt === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
    if (isReserved(s)) continue;
    try {
      const userId = await db.transaction(async (tx) => {
        const uid = newAccount ? (await tx.insert(S.users).values(newAccount).returning({ id: S.users.id }))[0].id : user!.id;
        const [o] = await tx.insert(S.organizations).values({ name: d.name, shortName: d.shortName || null, kind: d.kind, sportId: d.sportId, country: d.country || null, slug: s }).returning({ id: S.organizations.id });
        await tx.insert(S.organizationMembers).values({ organizationId: o.id, userId: uid, role: "admin" });
        return uid;
      });
      if (newAccount) { await createSession(userId); user = { id: userId, email: newAccount.email }; newAccount = null; }
      slug = s;
    } catch { /* slug taken: retry with a suffix */ }
  }
  if (!slug) return { error: "Could not create the organisation. Please try again.", values };
  redirect(`/org/${slug}`);
}

const seasonSchema = z.object({
  name: z.string().trim().min(2, "Name the season, for example 2026/27.").max(40),
  startsOn: z.string().regex(DATE, "Choose a start date."),
  endsOn: z.string().regex(DATE, "Choose an end date."),
  ageCutoffOn: z.string().regex(DATE, "Choose the age cutoff date."),
}).refine((s) => s.endsOn > s.startsOn, { message: "The season must end after it starts." });

export async function createSeason(slug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await orgFor(slug, "manage_seasons");
  if (!ctx) return { error: "You cannot manage seasons for this organisation." };
  const parsed = seasonSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  const db = await getDb();
  const [dup] = await db.select({ id: S.seasons.id }).from(S.seasons).where(and(eq(S.seasons.organizationId, ctx.org.id), eq(S.seasons.name, parsed.data.name)));
  if (dup) return { error: "A season with this name already exists.", values: rawValues(fd) };
  await db.insert(S.seasons).values({ organizationId: ctx.org.id, ...parsed.data });
  revalidatePath(`/org/${slug}`);
  return { values: { saved: String(Date.now()) } };
}

export async function setSeasonStatus(slug: string, seasonId: string, to: StatusOf<"season">) {
  const ctx = await orgFor(slug, "manage_seasons");
  if (!ctx) return;
  const db = await getDb();
  const [s] = await db.select().from(S.seasons).where(and(eq(S.seasons.id, seasonId), eq(S.seasons.organizationId, ctx.org.id)));
  if (!s || !canTransition("season", s.status as StatusOf<"season">, to)) return;
  await db.update(S.seasons).set({ status: to }).where(eq(S.seasons.id, s.id));
  revalidatePath(`/org/${slug}`); revalidatePath(`/org/${slug}/seasons/${s.id}`);
}

const compSchema = z.object({
  name: z.string().trim().min(3, "Name the competition.").max(100),
  sportId: z.string().uuid("Choose a sport."),
  format: z.enum(["league", "knockout", "groups_knockout"], { message: "Choose a format." }),
  gender: z.enum(["men", "women", "mixed"], { message: "Choose who plays." }),
  ageGroup: AGE,
  tier: z.string().regex(/^(\d{1,2})?$/, "Division must be a number."),
});

export async function createCompetition(slug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await orgFor(slug, "manage_competitions");
  if (!ctx) return { error: "You cannot manage competitions for this organisation." };
  const parsed = compSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  const d = parsed.data;
  try {
    await (await getDb()).insert(S.competitions).values({ organizationId: ctx.org.id, name: d.name, slug: slugify(d.name) || "competition", sportId: d.sportId, format: d.format, gender: d.gender, ageGroup: d.ageGroup, tier: d.tier ? Number(d.tier) : null });
  } catch { return { error: "A competition with this name already exists.", values: rawValues(fd) }; }
  revalidatePath(`/org/${slug}`);
  return { values: { saved: String(Date.now()) } };
}

const editionSchema = z.object({
  competitionId: z.string().uuid("Choose a competition."),
  maxTeams: z.string().regex(/^(\d{1,3})?$/, "Maximum teams must be a number."),
  fee: z.string().trim().regex(/^(\d+(\.\d{1,2})?)?$/, "Entry fee must be a number."),
  currency: z.string().trim().regex(/^[A-Z]{3}$/, "Use a three-letter currency code, for example ZMW."),
});

/** Adds a competition to a season with the sport's default rules. */
export async function addEdition(slug: string, seasonId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await orgFor(slug, "manage_competitions");
  if (!ctx) return { error: "You cannot manage competitions for this organisation." };
  const parsed = editionSchema.safeParse({ ...Object.fromEntries(fd), currency: String(fd.get("currency") ?? "").toUpperCase() });
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  const d = parsed.data;
  const db = await getDb();
  const [season] = await db.select().from(S.seasons).where(and(eq(S.seasons.id, seasonId), eq(S.seasons.organizationId, ctx.org.id)));
  const [comp] = await db.select({ c: S.competitions, profile: S.sports.profile }).from(S.competitions).innerJoin(S.sports, eq(S.sports.id, S.competitions.sportId))
    .where(and(eq(S.competitions.id, d.competitionId), eq(S.competitions.organizationId, ctx.org.id)));
  if (!season || !comp) return { error: "Season or competition not found." };
  if (season.status === "completed" || season.status === "archived") return { error: "This season has finished." };
  try {
    await db.insert(S.competitionSeasons).values({ competitionId: comp.c.id, seasonId: season.id, rules: defaultRules(comp.profile as SportProfile), maxTeams: d.maxTeams ? Number(d.maxTeams) : null, entryFeeCents: d.fee ? toCents(d.fee) : 0, currency: d.currency });
  } catch { return { error: "This competition is already in the season.", values: rawValues(fd) }; }
  revalidatePath(`/org/${slug}/seasons/${season.id}`);
  return { values: { saved: String(Date.now()) } };
}

export async function setEditionStatus(slug: string, editionId: string, to: StatusOf<"competitionSeason">) {
  const ctx = await orgFor(slug, "manage_competitions");
  if (!ctx) return;
  const db = await getDb();
  const [row] = await db.select({ e: S.competitionSeasons }).from(S.competitionSeasons).innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
    .where(and(eq(S.competitionSeasons.id, editionId), eq(S.competitions.organizationId, ctx.org.id)));
  if (!row || !canTransition("competitionSeason", row.e.status as StatusOf<"competitionSeason">, to)) return;
  await db.update(S.competitionSeasons).set({ status: to }).where(eq(S.competitionSeasons.id, editionId));
  revalidatePath(`/org/${slug}/seasons/${row.e.seasonId}`);
}
