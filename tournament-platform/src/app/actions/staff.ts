"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { clubForUser, STAFF_ROLES, type StaffRole } from "@/lib/club-studio";
import { notifyUser } from "@/lib/notify";
import type { FormState } from "./auth";

export async function addStaff(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) return { error: "Only the club's owner or an admin can add staff." };
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const role = String(fd.get("role") ?? "") as StaffRole;
  if (!(role in STAFF_ROLES)) return { error: "Choose a role.", values: { email } };
  const db = await getDb();
  const [u] = await db.select({ id: S.users.id }).from(S.users).where(eq(S.users.email, email));
  if (!u) return { error: "No account uses that email yet. Ask them to sign up first, then add them here.", values: { email } };
  if (u.id === ctx.club.ownerId) return { error: "That is the club's owner, who already has full access.", values: { email } };
  const [dup] = await db.select({ r: S.clubStaff.role }).from(S.clubStaff).where(and(eq(S.clubStaff.clubId, ctx.club.id), eq(S.clubStaff.userId, u.id), eq(S.clubStaff.role, role), isNull(S.clubStaff.teamId)));
  if (dup) return { error: "They already have this role.", values: { email } };
  await db.insert(S.clubStaff).values({ clubId: ctx.club.id, userId: u.id, role });
  await notifyUser(u.id, { kind: "post", title: `You were added to ${ctx.club.name} as ${role.replace("_", " ")}`, href: "/dashboard" });
  revalidatePath("/dashboard/staff");
  return { values: { saved: String(Date.now()) } };
}

export async function removeStaff(userId: string, role: string): Promise<FormState> {
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) return { error: "Only the club's owner or an admin can remove staff." };
  if (userId === user!.id && role === "admin" && ctx.role === "admin") return { error: "You cannot remove your own admin role. Ask the owner or another admin." };
  await (await getDb()).delete(S.clubStaff).where(and(eq(S.clubStaff.clubId, ctx.club.id), eq(S.clubStaff.userId, userId), eq(S.clubStaff.role, role), isNull(S.clubStaff.teamId)));
  revalidatePath("/dashboard/staff");
}
