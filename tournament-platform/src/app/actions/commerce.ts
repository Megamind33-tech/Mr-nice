"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { brandFor } from "@/lib/brand-data";
import { agreementRole, notifyBrand } from "@/lib/commerce-data";
import { audit } from "@/lib/billing/server";
import { formatMoney } from "@/lib/billing/rules";
import { clientIp, tooMany } from "@/lib/rate";
import { toCents } from "@/lib/site-data";
import { AGREEMENT_KINDS, BUSINESS_CATEGORIES, renderTerms, termsHash, tierMet, tierProblem, verificationProblem, type BusinessCategory, type VerifyStatus } from "@/lib/commerce";
import type { FormState } from "./auth";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const saved = (): FormState => ({ values: { saved: String(Date.now()) } });
const opt = (fd: FormData, k: string) => { const v = str(fd, k); return v === "" ? null : v; };

/* ------------------------------------------------------------------ verification */

/** A business admin sends its category and registration number to GSN for checking. */
export async function requestVerification(slug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await brandFor(slug); if (!ctx || ctx.role !== "admin") return { error: "Only an admin of this business can ask for verification." };
  const category = str(fd, "category"), registrationNo = str(fd, "registrationNo").slice(0, 60);
  const problem = verificationProblem({ category, registrationNo, status: ctx.brand.verifyStatus as VerifyStatus });
  if (problem) return { error: problem };
  await (await getDb()).update(S.brands).set({ category, registrationNo, verifyStatus: "pending", verifyRequestedAt: new Date(), verifyNote: null }).where(eq(S.brands.id, ctx.brand.id));
  await audit(ctx.user.id, "business.verify_requested", `brand:${ctx.brand.id}`, { category });
  revalidatePath(`/brand/${slug}/partnership`); revalidatePath("/admin/commerce");
  return saved();
}

/** GSN admin verifies a business (after checking its registration) or declines with a note the business sees. */
export async function decideVerification(brandId: string, verify: boolean, _p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin(); if (!admin) return { error: "Only platform admins can verify businesses." };
  const note = opt(fd, "note");
  if (!verify && !note) return { error: "Say why, so the business can fix it." };
  const db = await getDb();
  const [b] = await db.update(S.brands).set(verify ? { verifyStatus: "verified", verifiedAt: new Date(), verifiedBy: admin.id, verifyNote: note } : { verifyStatus: "rejected", verifiedAt: null, verifiedBy: null, verifyNote: note })
    .where(and(eq(S.brands.id, brandId), inArray(S.brands.verifyStatus, verify ? ["pending", "rejected"] : ["pending", "verified"]))).returning();
  if (!b) return { error: "This business has changed. Reload the page." };
  await audit(admin.id, verify ? "business.verified" : "business.verify_declined", `brand:${b.id}`, { note });
  await notifyBrand(b.id, { kind: "billing", title: verify ? `${b.name} is verified by GSN` : `${b.name} was not verified`, body: verify ? "You can now apply for GSN partner status." : note ?? undefined, href: `/brand/${b.slug}/partnership` });
  revalidatePath("/admin/commerce");
  return saved();
}

/* ------------------------------------------------------------------ partnership tiers */

export async function saveTier(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin(); if (!admin) return { error: "Only platform admins can set partnership tiers." };
  const num = (k: string) => { const v = opt(fd, k); return v === null ? null : toCents(v); };
  const pct = opt(fd, "minDiscountPct");
  const t = { category: str(fd, "category"), name: str(fd, "name").slice(0, 60), description: opt(fd, "description"), currency: str(fd, "currency").toUpperCase() || "ZMW",
    minCashMinor: num("minCash"), minProductMinor: num("minProduct"), minDiscountPct: pct === null ? null : Number(pct), rule: str(fd, "rule") === "all" ? "all" : "any",
    termMonths: Math.min(Math.max(Number(fd.get("termMonths")) || 12, 1), 60) };
  const problem = tierProblem(t); if (problem) return { error: problem };
  if (!/^[A-Z]{3}$/.test(t.currency)) return { error: "Use a three-letter currency code." };
  const [row] = await (await getDb()).insert(S.partnershipTiers).values({ ...t, createdBy: admin.id }).returning({ id: S.partnershipTiers.id });
  await audit(admin.id, "partnership.tier_created", `tier:${row.id}`, t);
  revalidatePath("/admin/commerce");
  return saved();
}

