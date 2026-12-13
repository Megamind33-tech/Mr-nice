"use server";

/**
 * Agents and scouts, transfers, player growth and the marketplace. Every rule is checked here on the server, from the
 * database: nothing the browser sends decides who may act or what state an offer is in. No money moves here.
 */
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { createSession, getUser, hashPassword } from "@/lib/auth";
import { parseMajor, formatMoney } from "@/lib/billing/rules";
import { rawValues } from "@/lib/form";
import { notifyUser } from "@/lib/notify";
import { clientIp, tooMany } from "@/lib/rate";
import { ageOn, isReserved, slugify } from "@/lib/slug";
import { agencyFor } from "@/lib/talent-data";
import {
  agencySchema, assessmentSchema, canRepresent, canScout, listingSchema, OFFER_DAYS, parseRating, scoutReportSchema, testProblem, transferProblem, transferTermsSchema,
  TRANSFER_KINDS, type Side, type TransferAction, type TransferStatus,
} from "@/lib/talent";
import type { FormState } from "./auth";

const UUID = /^[0-9a-f-]{36}$/;
const fail = (error: string, fd?: FormData): FormState => ({ error, values: fd ? rawValues(fd) : undefined });
const saved = (): FormState => ({ values: { saved: String(Date.now()) } });

/* ------------------------------------------------------------------ helpers */

/** The clubs the signed-in user may act for: owner, or club-wide admin/secretary staff (coaches only for growth). */
/** Null for a player with no club (a free agent): no club can act for them. */
async function clubAccess(clubId: string | null, opts: { coach?: boolean } = {}) {
  const user = await getUser();
  if (!user || !clubId) return null;
  const db = await getDb();
  const [c] = await db.select({ ownerId: S.clubs.ownerId, name: S.clubs.name, currency: S.clubs.currency, suspended: S.clubs.suspended }).from(S.clubs).where(eq(S.clubs.id, clubId));
  if (!c || c.suspended) return null;
  if (c.ownerId === user.id) return { user, club: c };
  const roles = opts.coach ? ["admin", "secretary", "coach", "team_manager"] : ["admin", "secretary"];
  const [s] = await db.select({ r: S.clubStaff.role }).from(S.clubStaff).where(and(eq(S.clubStaff.clubId, clubId), eq(S.clubStaff.userId, user.id), inArray(S.clubStaff.role, roles))).limit(1);
  return s ? { user, club: c } : null;
}

/** The club the signed-in user runs (as owner or club-wide admin), for actions started from the club studio. */
async function myClub() {
  const user = await getUser();
  if (!user) return null;
  const db = await getDb();
  const [own] = await db.select({ id: S.clubs.id }).from(S.clubs).where(and(eq(S.clubs.ownerId, user.id), eq(S.clubs.suspended, false)));
  if (own) return { user, clubId: own.id };
  const [st] = await db.select({ id: S.clubStaff.clubId }).from(S.clubStaff).innerJoin(S.clubs, eq(S.clubs.id, S.clubStaff.clubId))
    .where(and(eq(S.clubStaff.userId, user.id), inArray(S.clubStaff.role, ["admin", "secretary"]), isNull(S.clubStaff.teamId), eq(S.clubs.suspended, false))).limit(1);
  return st ? { user, clubId: st.id } : null;
}

async function clubPeople(clubId: string | null) {
  if (!clubId) return [];
  const db = await getDb();
  const [o] = await db.select({ id: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.id, clubId));
  const staff = await db.select({ id: S.clubStaff.userId }).from(S.clubStaff).where(and(eq(S.clubStaff.clubId, clubId), inArray(S.clubStaff.role, ["admin", "secretary"]), isNull(S.clubStaff.teamId)));
  return [...new Set([o?.id, ...staff.map((s) => s.id)].filter(Boolean) as string[])];
}

async function agencyPeople(agencyId: string) {
  const db = await getDb();
  return (await db.select({ id: S.agencyMembers.userId }).from(S.agencyMembers).where(eq(S.agencyMembers.agencyId, agencyId))).map((m) => m.id);
}

async function notifyAll(ids: string[], n: Parameters<typeof notifyUser>[1], except?: string) {
  for (const id of new Set(ids)) if (id !== except) await notifyUser(id, n);
}

async function publicPlayer(playerId: string) {
  if (!UUID.test(playerId)) return null;
  const db = await getDb();
  const [p] = await db.select({ id: S.players.id, name: S.players.name, clubId: S.players.clubId, userId: S.players.userId, dateOfBirth: S.players.dateOfBirth, guardianConsent: S.players.guardianConsent, hidden: S.players.hidden, openToOffers: S.players.openToOffers, suspended: S.clubs.suspended })
    .from(S.players).innerJoin(S.clubs, eq(S.clubs.id, S.players.clubId)).where(eq(S.players.id, playerId));
  if (!p || p.hidden || p.suspended) return null;
  if (ageOn(p.dateOfBirth) < 18 && !p.guardianConsent) return null; // minors without guardian consent are never reachable
  return p;
}

