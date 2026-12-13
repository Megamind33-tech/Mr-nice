"use server";

import { eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { isAdminEmail } from "@/lib/admin";
import { getUser } from "@/lib/auth";
import { audit } from "@/lib/billing/server";
import { findByDocument } from "@/lib/player-identity";
import { idProblem } from "@/lib/player-id";
import { tooMany } from "@/lib/rate";
import type { FormState } from "./auth";

/** People on the professional side: a club's owner or staff, an agency member, an association member, or a GSN admin. */
async function professionalSide() {
  const user = await getUser();
  if (!user) return null;
  if (isAdminEmail(user.email)) return user;
  const db = await getDb();
  const checks = await Promise.all([
    db.select({ x: S.clubs.id }).from(S.clubs).where(eq(S.clubs.ownerId, user.id)).limit(1),
    db.select({ x: S.clubStaff.clubId }).from(S.clubStaff).where(eq(S.clubStaff.userId, user.id)).limit(1),
    db.select({ x: S.agencyMembers.agencyId }).from(S.agencyMembers).where(eq(S.agencyMembers.userId, user.id)).limit(1),
    db.select({ x: S.organizationMembers.organizationId }).from(S.organizationMembers).where(eq(S.organizationMembers.userId, user.id)).limit(1),
  ]);
  return checks.some((r) => r.length) ? user : null;
}

/** Look a player up by their identity document. Exact match only; there is no partial search and no list. */
export async function searchByDocument(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await professionalSide();
  if (!user) return { error: "Searching by ID is for clubs, agents and associations on GSN." };
  const type = String(fd.get("idType") ?? ""), country = String(fd.get("idCountry") ?? "").trim().toUpperCase(), number = String(fd.get("idNumber") ?? "");
  const problem = idProblem({ type, country, number });
  if (problem) return { error: problem, values: { idCountry: country } };
  if (await tooMany(`id-search:${user.id}`, 30, 3600_000)) return { error: "Too many searches. Try again in an hour." };
  const found = await findByDocument(country, number);
  await audit(user.id, "player.id_search", found ? `player:${found.id}` : null, { found: Boolean(found), country }); // never the number
  return { values: { idCountry: country, searched: String(Date.now()), result: JSON.stringify(found ? { ...found, id: found.shown ? found.id : null, last4: found.shown ? found.last4 : null } : null) } };
}
