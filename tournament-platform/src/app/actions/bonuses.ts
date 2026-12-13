"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { isAdminEmail } from "@/lib/admin";
import { getUser } from "@/lib/auth";
import { audit, buyerCountry, createPayment } from "@/lib/billing/server";
import { providersFor } from "@/lib/billing/providers";
import { parseMajor } from "@/lib/billing/rules";
import { bonusLabel, bonusRunProblem, MAX_PLAYERS_PER_RUN } from "@/lib/bonuses";
import { clubForTreasurer } from "@/lib/club-studio";
import { tooMany } from "@/lib/rate";
import type { FormState } from "./auth";

const UUID = /^[0-9a-f-]{36}$/;
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

async function money() {
  const user = await getUser();
  const ctx = user && await clubForTreasurer(user.id);
  return ctx && user ? { user, ...ctx } : null;
}
const pathsFor = () => { revalidatePath("/treasury/bonuses"); revalidatePath("/dashboard/bonuses"); };

/** Record a bonus for each ticked player. Nothing is paid here: each one is paid through checkout and counts only when the provider confirms. */
export async function createBonusRun(_p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await money();
  if (!ctx) return { error: "Only the club's owner, an admin or the treasurer can set bonuses." };
  const playerIds = fd.getAll("playerId").map(String).filter((id) => UUID.test(id));
  const reason = str(fd, "reason"), note = str(fd, "note");
  const amountMinor = parseMajor(str(fd, "amount"), ctx.club.currency);
  const problem = bonusRunProblem({ playerIds, amountMinor, reason, note });
  if (problem) return { error: problem, values: { amount: str(fd, "amount"), note } };
  const db = await getDb();
  // Only this club's own players who run their GSN account can be paid: the money must reach the player, not a profile.
  const players = await db.select({ id: S.players.id, userId: S.players.userId, name: S.players.name }).from(S.players)
    .where(and(eq(S.players.clubId, ctx.club.id), inArray(S.players.id, playerIds), isNotNull(S.players.userId)));
  if (players.length !== playerIds.length) return { error: "Bonuses go only to your own players who have set up their GSN account. Invite the others from Squad first.", values: { amount: str(fd, "amount"), note } };
  const rows = await db.insert(S.playerBonuses).values(players.map((p) => ({ clubId: ctx.club.id, playerId: p.id, amountMinor: amountMinor!, currency: ctx.club.currency, reason: bonusLabel(reason, note), createdBy: ctx.user.id }))).returning({ id: S.playerBonuses.id });
  await audit(ctx.user.id, "bonus.created", `club:${ctx.club.id}`, { bonuses: rows.map((r) => r.id), each: amountMinor, currency: ctx.club.currency, reason });
  pathsFor();
  return { values: { saved: String(Date.now()) } };
}

export async function payBonus(bonusId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await money();
  if (!ctx || !UUID.test(bonusId)) return { error: "Only the club's owner, an admin or the treasurer can pay bonuses." };
  const db = await getDb();
  const [b] = await db.select({ b: S.playerBonuses, name: S.players.name, userId: S.players.userId, playerClub: S.players.clubId }).from(S.playerBonuses)
    .innerJoin(S.players, eq(S.players.id, S.playerBonuses.playerId)).where(and(eq(S.playerBonuses.id, bonusId), eq(S.playerBonuses.clubId, ctx.club.id)));
  if (!b || b.b.status !== "awaiting_payment") return { error: "This bonus is not waiting for payment. Refresh to see the latest." };
  if (!b.userId || b.playerClub !== ctx.club.id) return { error: `${b.name} is no longer one of your players with a GSN account, so this bonus can't be paid. Cancel it.` };
  if (b.b.paymentId) {
    const [prev] = await db.select({ status: S.billingPayments.status }).from(S.billingPayments).where(eq(S.billingPayments.id, b.b.paymentId));
    if (prev?.status === "initiated") return { error: "A payment for this bonus is already waiting for the provider. Check back in a few minutes." };
  }
  if (await tooMany(`checkout:${ctx.user.id}`, 30, 36e5)) return { error: "Too many attempts. Please wait a few minutes." };
  const country = await buyerCountry(str(fd, "country") || undefined);
  const provider = (await providersFor(country || null, b.b.currency, { includeSandbox: isAdminEmail(ctx.user.email) })).find((p) => p.id === fd.get("provider"));
  if (!provider) return { error: "Choose a way to pay that works for this currency." };
  const res = await createPayment({ purpose: "player_bonus", userId: ctx.user.id, email: ctx.user.email, owner: { type: "club", id: ctx.club.id },
    beneficiary: { type: "player", id: b.b.playerId }, source: { type: "player_bonus", id: b.b.id }, amountMinor: b.b.amountMinor, currency: b.b.currency,
    description: `Bonus for ${b.name}: ${b.b.reason}`, provider, baseUrl: await origin(), auditData: { bonus: b.b.id } });
  if ("error" in res) return { error: res.error };
  await db.update(S.playerBonuses).set({ paymentId: res.paymentId }).where(and(eq(S.playerBonuses.id, b.b.id), eq(S.playerBonuses.status, "awaiting_payment")));
  redirect(res.redirect);
}