/* ------------------------------------------------------------------ agencies */

const account = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters for your password."),
});

export async function registerAgency(_p: FormState, fd: FormData): Promise<FormState> {
  const values = rawValues(fd); delete values.password;
  const parsed = agencySchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const d = parsed.data;
  if (await tooMany(`agencyreg:${await clientIp()}`, 6, 36e5)) return { error: "Too many sign-ups from this connection. Please try again in an hour.", values };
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
  const base = slugify(d.name) || "agency";
  let slug: string | null = null;
  for (let attempt = 0; attempt < 6 && !slug; attempt++) {
    const s = attempt === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
    if (isReserved(s)) continue;
    try {
      const userId = await db.transaction(async (tx) => {
        const uid = newAccount ? (await tx.insert(S.users).values(newAccount).returning({ id: S.users.id }))[0].id : user!.id;
        const [a] = await tx.insert(S.agencies).values({ slug: s, name: d.name, kind: d.kind, contactEmail: d.contactEmail, licenceNumber: d.licenceNumber || null, licenceAuthority: d.licenceAuthority || null, country: d.country || null, about: d.about || null }).returning({ id: S.agencies.id });
        await tx.insert(S.agencyMembers).values({ agencyId: a.id, userId: uid, role: "admin" });
        return uid;
      });
      if (newAccount) { await createSession(userId); user = { id: userId, email: newAccount.email }; newAccount = null; }
      slug = s;
    } catch { /* slug taken: retry with a suffix */ }
  }
  if (!slug) return { error: "Could not create the agency. Please try again.", values };
  redirect(`/agency/${slug}`);
}

export async function updateAgency(slug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await agencyFor(slug);
  if (!ctx || ctx.role !== "admin") return fail("Only an agency admin can change the profile.");
  const parsed = agencySchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail(parsed.error.issues[0].message, fd);
  const d = parsed.data;
  const licenceChanged = (d.licenceNumber || null) !== ctx.agency.licenceNumber || (d.licenceAuthority || null) !== ctx.agency.licenceAuthority;
  await (await getDb()).update(S.agencies).set({
    name: d.name, kind: d.kind, contactEmail: d.contactEmail, licenceNumber: d.licenceNumber || null, licenceAuthority: d.licenceAuthority || null, country: d.country || null, about: d.about || null,
    ...(licenceChanged ? { verifiedAt: null } : {}), // a new licence is checked again
  }).where(eq(S.agencies.id, ctx.agency.id));
  revalidatePath(`/agency/${slug}`, "layout");
  return saved();
}

export async function addAgencyMember(slug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await agencyFor(slug);
  if (!ctx || ctx.role !== "admin") return fail("Only an agency admin can add people.");
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const role = fd.get("role") === "admin" ? "admin" : "member";
  const db = await getDb();
  const [u] = await db.select({ id: S.users.id }).from(S.users).where(eq(S.users.email, email));
  if (!u) return { error: "No account uses that email yet. Ask them to sign up first, then add them here.", values: { email } };
  await db.insert(S.agencyMembers).values({ agencyId: ctx.agency.id, userId: u.id, role }).onConflictDoUpdate({ target: [S.agencyMembers.agencyId, S.agencyMembers.userId], set: { role } });
  revalidatePath(`/agency/${slug}/settings`);
  return saved();
}

export async function removeAgencyMember(slug: string, userId: string): Promise<FormState> {
  const ctx = await agencyFor(slug);
  if (!ctx || ctx.role !== "admin") return fail("Only an agency admin can remove people.");
  if (userId === ctx.user.id) return fail("You cannot remove yourself.");
  await (await getDb()).delete(S.agencyMembers).where(and(eq(S.agencyMembers.agencyId, ctx.agency.id), eq(S.agencyMembers.userId, userId)));
  revalidatePath(`/agency/${slug}/settings`);
}

export async function verifyAgency(agencyId: string, on: boolean): Promise<FormState> {
  if (!(await requireAdmin())) return fail("Only platform admins can verify agencies.");
  const db = await getDb();
  const [a] = await db.update(S.agencies).set({ verifiedAt: on ? new Date() : null }).where(eq(S.agencies.id, agencyId)).returning({ name: S.agencies.name, slug: S.agencies.slug, id: S.agencies.id });
  if (a && on) await notifyAll(await agencyPeople(a.id), { kind: "agent", title: `${a.name} is verified`, body: "Your licence was checked. You can now represent players.", href: `/agency/${a.slug}` });
  revalidatePath("/admin/agencies");
}

/* ------------------------------------------------------------------ shortlist and scouting */

export async function toggleAgencyShortlist(slug: string, playerId: string): Promise<FormState> {
  const ctx = await agencyFor(slug);
  if (!ctx) return fail("Sign in to your agency first.");
  if (!(await publicPlayer(playerId))) return fail("This player is not available.");
  const db = await getDb();
  const gone = await db.delete(S.agencyShortlist).where(and(eq(S.agencyShortlist.agencyId, ctx.agency.id), eq(S.agencyShortlist.playerId, playerId))).returning({ p: S.agencyShortlist.playerId });
  if (!gone.length) await db.insert(S.agencyShortlist).values({ agencyId: ctx.agency.id, playerId });
  revalidatePath(`/agency/${slug}`, "layout");
}

