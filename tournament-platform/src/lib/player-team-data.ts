import "server-only";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";

export async function teamOf(playerId: string) {
  return (await getDb()).select({ m: S.playerTeamMembers, pro: { id: S.professionals.id, verified: S.professionals.verified } })
    .from(S.playerTeamMembers).leftJoin(S.professionals, eq(S.professionals.id, S.playerTeamMembers.professionalId))
    .where(and(eq(S.playerTeamMembers.playerId, playerId), inArray(S.playerTeamMembers.status, ["invited", "active"])))
    .orderBy(desc(S.playerTeamMembers.createdAt));
}

/** Players this user works for, and what they may do for each. */
export async function playersIWorkFor(userId: string) {
  return (await getDb()).select({ m: S.playerTeamMembers, player: S.players.name })
    .from(S.playerTeamMembers).innerJoin(S.players, eq(S.players.id, S.playerTeamMembers.playerId))
    .where(and(eq(S.playerTeamMembers.userId, userId), eq(S.playerTeamMembers.status, "active"))).orderBy(S.players.name);
}

/** Invites waiting for this person, matched by their account or the email they were sent to. */
export async function invitesFor(user: { id: string; email: string }) {
  return (await getDb()).select({ m: S.playerTeamMembers, player: S.players.name })
    .from(S.playerTeamMembers).innerJoin(S.players, eq(S.players.id, S.playerTeamMembers.playerId))
    .where(and(eq(S.playerTeamMembers.status, "invited"), or(eq(S.playerTeamMembers.userId, user.id), eq(sql`lower(${S.playerTeamMembers.email})`, user.email.toLowerCase()))))
    .orderBy(desc(S.playerTeamMembers.createdAt));
}

/** What this user may do for this player as an active member of the player's team. */
export async function teamAccess(userId: string, playerId: string) {
  const rows = await (await getDb()).select({ c: S.playerTeamMembers.canChannel, m: S.playerTeamMembers.canMoney }).from(S.playerTeamMembers)
    .where(and(eq(S.playerTeamMembers.userId, userId), eq(S.playerTeamMembers.playerId, playerId), eq(S.playerTeamMembers.status, "active")));
  return { channel: rows.some((r) => r.c), money: rows.some((r) => r.m) };
}

export type ProQuery = { role?: string; country?: string; q?: string };

/** The professional directory: people players can hire. Hidden profiles never show. */
export async function findProfessionals(f: ProQuery, limit = 60) {
  const where = [eq(S.professionals.hidden, false), eq(S.professionals.available, true)];
  if (f.role) where.push(eq(S.professionals.role, f.role));
  if (f.country) where.push(ilike(S.professionals.country, f.country.replace(/[%_]/g, "")));
  if (f.q) { const q = `%${f.q.replace(/[%_]/g, "")}%`; where.push(or(ilike(S.professionals.name, q), ilike(S.professionals.headline, q), ilike(S.professionals.qualifications, q))!); }
  return (await getDb()).select().from(S.professionals).where(and(...where)).orderBy(desc(S.professionals.verified), desc(S.professionals.createdAt)).limit(limit);
}

export async function professionalById(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [p] = await (await getDb()).select().from(S.professionals).where(and(eq(S.professionals.id, id), eq(S.professionals.hidden, false)));
  return p ?? null;
}

export async function myProfessional(userId: string) {
  const [p] = await (await getDb()).select().from(S.professionals).where(eq(S.professionals.userId, userId));
  return p ?? null;
}

/** Players who asked this professional to work for them. */
export async function hireRequestsFor(professionalId: string) {
  return (await getDb()).select({ m: S.playerTeamMembers, player: S.players.name }).from(S.playerTeamMembers)
    .innerJoin(S.players, eq(S.players.id, S.playerTeamMembers.playerId))
    .where(and(eq(S.playerTeamMembers.professionalId, professionalId), inArray(S.playerTeamMembers.status, ["invited", "active"]))).orderBy(desc(S.playerTeamMembers.createdAt));
}
