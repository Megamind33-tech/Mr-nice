"use server";
/** Payout accounts and payout requests. Money is marked paid only when the provider confirms the transfer. */
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { getUser } from "@/lib/auth";
import { audit } from "@/lib/billing/server";
import { parseMajor } from "@/lib/billing/rules";
import { notifyUser } from "@/lib/notify";
import { ACCOUNT_COOLING_HOURS, accountProblem, usableFromNow, maskNumber, PARTY_TYPES, type PartyType } from "@/lib/payouts";
import { approvePayout, canActFor, canChangeAccounts, cancelPayout, checkPayout, requestPayout } from "@/lib/payouts-server";
import { tooMany } from "@/lib/rate";
import type { FormState } from "./auth";

const touch = () => { revalidatePath("/dashboard/payouts"); revalidatePath("/me/payouts"); revalidatePath("/admin/payouts"); };
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

async function actor(partyType: string, partyId: string) {
  const user = await getUser();
  if (!user || !PARTY_TYPES.includes(partyType as PartyType)) return null;
  const party = { type: partyType as PartyType, id: partyId };
  return await canActFor(user.id, party) ? { user, party } : null;
}

export async function savePayoutAccount(partyType: string, partyId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const a = await actor(partyType, partyId);
  if (!a || !(await canChangeAccounts(a.user.id, a.party))) return { error: "You can't change where this money is paid. Ask the club's owner or an admin." };
  if (await tooMany(`payout-acct:${a.user.id}`, 10, 3600_000)) return { error: "Too many changes. Try again in an hour." };
  const currency = str(fd, "currency").toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) return { error: "Enter the currency code, for example ZMW." };
  const d = { method: str(fd, "method"), network: str(fd, "network") || undefined, accountNumber: str(fd, "accountNumber").replace(/\s/g, ""), accountName: str(fd, "accountName"), bankCode: str(fd, "bankCode") || undefined };
  const bad = accountProblem(d); if (bad) return { error: bad };
  if (str(fd, "confirm") !== "on") return { error: "Tick the box to confirm the account is yours." };
  const usableFrom = usableFromNow(new Date(), process.env);
  const db = await getDb();
  await db.transaction(async (tx) => {
    await tx.update(S.payoutAccounts).set({ active: false }).where(and(eq(S.payoutAccounts.partyType, a.party.type), eq(S.payoutAccounts.partyId, a.party.id), eq(S.payoutAccounts.currency, currency), eq(S.payoutAccounts.active, true)));
    await tx.insert(S.payoutAccounts).values({ partyType: a.party.type, partyId: a.party.id, currency, method: d.method, network: d.method === "mobile_money" ? d.network ?? null : null,
      accountNumber: d.accountNumber, accountName: d.accountName, bankCode: d.bankCode ?? null, country: str(fd, "country").toUpperCase().slice(0, 2) || null, usableFrom, createdBy: a.user.id });
  });
  await audit(a.user.id, "payout.account_saved", `${a.party.type}:${a.party.id}`, { currency, method: d.method, last4: d.accountNumber.slice(-4) });
  // Tell the account holder by every channel GSN has: a hijacked login changing the account is the main payout fraud.
  await notifyUser(a.user.id, { kind: "billing", title: `Payout account for ${currency} changed`, body: `Now ${maskNumber(d.accountNumber)} (${d.accountName}). Payouts to it start after ${ACCOUNT_COOLING_HOURS} hours. If this wasn't you, contact GSN now.`, href: "/me/payouts" });
  touch();
  return { values: { saved: String(Date.now()) } };
}

export async function setAutoPayout(partyType: string, partyId: string, accountId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const a = await actor(partyType, partyId);
  if (!a || !(await canChangeAccounts(a.user.id, a.party))) return { error: "Only the club's owner or an admin can change automatic payouts." };
  const db = await getDb();
  const [acct] = await db.select().from(S.payoutAccounts).where(and(eq(S.payoutAccounts.id, accountId), eq(S.payoutAccounts.partyId, a.party.id), eq(S.payoutAccounts.active, true)));
  if (!acct) return { error: "This account was replaced. Refresh." };
  const on = str(fd, "auto") === "on";
  const min = str(fd, "minimum") ? parseMajor(str(fd, "minimum"), acct.currency) : 0;
  if (min === null) return { error: "Enter the minimum as a number, for example 100." };
  await db.update(S.payoutAccounts).set({ autoPayout: on, autoMinimumMinor: min }).where(eq(S.payoutAccounts.id, acct.id));
  await audit(a.user.id, "payout.auto", `${a.party.type}:${a.party.id}`, { on, min });
  touch();
  return { values: { saved: String(Date.now()) } };
}

export async function requestPayoutAction(partyType: string, partyId: string, currency: string, provider: string, mode: string): Promise<FormState> {
  const a = await actor(partyType, partyId);
  if (!a) return { error: "You can't pay out this balance." };
  if (await tooMany(`payout-req:${a.user.id}`, 10, 3600_000)) return { error: "Too many requests. Try again in an hour." };
  const r = await requestPayout({ party: a.party, currency, provider, mode, auto: false, userId: a.user.id });
  touch();
  return "error" in r ? { error: r.error } : { values: { saved: String(Date.now()) } };
}

export async function checkPayoutAction(payoutId: string): Promise<FormState> {
  const user = await getUser();
  const [p] = await (await getDb()).select().from(S.payouts).where(eq(S.payouts.id, payoutId));
  if (!user || !p || !(await requireAdmin() || await canActFor(user.id, { type: p.partyType as PartyType, id: p.partyId }))) return { error: "Not available." };
  await checkPayout(payoutId);
  touch();
  return { values: { saved: String(Date.now()) } };
}

export async function approvePayoutAction(payoutId: string): Promise<FormState> {
  const admin = await requireAdmin(); if (!admin) return { error: "Admins only." };
  const err = await approvePayout(admin.id, payoutId);
  touch();
  return err ? { error: err } : { values: { saved: String(Date.now()) } };
}

export async function cancelPayoutAction(payoutId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin(); if (!admin) return { error: "Admins only." };
  const reason = str(fd, "reason");
  if (reason.length < 5) return { error: "Say why, so the party knows." };
  await cancelPayout(admin.id, payoutId, reason.slice(0, 300));
  touch();
  return { values: { saved: String(Date.now()) } };
}