export async function setShortlistStage(slug: string, playerId: string, stage: string): Promise<FormState> {
  const ctx = await agencyFor(slug);
  if (!ctx) return fail("Sign in to your agency first.");
  if (!["watch", "scouted", "contacted", "trial"].includes(stage)) return fail("Choose a stage.");
  await (await getDb()).update(S.agencyShortlist).set({ stage }).where(and(eq(S.agencyShortlist.agencyId, ctx.agency.id), eq(S.agencyShortlist.playerId, playerId)));
  revalidatePath(`/agency/${slug}/shortlist`);
}

export async function saveShortlistNote(slug: string, playerId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await agencyFor(slug);
  if (!ctx) return fail("Sign in to your agency first.");
  const note = String(fd.get("note") ?? "").trim().slice(0, 500);
  await (await getDb()).update(S.agencyShortlist).set({ note: note || null }).where(and(eq(S.agencyShortlist.agencyId, ctx.agency.id), eq(S.agencyShortlist.playerId, playerId)));
  revalidatePath(`/agency/${slug}/shortlist`);
  return saved();
}

export async function createScoutReport(slug: string, playerId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await agencyFor(slug);
  if (!ctx) return fail("Sign in to your agency first.");
  if (!canScout(ctx.agency.kind)) return fail("Turn on scouting for your agency in Profile and team to write reports.");
  const player = await publicPlayer(playerId);
  if (!player) return fail("This player is not available.");
  const parsed = scoutReportSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail(parsed.error.issues[0].message, fd);
  const d = parsed.data;
  if (d.watchedOn > new Date().toISOString().slice(0, 10)) return fail("The date you watched them cannot be in the future.", fd);
  const db = await getDb();
  await db.insert(S.scoutReports).values({ agencyId: ctx.agency.id, playerId, authorId: ctx.user.id, ...d });
  await db.insert(S.agencyShortlist).values({ agencyId: ctx.agency.id, playerId, stage: "scouted" })
    .onConflictDoUpdate({ target: [S.agencyShortlist.agencyId, S.agencyShortlist.playerId], set: { stage: sql`case when ${S.agencyShortlist.stage} = 'watch' then 'scouted' else ${S.agencyShortlist.stage} end` } });
  if (d.sharedWithClub) await notifyAll(await clubPeople(player.clubId), { kind: "agent", title: `${ctx.agency.name} shared a scouting report on ${player.name}`, href: "/dashboard/scouting" });
  revalidatePath(`/agency/${slug}`, "layout");
  redirect(`/agency/${slug}/reports`);
}

/* ------------------------------------------------------------------ representation */

export async function requestRepresentation(slug: string, playerId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await agencyFor(slug);
  if (!ctx) return fail("Sign in to your agency first.");
  if (!canRepresent(ctx.agency.kind)) return fail("Only player agents can represent players. Scouting agencies can shortlist and report.");
  if (!ctx.agency.verifiedAt) return fail("Your licence has not been verified yet. You can ask to represent players once it is.");
  const player = await publicPlayer(playerId);
  if (!player) return fail("This player is not available.");
  const message = String(fd.get("message") ?? "").trim();
  if (message.length < 30) return fail("Tell the player who you are and what you will do for them, in at least a couple of sentences.", fd);
  if (message.length > 1500) return fail("Keep the message under 1500 characters.", fd);
  if (await tooMany(`repreq:${ctx.agency.id}`, 30, 864e5)) return fail("You have sent a lot of requests today. Please try again tomorrow.", fd);
  const db = await getDb();
  const [busy] = await db.select({ agencyId: S.representations.agencyId, status: S.representations.status }).from(S.representations)
    .where(and(eq(S.representations.playerId, playerId), inArray(S.representations.status, ["requested", "active"])));
  if (busy?.status === "active") return fail(busy.agencyId === ctx.agency.id ? "You already represent this player." : "This player already has an agent.", fd);
  if (busy?.agencyId === ctx.agency.id) return fail("You have already asked. Wait for the player's answer.", fd);
  const [r] = await db.insert(S.representations).values({ agencyId: ctx.agency.id, playerId, message, requestedBy: ctx.user.id }).returning({ id: S.representations.id });
  // the player answers if they run their profile; otherwise their club passes the request on
  const to = player.userId ? [player.userId] : await clubPeople(player.clubId);
  await notifyAll(to, { kind: "agent", title: `${ctx.agency.name} wants to represent ${player.name}`, body: message, href: player.userId ? "/player/agents" : "/dashboard/agents" });
  revalidatePath(`/agency/${slug}`, "layout");
  return { values: { saved: r.id } };
}