/**
 * Pay every bonus that is waiting, in one checkout. The payment belongs to the club; when the provider confirms it,
 * each player's share is owed to that player alone (payment_splits). Bonuses with a payment already at the provider wait.
 */
export async function payAllBonuses(_p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await money();
  if (!ctx) return { error: "Only the club's owner, an admin or the treasurer can pay bonuses." };
  const db = await getDb();
  const rows = await db.select({ b: S.playerBonuses, userId: S.players.userId, playerClub: S.players.clubId, pay: S.billingPayments.status }).from(S.playerBonuses)
    .innerJoin(S.players, eq(S.players.id, S.playerBonuses.playerId)).leftJoin(S.billingPayments, eq(S.billingPayments.id, S.playerBonuses.paymentId))
    .where(and(eq(S.playerBonuses.clubId, ctx.club.id), eq(S.playerBonuses.status, "awaiting_payment")));
  const run = rows.filter((r) => r.pay !== "initiated" && r.userId && r.playerClub === ctx.club.id && r.b.currency === ctx.club.currency).slice(0, MAX_PLAYERS_PER_RUN);
  if (run.length < 2) return { error: "Pay all at once needs at least two bonuses waiting. Pay a single bonus from its own row." };
  if (await tooMany(`checkout:${ctx.user.id}`, 30, 36e5)) return { error: "Too many attempts. Please wait a few minutes." };
  const country = await buyerCountry(str(fd, "country") || undefined);
  const provider = (await providersFor(country || null, ctx.club.currency, { includeSandbox: isAdminEmail(ctx.user.email) })).find((p) => p.id === fd.get("provider"));
  if (!provider) return { error: "Choose a way to pay that works for this currency." };
  const total = run.reduce((a, r) => a + r.b.amountMinor, 0);
  // The money is for the players; no single player is the beneficiary, so the payment names none and the shares carry them.
  const res = await createPayment({ purpose: "player_bonus", userId: ctx.user.id, email: ctx.user.email, owner: { type: "club", id: ctx.club.id },
    beneficiary: { type: "player", id: null }, source: { type: "bonus_run", id: null }, amountMinor: total, currency: ctx.club.currency,
    description: `Bonuses for ${run.length} players at ${ctx.club.name}`, provider, baseUrl: await origin(), auditData: { bonuses: run.map((r) => r.b.id) } });
  if ("error" in res) return { error: res.error };
  await db.update(S.playerBonuses).set({ paymentId: res.paymentId }).where(and(inArray(S.playerBonuses.id, run.map((r) => r.b.id)), eq(S.playerBonuses.status, "awaiting_payment")));
  redirect(res.redirect);
}

export async function cancelBonus(bonusId: string): Promise<FormState> {
  const ctx = await money();
  if (!ctx || !UUID.test(bonusId)) return { error: "You can't change this bonus." };
  const db = await getDb();
  const [b] = await db.select().from(S.playerBonuses).where(and(eq(S.playerBonuses.id, bonusId), eq(S.playerBonuses.clubId, ctx.club.id)));
  if (!b || b.status !== "awaiting_payment") return { error: "Only a bonus that is still waiting for payment can be cancelled." };
  if (b.paymentId) {
    const [p] = await db.select({ status: S.billingPayments.status }).from(S.billingPayments).where(eq(S.billingPayments.id, b.paymentId));
    if (p?.status === "initiated") return { error: "A payment for this bonus is with the provider. Wait for it to finish first." };
  }
  await db.update(S.playerBonuses).set({ status: "cancelled" }).where(and(eq(S.playerBonuses.id, b.id), eq(S.playerBonuses.status, "awaiting_payment")));
  await audit(ctx.user.id, "bonus.cancelled", `bonus:${b.id}`, { amount: b.amountMinor, currency: b.currency });
  pathsFor();
}
