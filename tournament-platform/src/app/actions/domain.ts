"use server";

import { randomBytes } from "node:crypto";
import dns from "node:dns/promises";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireClub } from "@/lib/guard";
import type { FormState } from "./auth";

const ROOT = () => (process.env.ROOT_DOMAIN ?? "rondo.com").toLowerCase();
const host = z.string().trim().toLowerCase().regex(/^(?=.{4,253}$)([a-z0-9-]{1,63}\.)+[a-z]{2,24}$/, "Enter a domain such as www.myclub.com.");

export async function setDomain(_p: FormState, fd: FormData): Promise<FormState> {
  const club = await requireClub();
  if (club.plan !== "premium") return { error: "Custom domains are part of the Premium plan." };
  const parsed = host.safeParse(String(fd.get("domain") ?? ""));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d === ROOT() || d.endsWith(`.${ROOT()}`)) return { error: "That domain belongs to the platform. Use your own domain." };
  try {
    await (await getDb()).update(schema.clubs).set({ customDomain: d, domainToken: randomBytes(12).toString("hex"), domainVerified: false }).where(eq(schema.clubs.id, club.id));
  } catch { return { error: "That domain is already connected to another club." }; }
  revalidatePath("/dashboard/site");
  return { values: { saved: String(Date.now()) } };
}

export async function verifyDomain(): Promise<void> {
  const club = await requireClub();
  if (club.plan !== "premium" || !club.customDomain || !club.domainToken) return;
  let ok = false;
  try {
    const txt = (await dns.resolveTxt(`_rondo-verify.${club.customDomain}`)).flat();
    ok = txt.includes(club.domainToken);
  } catch { ok = false; }
  await (await getDb()).update(schema.clubs).set({ domainVerified: ok }).where(eq(schema.clubs.id, club.id));
  revalidatePath("/dashboard/site");
}

export async function removeDomain(): Promise<void> {
  const club = await requireClub();
  await (await getDb()).update(schema.clubs).set({ customDomain: null, domainToken: null, domainVerified: false }).where(eq(schema.clubs.id, club.id));
  revalidatePath("/dashboard/site");
}

/** Admin: give a club Club Premium for a year, or end it. Recorded as a complimentary plan and audited. */
export async function setPlan(slug: string, plan: "free" | "premium") {
  const { requireAdmin } = await import("@/lib/admin");
  const admin = await requireAdmin();
  if (!admin) return;
  const { grantComplimentary, syncClubPlan, audit } = await import("@/lib/billing/server");
  const db = await getDb();
  const [club] = await db.select({ id: schema.clubs.id, ownerId: schema.clubs.ownerId }).from(schema.clubs).where(eq(schema.clubs.slug, slug));
  if (!club) return;
  if (plan === "premium") await grantComplimentary(admin.id, { type: "club", id: club.id, userId: club.ownerId }, "club_premium", 12);
  else {
    await db.update(schema.billingSubscriptions).set({ status: "expired", currentPeriodEnd: new Date() })
      .where(and(eq(schema.billingSubscriptions.subjectType, "club"), eq(schema.billingSubscriptions.subjectId, club.id), eq(schema.billingSubscriptions.complimentary, true), inArray(schema.billingSubscriptions.status, ["active", "canceled"])));
    await audit(admin.id, "subscription.revoke_gift", `club:${club.id}`);
    await syncClubPlan(club.id);
  }
  revalidatePath("/admin");
}