/** The player accepts or declines (only the player, from their own account). */
export async function answerRepresentation(repId: string, accept: boolean): Promise<FormState> {
  const user = await getUser();
  if (!user || !UUID.test(repId)) return fail("Sign in first.");
  const db = await getDb();
  const [r] = await db.select({ r: S.representations, p: { userId: S.players.userId, name: S.players.name, dateOfBirth: S.players.dateOfBirth, clubId: S.players.clubId }, agency: S.agencies.name, slug: S.agencies.slug, verified: S.agencies.verifiedAt })
    .from(S.representations).innerJoin(S.players, eq(S.players.id, S.representations.playerId)).innerJoin(S.agencies, eq(S.agencies.id, S.representations.agencyId)).where(eq(S.representations.id, repId));
  if (!r || r.p.userId !== user.id) return fail("Only the player can answer this.");
  if (r.r.status !== "requested") return fail("This request was already answered.");
  if (!accept) {
    await db.update(S.representations).set({ status: "declined" }).where(eq(S.representations.id, repId));
  } else {
    if (!r.verified) return fail("This agency's licence is no longer verified.");
    const minor = ageOn(r.p.dateOfBirth) < 18;
    const ready = !minor || Boolean(r.r.guardianConsentAt);
    try {
      await db.update(S.representations).set({ playerConsentAt: new Date(), status: ready ? "active" : "requested" }).where(eq(S.representations.id, repId));
    } catch { return fail("You already have an agent. End that first in Agents."); }
    if (minor && !ready) await notifyAll(await clubPeople(r.p.clubId), { kind: "agent", title: `Guardian consent needed: ${r.p.name} and ${r.agency}`, body: "The player agreed. Record the parent or guardian's consent to finish.", href: "/dashboard/agents" });
  }
  await notifyAll(await agencyPeople(r.r.agencyId), { kind: "agent", title: `${r.p.name} ${accept ? "accepted" : "declined"} your request`, href: `/agency/${r.slug}/clients` });
  revalidatePath("/player/agents");
}

/** A minor's club records that a parent or guardian signed the representation agreement. */
export async function recordRepGuardian(repId: string, _p: FormState, fd: FormData): Promise<FormState> {
  if (!UUID.test(repId)) return fail("Not found.");
  const name = String(fd.get("guardianName") ?? "").trim();
  if (name.length < 3) return fail("Enter the parent or guardian's full name.", fd);
  if (fd.get("signed") !== "on") return fail("Confirm you hold the guardian's signed consent.", fd);
  const db = await getDb();
  const [r] = await db.select({ r: S.representations, clubId: S.players.clubId, name: S.players.name, dob: S.players.dateOfBirth, userId: S.players.userId }).from(S.representations)
    .innerJoin(S.players, eq(S.players.id, S.representations.playerId)).where(eq(S.representations.id, repId));
  if (!r || r.r.status !== "requested") return fail("This request is not waiting for consent.");
  const ctx = await clubAccess(r.clubId);
  if (!ctx) return fail("Only the player's club can record guardian consent.");
  const player = Boolean(r.r.playerConsentAt) || !r.userId; // an unclaimed profile: the guardian answers for the minor
  try {
    await db.update(S.representations).set({ guardianName: name, guardianConsentAt: new Date(), guardianRecordedBy: ctx.user.id, ...(player ? { status: "active", playerConsentAt: r.r.playerConsentAt ?? new Date() } : {}) }).where(eq(S.representations.id, repId));
  } catch { return fail("This player already has an agent."); }
  await notifyAll(await agencyPeople(r.r.agencyId), { kind: "agent", title: `Guardian consent recorded for ${r.name}`, href: "/agency" });
  revalidatePath("/dashboard/agents");
  return saved();
}

/** An adult player whose profile is not claimed answers through the club, which confirms it holds the signed agreement. */
export async function clubAnswerRepresentation(repId: string, accept: boolean): Promise<FormState> {
  if (!UUID.test(repId)) return fail("Not found.");
  const db = await getDb();
  const [r] = await db.select({ r: S.representations, clubId: S.players.clubId, userId: S.players.userId, dob: S.players.dateOfBirth, name: S.players.name }).from(S.representations)
    .innerJoin(S.players, eq(S.players.id, S.representations.playerId)).where(eq(S.representations.id, repId));
  if (!r || r.r.status !== "requested") return fail("This request was already answered.");
  if (r.userId) return fail("The player runs their own profile and answers this themselves.");
  if (ageOn(r.dob) < 18 && accept) return fail("For a player under 18, record the guardian's consent instead.");
  const ctx = await clubAccess(r.clubId);
  if (!ctx) return fail("Only the player's club can answer for them.");
  try {
    await db.update(S.representations).set(accept ? { status: "active", playerConsentAt: new Date() } : { status: "declined" }).where(eq(S.representations.id, repId));
  } catch { return fail("This player already has an agent."); }
  await notifyAll(await agencyPeople(r.r.agencyId), { kind: "agent", title: `${r.name} ${accept ? "accepted" : "declined"} your request`, href: "/agency" });
  revalidatePath("/dashboard/agents");
}