export async function setTierActive(tierId: string, active: boolean): Promise<FormState> {
  const admin = await requireAdmin(); if (!admin) return { error: "Only platform admins can change tiers." };
  await (await getDb()).update(S.partnershipTiers).set({ active }).where(eq(S.partnershipTiers.id, tierId));
  await audit(admin.id, active ? "partnership.tier_on" : "partnership.tier_off", `tier:${tierId}`);
  revalidatePath("/admin/commerce");
}

/* ------------------------------------------------------------------ applications */

/** A verified business applies for a partner status in its category, stating its commitments. */
export async function applyPartnership(slug: string, tierId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await brandFor(slug); if (!ctx || ctx.role !== "admin") return { error: "Only an admin of this business can apply." };
  if (ctx.brand.verifyStatus !== "verified") return { error: "GSN must verify your business first." };
  const db = await getDb();
  const [tier] = await db.select().from(S.partnershipTiers).where(and(eq(S.partnershipTiers.id, tierId), eq(S.partnershipTiers.active, true)));
  if (!tier || tier.category !== ctx.brand.category) return { error: "This status is not open to your category." };
  const c = { cashMinor: toCents(str(fd, "cash") || "0"), productMinor: toCents(str(fd, "products") || "0"), discountPct: Math.round(Number(str(fd, "discount") || "0")) };
  if ([c.cashMinor, c.productMinor].some((v) => !Number.isFinite(v) || v < 0) || !(c.discountPct >= 0 && c.discountPct <= 90)) return { error: "Check the amounts: zero or more, and a discount up to 90%." };
  if (!tierMet({ ...tier, rule: tier.rule as "any" | "all" }, c)) return { error: `What you commit doesn't reach "${tier.name}" yet. Check the requirements above.` };
  const [open] = await db.select({ id: S.partnershipApplications.id }).from(S.partnershipApplications)
    .where(and(eq(S.partnershipApplications.brandId, ctx.brand.id), eq(S.partnershipApplications.tierId, tier.id), inArray(S.partnershipApplications.status, ["pending", "approved"])));
  if (open) return { error: "You already have an open application for this status." };
  if (await tooMany(`partner:${ctx.brand.id}`, 10, 864e5)) return { error: "Too many applications today." };
  const [a] = await db.insert(S.partnershipApplications).values({ brandId: ctx.brand.id, tierId: tier.id, ...c, currency: tier.currency, note: opt(fd, "note")?.slice(0, 1000), requestedBy: ctx.user.id }).returning({ id: S.partnershipApplications.id });
  await audit(ctx.user.id, "partnership.applied", `application:${a.id}`, { tier: tier.name, ...c });
  revalidatePath(`/brand/${slug}/partnership`); revalidatePath("/admin/commerce");
  return saved();
}

export async function withdrawPartnership(slug: string, appId: string): Promise<FormState> {
  const ctx = await brandFor(slug); if (!ctx || ctx.role !== "admin") return { error: "Only an admin of this business can withdraw." };
  const db = await getDb();
  const [a] = await db.update(S.partnershipApplications).set({ status: "withdrawn" })
    .where(and(eq(S.partnershipApplications.id, appId), eq(S.partnershipApplications.brandId, ctx.brand.id), inArray(S.partnershipApplications.status, ["pending", "approved"]))).returning();
  if (a?.agreementId) await db.update(S.agreements).set({ status: "withdrawn" }).where(and(eq(S.agreements.id, a.agreementId), eq(S.agreements.status, "sent")));
  if (a) await audit(ctx.user.id, "partnership.withdrawn", `application:${a.id}`);
  revalidatePath(`/brand/${slug}/partnership`);
}

const addMonths = (d: Date, m: number) => { const x = new Date(d); x.setUTCMonth(x.getUTCMonth() + m); return x.toISOString().slice(0, 10); };

/**
 * GSN admin approves (an agreement is drawn from the active partner template and GSN's side is accepted by the admin)
 * or declines with a note. The status becomes active only when the business accepts the agreement.
 */
