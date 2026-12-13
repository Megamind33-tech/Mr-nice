"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema as S } from "@/db";
import { isAdminEmail } from "@/lib/admin";
import { getUser } from "@/lib/auth";
import { requireAdmin } from "@/lib/admin";
import { audit, buyerCountry, createPayment } from "@/lib/billing/server";
import { providersFor } from "@/lib/billing/providers";
import { tooMany } from "@/lib/rate";
import { createHash, randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { formatGrands, grandsToMinor, GUARDIAN_LINK_DAYS, MAX_TOPUP_GRANDS } from "@/lib/wallet";
import { walletRate } from "@/lib/wallet-server";
import type { FormState } from "./auth";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Buy Grands. They reach the wallet only when the provider confirms the payment; the fan pays the provider's fee. */
export async function topUp(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in first." };
  const currency = str(fd, "currency").toUpperCase();
  const rate = await walletRate(currency);
  if (!rate) return { error: `Grands aren't sold in ${currency || "this currency"} yet.` };
  const grands = Number(str(fd, "grands"));
  if (!Number.isInteger(grands) || grands < 10 || grands > MAX_TOPUP_GRANDS) return { error: `Choose between G10 and ${formatGrands(grandsToMinor(MAX_TOPUP_GRANDS, rate), rate)}.` };
  if (str(fd, "adult") !== "on") return { error: "Confirm you are 18 or over. Under 18, a parent or guardian tops up for you." };
  if (await tooMany(`topup:${user.id}`, 10, 864e5)) return { error: "You've topped up many times today. Try again tomorrow." };
  const country = await buyerCountry(str(fd, "country") || undefined);
  const provider = (await providersFor(country || null, currency, { includeSandbox: isAdminEmail(user.email) })).find((p) => p.id === fd.get("provider"));
  if (!provider) return { error: "Choose a way to pay that works for this currency." };
  const amountMinor = grandsToMinor(grands, rate);
  const res = await createPayment({ purpose: "wallet_topup", userId: user.id, email: user.email, owner: { type: "user", id: user.id }, beneficiary: { type: "wallet", id: null },
    source: { type: "wallet_topup", id: null }, amountMinor, currency, description: `${formatGrands(amountMinor, rate)} for your GSN Wallet`, provider, baseUrl: await origin(), auditData: { grands } });
  if ("error" in res) return { error: res.error };
  redirect(res.redirect);
}

export async function setWalletLimit(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in first." };
  const currency = str(fd, "currency").toUpperCase();
  const rate = await walletRate(currency);
  if (!rate) return { error: "Choose a currency." };
  const raw = str(fd, "limit");
  const g = raw === "" ? null : Number(raw);
  if (g !== null && (!Number.isInteger(g) || g <= 0)) return { error: "Enter the limit in whole Grands, for example 200, or leave it empty for no limit." };
  const limit = g === null ? null : grandsToMinor(g, rate);
  await (await getDb()).insert(S.walletSettings).values({ userId: user.id, monthlyLimitMinor: limit, currency }).onConflictDoUpdate({ target: S.walletSettings.userId, set: { monthlyLimitMinor: limit, currency, updatedAt: new Date() } });
  await audit(user.id, "wallet.limit", `user:${user.id}`, { limit, currency });
  revalidatePath("/me/wallet");
  return { values: { saved: String(Date.now()) } };
}

/** An admin publishes the Grand's price in a currency. It applies to future top-ups only: lots keep what was paid. */
export async function setWalletRate(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Admins only." };
  const currency = str(fd, "currency").toUpperCase();
  const minor = Number(str(fd, "minorPerGrand"));
  if (!/^[A-Z]{3}$/.test(currency)) return { error: "Enter a three-letter currency code, for example ZMW." };
  if (!Number.isInteger(minor) || minor <= 0 || minor > 1_000_000) return { error: "Enter the price of one Grand in the currency's smallest unit, for example 10 for USD 0.10." };
  await (await getDb()).insert(S.walletRates).values({ currency, minorPerGrand: minor, updatedBy: admin.id }).onConflictDoUpdate({ target: S.walletRates.currency, set: { minorPerGrand: minor, updatedBy: admin.id, updatedAt: new Date() } });
  await audit(admin.id, "wallet.rate", `currency:${currency}`, { minorPerGrand: minor });
  revalidatePath("/admin/wallet");
  return { values: { saved: String(Date.now()) } };
}

export const tokenHash = async (t: string) => createHash("sha256").update(t).digest("hex");

/** Under 18: the child asks, a parent or guardian pays. The child gets a link to send; it carries no payment details. */
export async function askGuardian(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in first." };
  const currency = str(fd, "currency").toUpperCase();
  const rate = await walletRate(currency);
  if (!rate) return { error: `Grands aren't sold in ${currency || "this currency"} yet.` };
  const grands = Number(str(fd, "grands"));
  if (!Number.isInteger(grands) || grands < 10 || grands > 1000) return { error: "Ask for between G10 and G1,000." };
  if (await tooMany(`askguardian:${user.id}`, 5, 864e5)) return { error: "You've asked several times today. Try again tomorrow." };
  const token = randomBytes(24).toString("base64url");
  await (await getDb()).insert(S.walletTopupRequests).values({ childUserId: user.id, grands, currency, note: str(fd, "note").slice(0, 200) || null,
    tokenHash: await tokenHash(token), expiresAt: new Date(Date.now() + GUARDIAN_LINK_DAYS * 864e5) });
  await audit(user.id, "wallet.ask_guardian", `user:${user.id}`, { grands, currency });
  redirect(`/me/wallet?link=${token}#guardian`);
}

/** The guardian, signed in, pays for the child's Grands. The Grands go to the child; the guardian pays the provider fee. */
export async function payForChild(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in first." };
  const db = await getDb();
  const [req] = await db.select().from(S.walletTopupRequests).where(eq(S.walletTopupRequests.tokenHash, await tokenHash(str(fd, "token"))));
  if (!req || req.status !== "open" || req.expiresAt < new Date()) return { error: "This request is no longer open." };
  if (req.childUserId === user.id) return { error: "A parent or guardian pays this, not you. Send them the link." };
  if (str(fd, "adult") !== "on") return { error: "Confirm you are the parent or guardian, aged 18 or over." };
  const rate = await walletRate(req.currency);
  if (!rate) return { error: "Grands aren't sold in this currency now." };
  const country = await buyerCountry(str(fd, "country") || undefined);
  const provider = (await providersFor(country || null, req.currency, { includeSandbox: isAdminEmail(user.email) })).find((p) => p.id === fd.get("provider"));
  if (!provider) return { error: "Choose a way to pay that works for this currency." };
  const amountMinor = grandsToMinor(req.grands, rate);
  const res = await createPayment({ purpose: "wallet_topup", userId: user.id, email: user.email, owner: { type: "user", id: user.id }, beneficiary: { type: "wallet", id: req.childUserId },
    source: { type: "wallet_topup_request", id: req.id }, amountMinor, currency: req.currency, description: `${formatGrands(amountMinor, rate)} for a child's GSN Wallet`, provider, baseUrl: await origin(), auditData: { grands: req.grands, child: req.childUserId } });
  if ("error" in res) return { error: res.error };
  redirect(res.redirect);
}

export async function declineForChild(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in first." };
  const db = await getDb();
  const done = await db.update(S.walletTopupRequests).set({ status: "declined", guardianUserId: user.id, answeredAt: new Date() })
    .where(and(eq(S.walletTopupRequests.tokenHash, await tokenHash(str(fd, "token"))), eq(S.walletTopupRequests.status, "open"))).returning({ id: S.walletTopupRequests.id });
  if (!done.length) return { error: "This request is no longer open." };
  return { values: { saved: String(Date.now()) } };
}