/** Either side can end an active representation, or the agency can withdraw a request. */
export async function endRepresentation(repId: string): Promise<FormState> {
  const user = await getUser();
  if (!user || !UUID.test(repId)) return fail("Sign in first.");
  const db = await getDb();
  const [r] = await db.select({ r: S.representations, userId: S.players.userId, name: S.players.name, clubId: S.players.clubId }).from(S.representations).innerJoin(S.players, eq(S.players.id, S.representations.playerId)).where(eq(S.representations.id, repId));
  if (!r || !["requested", "active"].includes(r.r.status)) return fail("This is already closed.");
  const members = await agencyPeople(r.r.agencyId);
  const isAgency = members.includes(user.id), isPlayer = r.userId === user.id, isClub = !r.userId && Boolean(await clubAccess(r.clubId));
  if (!isAgency && !isPlayer && !isClub) return fail("You cannot change this.");
  await db.update(S.representations).set(r.r.status === "active" ? { status: "ended", endedAt: new Date() } : { status: "declined" }).where(eq(S.representations.id, repId));
  await notifyAll(isAgency ? (r.userId ? [r.userId] : await clubPeople(r.clubId)) : members, { kind: "agent", title: `Representation of ${r.name} ended`, href: isAgency ? "/player/agents" : "/agency" });
  revalidatePath("/player/agents"); revalidatePath("/dashboard/agents");
}

/* ------------------------------------------------------------------ transfers */

function termsFrom(fd: FormData, currency: string) {
  const parsed = transferTermsSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message } as const;
  const d = parsed.data;
  let fee = 0;
  if (d.kind !== "free") {
    if (d.kind === "loan" && (!d.fee || d.fee === "0")) fee = 0;
    else {
      const v = parseMajor(d.fee, currency);
      if (v == null) return { error: `Enter the fee in ${currency}, for example 25000.` } as const;
      fee = v;
    }
  }
  if (d.kind === "permanent" && fee === 0) return { error: "A permanent transfer has a fee. Choose free transfer if there is none." } as const;
  if (d.loanEndsOn && d.loanEndsOn <= new Date().toISOString().slice(0, 10)) return { error: "The loan must end in the future." } as const;
  return { terms: { kind: d.kind, feeMinor: fee, loanEndsOn: d.kind === "loan" ? d.loanEndsOn : null, sellOnPercent: d.kind === "permanent" ? d.sellOnPercent : 0, terms: d.terms || null } } as const;
}

export async function sendTransferOffer(playerId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const me = await myClub();
  if (!me) return fail("Sign in with your club account to make an offer.");
  const player = await publicPlayer(playerId);
  if (!player) return fail("This player is not available.", fd);
  if (!player.openToOffers) return fail("This player's club has not opened them to offers.", fd);
  if (player.clubId === me.clubId) return fail("This is your own player.", fd);
  if (!player.clubId) return fail("This player has no club, so there is no transfer fee to agree. Contact them or their agent directly.", fd);
  const sellerClubId = player.clubId;
  const db = await getDb();
  const [seller] = await db.select({ currency: S.clubs.currency, name: S.clubs.name }).from(S.clubs).where(eq(S.clubs.id, sellerClubId));
  const [buyer] = await db.select({ name: S.clubs.name }).from(S.clubs).where(eq(S.clubs.id, me.clubId));
  const t = termsFrom(fd, seller.currency); // fees are in the selling club's currency
  if ("error" in t) return fail(t.error!, fd);
  if (await tooMany(`transfer:${me.clubId}`, 20, 864e5)) return fail("You have sent a lot of offers today. Please try again tomorrow.", fd);
  const [rep] = await db.select({ agencyId: S.representations.agencyId }).from(S.representations).where(and(eq(S.representations.playerId, playerId), eq(S.representations.status, "active")));
  let id: string;
  try {
    id = await db.transaction(async (tx) => {
      const [o] = await tx.insert(S.transferOffers).values({ playerId, sellerClubId, buyerClubId: me.clubId, agencyId: rep?.agencyId ?? null, currency: seller.currency, ...t.terms, turn: "seller", expiresAt: new Date(Date.now() + OFFER_DAYS * 864e5), createdBy: me.user.id }).returning({ id: S.transferOffers.id });
      await tx.insert(S.transferEvents).values({ offerId: o.id, userId: me.user.id, side: "buyer", action: "offer", feeMinor: t.terms.feeMinor, note: t.terms.terms });
      return o.id;
    });
  } catch { return fail("You already have an open offer for this player. Continue it from Transfers.", fd); }
  const what = `${TRANSFER_KINDS[t.terms.kind]}${t.terms.feeMinor ? ` · ${formatMoney(t.terms.feeMinor, seller.currency)}` : ""}`;
  await notifyAll(await clubPeople(player.clubId), { kind: "transfer", title: `${buyer.name} made an offer for ${player.name}`, body: what, href: `/transfers/offers/${id}` });
  if (rep) await notifyAll(await agencyPeople(rep.agencyId), { kind: "transfer", title: `Offer for your client ${player.name}`, body: `${buyer.name}: ${what}`, href: `/transfers/offers/${id}` });
  revalidatePath("/dashboard/transfers");
  redirect(`/transfers/offers/${id}`);
}

