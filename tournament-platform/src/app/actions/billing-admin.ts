"use server";
import { releaseUnsentFor } from "@/lib/payouts-server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { audit, decideRefund, grantComplimentary } from "@/lib/billing/server";
import { parseMajor } from "@/lib/billing/rules";
import type { FormState } from "./auth";

const done = (): FormState => { revalidatePath("/admin/billing"); revalidatePath("/pricing"); return { values: { saved: String(Date.now()) } }; };
const vals = (fd: FormData) => Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
const deny: FormState = { error: "Only platform admins can do this." };

const priceSchema = z.object({
  plan: z.string().uuid("Choose a plan."), interval: z.enum(["month", "quarter", "year"]),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code, like USD or KES."),
  country: z.string().trim().toUpperCase().regex(/^([A-Z]{2})?$/, "Use a 2-letter country code, like ZM, or leave it empty for everywhere else."),
  amount: z.string().trim(), trialDays: z.coerce.number().int().min(0).max(90).default(0),
});

/** Prices are never edited in place: a new price replaces the old one for new buyers, and past payments keep theirs. */
export async function addPrice(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin(); if (!admin) return deny;
  const values = vals(fd);
  const d = priceSchema.safeParse(values);
  if (!d.success) return { error: d.error.issues[0].message, values };
  const minor = parseMajor(d.data.amount, d.data.currency);
  if (minor === null || minor <= 0) return { error: "Enter the price as a number, like 45 or 45.50.", values };
  const db = await getDb();
  const [row] = await db.insert(S.billingPrices).values({ planId: d.data.plan, interval: d.data.interval, currency: d.data.currency, country: d.data.country || null, amountMinor: minor, trialDays: d.data.trialDays }).returning({ id: S.billingPrices.id });
  await audit(admin.id, "price.add", `price:${row.id}`, { ...d.data, amountMinor: minor });
  return done();
}

export async function setPriceActive(id: string, active: boolean) {
  const admin = await requireAdmin(); if (!admin) return;
  await (await getDb()).update(S.billingPrices).set({ active }).where(eq(S.billingPrices.id, id));
  await audit(admin.id, active ? "price.on" : "price.off", `price:${id}`);
  done();
}

const voucherSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,30}$/, "Codes use letters, numbers and dashes (3 to 30)."),
  kind: z.enum(["percent", "amount"]), value: z.string().trim(), currency: z.string().trim().toUpperCase().regex(/^([A-Z]{3})?$/).default(""),
  plan: z.string().default(""), maxUses: z.string().regex(/^\d{0,6}$/, "Max uses is a whole number.").default(""), expires: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).default(""),
});

export async function addVoucher(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin(); if (!admin) return deny;
  const values = vals(fd);
  const d = voucherSchema.safeParse(values);
  if (!d.success) return { error: d.error.issues[0].message, values };
  let percentOff: number | null = null, amountOffMinor: number | null = null;
  if (d.data.kind === "percent") {
    percentOff = /^\d{1,3}$/.test(d.data.value) ? Number(d.data.value) : NaN;
    if (!(percentOff >= 1 && percentOff <= 100)) return { error: "Percent off is a whole number from 1 to 100.", values };
  } else {
    if (!d.data.currency) return { error: "An amount off needs a currency.", values };
    amountOffMinor = parseMajor(d.data.value, d.data.currency);
    if (!amountOffMinor || amountOffMinor <= 0) return { error: "Enter the amount off as a number.", values };
  }
  const db = await getDb();
  const [dupe] = await db.select({ id: S.billingVouchers.id }).from(S.billingVouchers).where(eq(S.billingVouchers.code, d.data.code));
  if (dupe) return { error: "That code already exists.", values };
  const [row] = await db.insert(S.billingVouchers).values({
    code: d.data.code, percentOff, amountOffMinor, currency: amountOffMinor ? d.data.currency : null, planId: /^[0-9a-f-]{36}$/.test(d.data.plan) ? d.data.plan : null,
    maxUses: d.data.maxUses ? Number(d.data.maxUses) : null, expiresAt: d.data.expires ? new Date(d.data.expires + "T23:59:59Z") : null,
  }).returning({ id: S.billingVouchers.id });
  await audit(admin.id, "voucher.add", `voucher:${row.id}`, d.data);
  return done();
}

export async function setVoucherActive(id: string, active: boolean) {
  const admin = await requireAdmin(); if (!admin) return;
  await (await getDb()).update(S.billingVouchers).set({ active }).where(eq(S.billingVouchers.id, id));
  await audit(admin.id, active ? "voucher.on" : "voucher.off", `voucher:${id}`);
  done();
}

export async function decideRefundAction(id: string, approve: boolean, _p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin(); if (!admin) return deny;
  const raw = String(fd.get("amount") ?? "").trim();
  let amount: number | undefined;
  if (approve && raw) {
    const [r] = await (await getDb()).select({ cur: S.billingPayments.currency }).from(S.billingRefunds).innerJoin(S.billingPayments, eq(S.billingPayments.id, S.billingRefunds.paymentId)).where(eq(S.billingRefunds.id, id));
    const m = r ? parseMajor(raw, r.cur) : null;
    if (!m || m <= 0) return { error: "Enter the amount as a number, or leave it empty for the full request." };
    amount = m;
  }
  if (approve) { // a payout that has not left yet gives the payment back first, so refunded money is never paid out too
    const [r] = await (await getDb()).select({ pid: S.billingRefunds.paymentId }).from(S.billingRefunds).where(eq(S.billingRefunds.id, id));
    if (r) await releaseUnsentFor(r.pid, admin.id);
  }
  const err = await decideRefund(admin.id, id, approve, amount);
  return err ? { error: err } : done();
}

const grantSchema = z.object({ who: z.string().trim().min(1, "Enter a player's email or a club's web name."), plan: z.enum(["player_standard", "player_pro", "fan_plus", "fan_premium", "fan_vip", "club_premium"]), months: z.coerce.number().int().min(1).max(24) });

export async function grantPlan(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin(); if (!admin) return deny;
  const values = vals(fd);
  const d = grantSchema.safeParse(values);
  if (!d.success) return { error: d.error.issues[0].message, values };
  const db = await getDb();
  let subject: { type: "user" | "club"; id: string; userId: string } | null = null;
  if (!d.data.plan.startsWith("club")) {
    const [u] = await db.select({ id: S.users.id }).from(S.users).where(eq(S.users.email, d.data.who.toLowerCase()));
    if (u) subject = { type: "user", id: u.id, userId: u.id };
  } else {
    const [c] = await db.select({ id: S.clubs.id, owner: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.slug, d.data.who.toLowerCase()));
    if (c) subject = { type: "club", id: c.id, userId: c.owner };
  }
  if (!subject) return { error: !d.data.plan.startsWith("club") ? "No account has that email." : "No club has that web name.", values };
  const err = await grantComplimentary(admin.id, subject, d.data.plan, d.data.months);
  return err ? { error: err, values } : done();
}
