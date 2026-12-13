"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull, ne } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { audit } from "@/lib/billing/server";
import { parseMajor } from "@/lib/billing/rules";
import { APPROACH_KINDS, approachProblem, canAnswerApproach, canWithdrawApproach, type ApproachKind } from "@/lib/approaches";
import { clubForUser } from "@/lib/club-studio";
import { getPlayerById } from "@/lib/data";
import { notifyUser } from "@/lib/notify";
import { tooMany } from "@/lib/rate";
import type { FormState } from "./auth";

const UUID = /^[0-9a-f-]{36}$/;
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** The player's own account and the people at their agency, if one represents them. */
async function playerSide(playerId: string) {
  const db = await getDb();
  const [p] = await db.select({ u: S.players.userId }).from(S.players).where(eq(S.players.id, playerId));
  const agents = await db.select({ u: S.agencyMembers.userId }).from(S.representations).innerJoin(S.agencyMembers, eq(S.agencyMembers.agencyId, S.representations.agencyId))
    .where(and(eq(S.representations.playerId, playerId), eq(S.representations.status, "active")));
  return { player: p?.u ?? null, agents: agents.map((a) => a.u) };
}
async function clubPeople(clubId: string) {
  const db = await getDb();
  const [c] = await db.select({ o: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.id, clubId));
  const staff = await db.select({ u: S.clubStaff.userId }).from(S.clubStaff).where(and(eq(S.clubStaff.clubId, clubId), eq(S.clubStaff.role, "admin")));
  return [...new Set([c?.o, ...staff.map((s) => s.u)].filter(Boolean) as string[])];
}

/** A club's owner or admin approaches a free agent. No transfer fee: the player has no club to pay. */
export async function approachFreeAgent(playerId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!user || !ctx) return { error: "Sign in as a club's owner or admin to approach a player." };
  const values = { message: str(fd, "message"), wage: str(fd, "wage"), kind: str(fd, "kind") };
  const p = UUID.test(playerId) ? await getPlayerById(playerId) : null; // public, adult or consented, not hidden
  if (!p || !p.freeAgent) return { error: "This player is not a free agent. Contact their club instead.", values };
  const wageGiven = values.wage !== "";
  const wageMinor = wageGiven ? parseMajor(values.wage, ctx.club.currency) : null;
  const problem = approachProblem({ kind: values.kind, message: values.message, wageMinor, wageGiven });
  if (problem) return { error: problem, values };
  if (await tooMany(`approach:${ctx.club.id}`, 20, 864e5)) return { error: "Your club has sent many approaches today. Try again tomorrow.", values };
  const db = await getDb();
  const [row] = await db.insert(S.playerApproaches).values({ playerId, clubId: ctx.club.id, kind: values.kind, message: values.message, wageMinor, currency: wageMinor ? ctx.club.currency : null, createdBy: user.id })
    .onConflictDoNothing().returning({ id: S.playerApproaches.id });
  if (!row) return { error: "Your club already has an approach waiting for this player. Withdraw it first to send a new one.", values };
  await audit(user.id, "approach.sent", `player:${playerId}`, { club: ctx.club.id, kind: values.kind });
  const side = await playerSide(playerId);
  const title = `${ctx.club.name}: ${APPROACH_KINDS[values.kind as ApproachKind].toLowerCase()}`;
  if (side.player) await notifyUser(side.player, { kind: "transfer", title, body: values.message.slice(0, 140), href: "/player/transfers" });
  for (const a of side.agents) await notifyUser(a, { kind: "transfer", title: `${title} for ${p.name}`, body: "The player answers from their GSN account.", href: `/players/${playerId}` });
  revalidatePath(`/players/${playerId}`);
  return { values: { sent: "1" } };
}

/** The player alone answers. Accepting puts them in the club's squad, if they are still a free agent. */
export async function answerApproach(id: string, answer: "accept" | "decline"): Promise<FormState> {
  const user = await getUser();
  if (!user || !UUID.test(id)) return { error: "Sign in to answer." };
  const db = await getDb();
  const [a] = await db.select({ a: S.playerApproaches, u: S.players.userId, name: S.players.name, club: S.clubs.name }).from(S.playerApproaches)
    .innerJoin(S.players, eq(S.players.id, S.playerApproaches.playerId)).innerJoin(S.clubs, eq(S.clubs.id, S.playerApproaches.clubId)).where(eq(S.playerApproaches.id, id));
  if (!a || a.u !== user.id) return { error: "Only the player can answer this approach." };
  if (!canAnswerApproach(a.a.status)) return { error: "This approach has already been answered or withdrawn." };
  const now = new Date();
  if (answer === "decline") {
    await db.update(S.playerApproaches).set({ status: "declined", answeredAt: now }).where(and(eq(S.playerApproaches.id, id), eq(S.playerApproaches.status, "open")));
  } else {
    const ok = await db.transaction(async (tx) => {
      const moved = await tx.update(S.players).set({ clubId: a.a.clubId }).where(and(eq(S.players.id, a.a.playerId), isNull(S.players.clubId))).returning({ id: S.players.id });
      if (!moved.length) return false;
      await tx.update(S.playerApproaches).set({ status: "accepted", answeredAt: now }).where(eq(S.playerApproaches.id, id));
      await tx.update(S.playerApproaches).set({ status: "closed", answeredAt: now }).where(and(eq(S.playerApproaches.playerId, a.a.playerId), eq(S.playerApproaches.status, "open"), ne(S.playerApproaches.id, id)));
      return true;
    });
    if (!ok) return { error: "You are already in a club's squad, so this approach can't be accepted." };
  }
  await audit(user.id, `approach.${answer === "accept" ? "accepted" : "declined"}`, `approach:${id}`, { club: a.a.clubId });
  for (const u of await clubPeople(a.a.clubId)) await notifyUser(u, { kind: "transfer", title: answer === "accept" ? `${a.name} accepted and joined your squad` : `${a.name} declined your approach`, href: answer === "accept" ? "/dashboard" : `/players/${a.a.playerId}` });
  revalidatePath("/player/transfers");
  revalidatePath(`/players/${a.a.playerId}`);
  return { values: { saved: String(Date.now()) } };
}

export async function withdrawApproach(id: string): Promise<FormState> {
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!user || !ctx || !UUID.test(id)) return { error: "Only the club that sent it can withdraw an approach." };
  const db = await getDb();
  const [a] = await db.select().from(S.playerApproaches).where(and(eq(S.playerApproaches.id, id), eq(S.playerApproaches.clubId, ctx.club.id)));
  if (!a || !canWithdrawApproach(a.status)) return { error: "Only an approach still waiting for the player can be withdrawn." };
  await db.update(S.playerApproaches).set({ status: "withdrawn", answeredAt: new Date() }).where(and(eq(S.playerApproaches.id, id), eq(S.playerApproaches.status, "open")));
  await audit(user.id, "approach.withdrawn", `approach:${id}`, {});
  revalidatePath(`/players/${a.playerId}`);
  return { values: { saved: String(Date.now()) } };
}