/** Who the signed-in user is on this offer: buyer club, seller club, the player, a member of the player's agency, or nobody. */
export async function transferRole(offer: { sellerClubId: string; buyerClubId: string; playerId: string; agencyId: string | null }) {
  const user = await getUser();
  if (!user) return null;
  if (await clubAccess(offer.buyerClubId)) return "buyer" as const;
  if (await clubAccess(offer.sellerClubId)) return "seller" as const;
  const db = await getDb();
  const [p] = await db.select({ userId: S.players.userId }).from(S.players).where(eq(S.players.id, offer.playerId));
  if (p?.userId === user.id) return "player" as const;
  if (offer.agencyId && (await agencyPeople(offer.agencyId)).includes(user.id)) return "agency" as const;
  return null;
}

export async function moveTransfer(offerId: string, action: TransferAction, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user || !UUID.test(offerId)) return fail("Sign in first.");
  const db = await getDb();
  const [o] = await db.select({ o: S.transferOffers, player: S.players }).from(S.transferOffers).innerJoin(S.players, eq(S.players.id, S.transferOffers.playerId)).where(eq(S.transferOffers.id, offerId));
  if (!o) return fail("Offer not found.");
  const role = await transferRole(o.o);
  if (!role || role === "agency") return fail("Only the two clubs and the player can act on this offer. Agents follow it here and advise their client.");
  const minor = ageOn(o.player.dateOfBirth) < 18;
  // the selling club answers for the player only when the player has no account (recording their signed consent)
  const actor: Side | "player" = role;
  if ((action === "consent" || action === "refuse") && role === "seller" && o.player.userId) return fail(`${o.player.name} runs their own profile and answers this themselves.`);
  if ((action === "consent" || action === "refuse") && role === "seller" && fd.get("signed") !== "on") return fail("Confirm you hold the player's signed agreement.");
  const problem = transferProblem({ status: o.o.status as TransferStatus, turn: o.o.turn as Side, expiresAt: o.o.expiresAt, playerConsentAt: o.o.playerConsentAt, guardianConsentAt: o.o.guardianConsentAt }, action, actor, minor);
  if (problem) return fail(problem);
  const note = String(fd.get("note") ?? "").trim().slice(0, 1000) || null;
  const now = new Date();
  const side = role;
  const ev = (patch: Partial<typeof S.transferOffers.$inferInsert>, feeMinor?: number | null) => db.transaction(async (tx) => {
    // the WHERE re-checks the state read above, so two clicks or two people cannot both move it
    const moved = await tx.update(S.transferOffers).set({ ...patch, updatedAt: now }).where(and(eq(S.transferOffers.id, offerId), eq(S.transferOffers.status, o.o.status), eq(S.transferOffers.turn, o.o.turn), sql`date_trunc('milliseconds', ${S.transferOffers.updatedAt}) = date_trunc('milliseconds', ${o.o.updatedAt}::timestamp)`)).returning({ id: S.transferOffers.id });
    if (!moved.length) throw new Error("stale");
    await tx.insert(S.transferEvents).values({ offerId, userId: user.id, side, action, feeMinor: feeMinor ?? null, note });
  });
  try {
    switch (action) {
      case "accept": await ev({ status: "agreed" }, o.o.feeMinor); break;
      case "decline": await ev({ status: "declined" }); break;
      case "withdraw": await ev({ status: "withdrawn" }); break;
      case "counter": {
        const t = termsFrom(fd, o.o.currency);
        if ("error" in t) return fail(t.error!, fd);
        await ev({ ...t.terms, turn: o.o.turn === "seller" ? "buyer" : "seller", expiresAt: new Date(Date.now() + OFFER_DAYS * 864e5) }, t.terms.feeMinor);
        break;
      }
      case "consent": await ev({ playerConsentAt: now, playerConsentBy: user.id }); break;
      case "refuse": await ev({ status: "player_declined" }); break;
      case "guardian": {
        const name = String(fd.get("guardianName") ?? "").trim();
        if (name.length < 3) return fail("Enter the parent or guardian's full name.", fd);
        if (fd.get("signed") !== "on") return fail("Confirm you hold the guardian's signed consent.", fd);
        await ev({ guardianName: name, guardianConsentAt: now, guardianRecordedBy: user.id });
        break;
      }
      case "complete": {
        await db.transaction(async (tx) => {
          const moved = await tx.update(S.transferOffers).set({ status: "completed", completedAt: now, updatedAt: now })
            .where(and(eq(S.transferOffers.id, offerId), eq(S.transferOffers.status, "agreed"), sql`date_trunc('milliseconds', ${S.transferOffers.updatedAt}) = date_trunc('milliseconds', ${o.o.updatedAt}::timestamp)`)).returning({ id: S.transferOffers.id });
          if (!moved.length) throw new Error("stale");
          await tx.insert(S.transferEvents).values({ offerId, userId: user.id, side, action, note });
          // the player moves: new club, off the market, first team until the new club places them
          await tx.update(S.players).set({ clubId: o.o.buyerClubId, openToOffers: false, shirtNumber: null, team: "first" }).where(and(eq(S.players.id, o.player.id), eq(S.players.clubId, o.o.sellerClubId)));
          // their association registrations with the old club end; the new club registers them again
          await tx.update(S.playerRegistrations).set({ status: "ended", endedAt: now }).where(and(eq(S.playerRegistrations.playerId, o.player.id), inArray(S.playerRegistrations.status, ["pending", "approved"])));
          // every other open offer for this player closes
          await tx.update(S.transferOffers).set({ status: "withdrawn", updatedAt: now }).where(and(eq(S.transferOffers.playerId, o.player.id), inArray(S.transferOffers.status, ["negotiating", "agreed"])));
        });
        break;
      }
    }
  } catch { return fail("Someone else moved this offer a moment ago. Refresh to see where it stands."); }
  const [buyer] = await db.select({ name: S.clubs.name }).from(S.clubs).where(eq(S.clubs.id, o.o.buyerClubId));
  const LABEL: Record<TransferAction, string> = { accept: "accepted the terms", counter: "made a counter-offer", decline: "declined the offer", withdraw: "withdrew the offer", consent: "agreed to the move", refuse: "said no to the move", guardian: "recorded guardian consent", complete: "completed the transfer" };
  const who = role === "player" ? o.player.name : role === "buyer" ? buyer.name : "The selling club";
  const href = `/transfers/offers/${offerId}`;
  const people = [...(await clubPeople(o.o.buyerClubId)), ...(await clubPeople(o.o.sellerClubId)), ...(o.o.agencyId ? await agencyPeople(o.o.agencyId) : [])];
  if (o.player.userId && (action === "accept" || action === "complete" || action === "guardian")) people.push(o.player.userId);
  await notifyAll(people, { kind: "transfer", title: `${o.player.name}: ${who} ${LABEL[action]}`, body: action === "accept" ? (o.player.userId ? "The player is asked to agree next." : "The selling club records the player's agreement next.") : undefined, href }, user.id);
  revalidatePath(href); revalidatePath("/dashboard/transfers"); revalidatePath("/player/transfers");
  if (action === "complete") { revalidatePath(`/players/${o.player.id}`); revalidatePath("/dashboard/squad"); }
  return saved();
}

