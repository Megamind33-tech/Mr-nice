"use server";

import { randomBytes } from "node:crypto";
import dns from "node:dns/promises";
import { eq } from "drizzle-orm";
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

/** Admin: set a club's plan (until payments are connected, premium is granted manually). */
export async function setPlan(slug: string, plan: "free" | "premium") {
  const { requireAdmin } = await import("@/lib/admin");
  if (!(await requireAdmin())) return;
  const db = await getDb();
  await db.update(schema.clubs).set(plan === "free" ? { plan, customDomain: null, domainToken: null, domainVerified: false } : { plan }).where(eq(schema.clubs.slug, slug));
  revalidatePath("/admin");
}