export async function decidePartnership(appId: string, approve: boolean, _p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin(); if (!admin) return { error: "Only platform admins can decide applications." };
  const note = opt(fd, "note");
  if (!approve && !note) return { error: "Say why, so the business can see what to change." };
  const db = await getDb();
  const [row] = await db.select({ a: S.partnershipApplications, t: S.partnershipTiers, b: S.brands }).from(S.partnershipApplications)
    .innerJoin(S.partnershipTiers, eq(S.partnershipTiers.id, S.partnershipApplications.tierId)).innerJoin(S.brands, eq(S.brands.id, S.partnershipApplications.brandId))
    .where(and(eq(S.partnershipApplications.id, appId), eq(S.partnershipApplications.status, "pending")));
  if (!row) return { error: "This application has already been decided." };
  if (!approve) {
    await db.update(S.partnershipApplications).set({ status: "rejected", decisionNote: note, decidedBy: admin.id, decidedAt: new Date() }).where(eq(S.partnershipApplications.id, appId));
    await audit(admin.id, "partnership.declined", `application:${appId}`, { note });
    await notifyBrand(row.b.id, { kind: "billing", title: `"${row.t.name}" application declined`, body: note ?? undefined, href: `/brand/${row.b.slug}/partnership` });
    revalidatePath("/admin/commerce");
    return saved();
  }
  if (row.b.verifyStatus !== "verified") return { error: "The business is no longer verified." };
  const [tpl] = await db.select().from(S.agreementTemplates).where(and(eq(S.agreementTemplates.kind, "partner"), eq(S.agreementTemplates.active, true))).orderBy(S.agreementTemplates.version).limit(1);
  if (!tpl) return { error: "There is no active partnership agreement template. Add one first." };
  const startsOn = new Date().toISOString().slice(0, 10), endsOn = addMonths(new Date(), row.t.termMonths);
  const cur = row.a.currency;
  const terms = renderTerms(tpl.body, {
    business: row.b.name, registration_no: row.b.registrationNo ?? "-", tier: row.t.name, category: BUSINESS_CATEGORIES[row.b.category as BusinessCategory] ?? row.b.category ?? "-",
    starts_on: startsOn, ends_on: endsOn, cash: row.a.cashMinor ? formatMoney(row.a.cashMinor, cur) : "none", products: row.a.productMinor ? formatMoney(row.a.productMinor, cur) : "none",
    discount: row.a.discountPct ? `${row.a.discountPct}%` : "none", note: row.a.note ?? "none",
  });
  const hash = termsHash(terms);
  const h = await headers();
  const agId = await db.transaction(async (tx) => {
    const [ag] = await tx.insert(S.agreements).values({ kind: "partner", templateId: tpl.id, title: `${tpl.title}: ${row.b.name} (${row.t.name})`, partyAType: "gsn", partyBType: "brand", partyBId: row.b.id,
      valueMinor: row.a.cashMinor + row.a.productMinor, currency: cur, startsOn, endsOn, terms, termsHash: hash, sourceType: "partnership_application", sourceId: appId }).returning({ id: S.agreements.id });
    await tx.insert(S.agreementAcceptances).values({ agreementId: ag.id, partyType: "gsn", userId: admin.id, signerName: `GSN admin (${admin.email})`, termsHash: hash, ip: await clientIp(), userAgent: h.get("user-agent")?.slice(0, 300) });
    await tx.update(S.partnershipApplications).set({ status: "approved", decisionNote: note, decidedBy: admin.id, decidedAt: new Date(), agreementId: ag.id }).where(eq(S.partnershipApplications.id, appId));
    await audit(admin.id, "partnership.approved", `application:${appId}`, { agreement: ag.id, termsHash: hash }, tx);
    return ag.id;
  });
  await notifyBrand(row.b.id, { kind: "billing", title: `"${row.t.name}" approved: accept the agreement`, body: "Read and accept the partnership agreement to start your status.", href: `/agreements/${agId}` });
  revalidatePath("/admin/commerce");
  return saved();
}

/* ------------------------------------------------------------------ agreements */

/**
 * A party accepts an agreement. The hash of the text shown must match the stored terms, so nobody accepts an outdated copy.
 * Records who, when, IP and browser. When every party has accepted, the agreement and its source become active.
 */