/* ------------------------------------------------------------------ growth: match lines, tests, coach reports */

export async function setMatchLine(matchId: string, playerId: string, _p: FormState, fd: FormData): Promise<FormState> {
  if (!UUID.test(matchId) || !UUID.test(playerId)) return fail("Not found.");
  const db = await getDb();
  const [m] = await db.select({ clubId: S.matches.clubId, opp: S.matches.opponentClubId }).from(S.matches).where(eq(S.matches.id, matchId));
  const [pl] = await db.select({ clubId: S.players.clubId }).from(S.players).where(eq(S.players.id, playerId));
  // The posting club, or (for official fixture results) the other club, each for its own players.
  if (!m || !pl || (pl.clubId !== m.clubId && pl.clubId !== m.opp) || !(await clubAccess(pl.clubId, { coach: true }))) return fail("Only the player's club in this match can change it.");
  const mins = String(fd.get("minutes") ?? "").trim();
  const minutes = mins === "" ? null : Number(mins);
  if (minutes !== null && (!Number.isInteger(minutes) || minutes < 0 || minutes > 130)) return fail("Minutes are a whole number from 0 to 130.");
  const rating = parseRating(String(fd.get("rating") ?? ""));
  if (rating === undefined) return fail("Ratings run from 1.0 to 10.0, for example 7.5.");
  const done = await db.update(S.matchPlayers).set({ minutes, rating }).where(and(eq(S.matchPlayers.matchId, matchId), eq(S.matchPlayers.playerId, playerId))).returning({ p: S.matchPlayers.playerId });
  if (!done.length) return fail("This player is not on that match sheet.");
  revalidatePath(`/dashboard/development/${playerId}`);
  return saved();
}

export async function recordTest(playerId: string, _p: FormState, fd: FormData): Promise<FormState> {
  if (!UUID.test(playerId)) return fail("Not found.");
  const db = await getDb();
  const [p] = await db.select({ clubId: S.players.clubId }).from(S.players).where(eq(S.players.id, playerId));
  const ctx = p && (await clubAccess(p.clubId, { coach: true }));
  if (!ctx) return fail("Only the player's club can record tests.");
  const test = String(fd.get("test") ?? ""), value = Number(String(fd.get("value") ?? "").replace(",", "."));
  const testedOn = String(fd.get("testedOn") ?? "");
  const problem = testProblem(test, value);
  if (problem) return fail(problem, fd);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(testedOn) || testedOn > new Date().toISOString().slice(0, 10)) return fail("Enter the test date (not in the future).", fd);
  await db.insert(S.playerTests).values({ playerId, clubId: p.clubId!, test, value, testedOn, recordedBy: ctx.user.id });
  revalidatePath(`/dashboard/development/${playerId}`);
  return { values: { saved: String(Date.now()), test } };
}

