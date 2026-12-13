"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { audit } from "@/lib/billing/server";
import { promoProblem } from "@/lib/locale";
import type { FormState } from "./auth";

const codes = (v: FormDataEntryValue | null) => [...new Set(String(v ?? "").toUpperCase().split(/[\s,]+/).filter(Boolean))].slice(0, 80);

/** Create or update a promotion. Admins only; every change is audited. */
export async function savePromotion(id: string | null, _p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin(); if (!admin) return { error: "Only platform admins can manage promotions." };
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const p = { theme: s("theme"), headline: s("headline").slice(0, 120), body: s("body").slice(0, 240) || null, ctaLabel: s("ctaLabel").slice(0, 40) || null, ctaHref: s("ctaHref") || null,
    countries: codes(fd.get("countries")), excludeCountries: codes(fd.get("excludeCountries")), yearly: fd.get("yearly") === "on",
    startsOn: s("startsOn") || "2026-01-01", endsOn: s("endsOn") || "2026-12-31", priority: Math.max(-100, Math.min(100, Math.round(Number(s("priority")) || 0))), active: fd.get("active") === "on" };
  const problem = promoProblem(p); if (problem) return { error: problem };
  if (p.theme !== "national_day" && !p.yearly && p.endsOn < p.startsOn) return { error: "The end date is before the start date." };
  if (!!p.ctaLabel !== !!p.ctaHref) return { error: "Give the button both a label and a link, or neither." };
  const db = await getDb();
  if (id) await db.update(S.sitePromotions).set(p).where(eq(S.sitePromotions.id, id));
  else await db.insert(S.sitePromotions).values({ ...p, createdBy: admin.id });
  await audit(admin.id, id ? "promotion.updated" : "promotion.created", id ? `promotion:${id}` : "promotion:new", p);
  revalidatePath("/admin/promotions"); revalidatePath("/", "layout");
  return { values: { saved: String(Date.now()) } };
}

export async function deletePromotion(id: string): Promise<FormState> {
  const admin = await requireAdmin(); if (!admin) return { error: "Only platform admins can manage promotions." };
  await (await getDb()).delete(S.sitePromotions).where(eq(S.sitePromotions.id, id));
  await audit(admin.id, "promotion.deleted", `promotion:${id}`);
  revalidatePath("/admin/promotions"); revalidatePath("/", "layout");
}