export async function acceptAgreement(agreementId: string, side: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await agreementRole(agreementId);
  const me = ctx?.sides.find((s) => s.type === side);
  if (!ctx || !me) return { error: "You can't accept this agreement for that party." };
  const a = ctx.agreement;
  if (a.status !== "sent") return { error: "This agreement is no longer open." };
  if (str(fd, "termsHash") !== a.termsHash) return { error: "The terms changed since you opened them. Reload and read them again." };
  if (fd.get("agree") !== "on") return { error: "Tick the box to confirm you agree." };
  const signerName = str(fd, "signerName").slice(0, 120);
  if (signerName.length < 3) return { error: "Type your full name as signature." };
  const db = await getDb(); const h = await headers();
  const done = await db.transaction(async (tx) => {
    const ins = await tx.insert(S.agreementAcceptances).values({ agreementId, partyType: side, partyId: me.id, userId: ctx.user.id, signerName, termsHash: a.termsHash, ip: await clientIp(), userAgent: h.get("user-agent")?.slice(0, 300) })
      .onConflictDoNothing().returning({ id: S.agreementAcceptances.id });
    if (!ins.length) return "already";
    const sides = await tx.select({ t: S.agreementAcceptances.partyType }).from(S.agreementAcceptances).where(eq(S.agreementAcceptances.agreementId, agreementId));
    const all = [a.partyAType, a.partyBType].every((t) => sides.some((s) => s.t === t));
    if (all) {
      await tx.update(S.agreements).set({ status: "accepted" }).where(eq(S.agreements.id, agreementId));
      if (a.sourceType === "partnership_application" && a.sourceId) await tx.update(S.partnershipApplications).set({ status: "active" }).where(and(eq(S.partnershipApplications.id, a.sourceId), eq(S.partnershipApplications.status, "approved")));
    }
    await audit(ctx.user.id, "agreement.accepted", `agreement:${agreementId}`, { side, termsHash: a.termsHash, complete: all }, tx);
    return all ? "complete" : "partial";
  });
  if (done === "already") return { error: "This party has already accepted." };
  revalidatePath(`/agreements/${agreementId}`);
  return saved();
}

export async function declineAgreement(agreementId: string, side: string): Promise<FormState> {
  const ctx = await agreementRole(agreementId);
  if (!ctx || !ctx.sides.some((s) => s.type === side)) return { error: "You can't decline this agreement." };
  const db = await getDb();
  const [a] = await db.update(S.agreements).set({ status: "declined" }).where(and(eq(S.agreements.id, agreementId), eq(S.agreements.status, "sent"))).returning();
  if (a?.sourceType === "partnership_application" && a.sourceId) await db.update(S.partnershipApplications).set({ status: "withdrawn" }).where(eq(S.partnershipApplications.id, a.sourceId));
  if (a) await audit(ctx.user.id, "agreement.declined", `agreement:${agreementId}`, { side });
  revalidatePath(`/agreements/${agreementId}`);
}

/** Admin saves a new version of a template. Agreements already drawn keep their own frozen text. */
export async function saveTemplate(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin(); if (!admin) return { error: "Only platform admins can edit templates." };
  const kind = str(fd, "kind"), title = str(fd, "title").slice(0, 120), body = str(fd, "body");
  if (!(kind in AGREEMENT_KINDS)) return { error: "Choose an agreement kind." };
  if (title.length < 3 || body.length < 50) return { error: "Give the template a title and its full text." };
  const db = await getDb();
  await db.transaction(async (tx) => {
    const old = await tx.select({ v: S.agreementTemplates.version }).from(S.agreementTemplates).where(eq(S.agreementTemplates.kind, kind));
    await tx.update(S.agreementTemplates).set({ active: false }).where(eq(S.agreementTemplates.kind, kind));
    const version = Math.max(0, ...old.map((o) => o.v)) + 1;
    await tx.insert(S.agreementTemplates).values({ kind, title, body, version, createdBy: admin.id });
    await audit(admin.id, "agreement.template_saved", `template:${kind}`, { version, hash: termsHash(body) }, tx);
  });
  revalidatePath("/admin/commerce");
  return saved();
}