export async function deleteTest(testId: string): Promise<FormState> {
  if (!UUID.test(testId)) return fail("Not found.");
  const db = await getDb();
  const [t] = await db.select({ clubId: S.playerTests.clubId, playerId: S.playerTests.playerId }).from(S.playerTests).where(eq(S.playerTests.id, testId));
  if (!t || !(await clubAccess(t.clubId, { coach: true }))) return fail("Only the club that recorded it can remove it.");
  await db.delete(S.playerTests).where(eq(S.playerTests.id, testId));
  revalidatePath(`/dashboard/development/${t.playerId}`);
}

export async function recordAssessment(playerId: string, _p: FormState, fd: FormData): Promise<FormState> {
  if (!UUID.test(playerId)) return fail("Not found.");
  const db = await getDb();
  const [p] = await db.select({ clubId: S.players.clubId, userId: S.players.userId, name: S.players.name }).from(S.players).where(eq(S.players.id, playerId));
  const ctx = p && (await clubAccess(p.clubId, { coach: true }));
  if (!ctx) return fail("Only the player's club can write development reports.");
  const parsed = assessmentSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail(parsed.error.issues[0].message, fd);
  if (parsed.data.assessedOn > new Date().toISOString().slice(0, 10)) return fail("The date cannot be in the future.", fd);
  await db.insert(S.playerAssessments).values({ playerId, clubId: p.clubId!, coachId: ctx.user.id, ...parsed.data });
  if (p.userId) await notifyUser(p.userId, { kind: "post", title: "Your coach wrote a development report", body: parsed.data.targets, href: "/player/growth" });
  revalidatePath(`/dashboard/development/${playerId}`);
  return saved();
}

/* ------------------------------------------------------------------ marketplace */

export async function createListing(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return fail("Sign in to list something.");
  const parsed = listingSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail(parsed.error.issues[0].message, fd);
  const d = parsed.data;
  let price: number | null = null;
  if (d.priceUnit !== "ask") {
    price = parseMajor(d.price, d.currency);
    if (price == null) return fail(`Enter the price in ${d.currency}, for example 250.`, fd);
  }
  if (await tooMany(`listing:${user.id}`, 15, 864e5)) return fail("You have listed a lot today. Please try again tomorrow.", fd);
  const [l] = await (await getDb()).insert(S.marketListings).values({
    kind: d.kind, sellerId: user.id, title: d.title, description: d.description, category: d.category, priceMinor: price, currency: d.currency, priceUnit: d.priceUnit,
    condition: d.kind === "gear" ? d.condition : null, size: d.size || null, city: d.city || null, country: d.country || null, contactEmail: d.contactEmail,
    clubDiscountPct: d.clubDiscount ? Number(d.clubDiscount) : null,
  }).returning({ id: S.marketListings.id });
  revalidatePath("/market");
  redirect(`/market/${l.id}`);
}

export async function setListingStatus(id: string, status: "active" | "paused" | "sold"): Promise<FormState> {
  const user = await getUser();
  if (!user || !UUID.test(id)) return fail("Sign in first.");
  if (!["active", "paused", "sold"].includes(status)) return fail("Choose a status.");
  const done = await (await getDb()).update(S.marketListings).set({ status }).where(and(eq(S.marketListings.id, id), eq(S.marketListings.sellerId, user.id))).returning({ id: S.marketListings.id });
  if (!done.length) return fail("Only the seller can change this listing.");
  revalidatePath("/me/listings"); revalidatePath(`/market/${id}`); revalidatePath("/market");
}

export async function sendMarketEnquiry(listingId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return fail("Sign in to contact the seller.");
  const message = String(fd.get("message") ?? "").trim();
  if (message.length < 10) return fail("Write a short message so the seller knows what you are asking.", fd);
  if (message.length > 1000) return fail("Keep your message under 1000 characters.", fd);
  const db = await getDb();
  const [l] = await db.select().from(S.marketListings).where(eq(S.marketListings.id, listingId));
  if (!l || l.hidden || l.status !== "active") return fail("This listing is no longer available.");
  if (l.sellerId === user.id) return fail("This is your own listing.");
  if (await tooMany(`menq:${user.id}`, 20, 864e5)) return fail("You have sent a lot of messages today. Please try again tomorrow.", fd);
  await db.insert(S.marketEnquiries).values({ listingId, fromUserId: user.id, message });
  await notifyUser(l.sellerId, { kind: "market", title: `New message about "${l.title}"`, body: `${user.email}: ${message}`, href: "/me/listings" });
  return saved();
}
