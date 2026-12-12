"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { isAdminEmail, requireAdmin } from "@/lib/admin";
import { tooMany } from "@/lib/rate";
import { myPlayer } from "@/lib/player-studio";
import { audit, buyerCountry, createPayment } from "@/lib/billing/server";
import { providersFor } from "@/lib/billing/providers";
import { toCents } from "@/lib/site-data";
import { FUND_CURRENCY, giftProblem, requestSchema } from "@/lib/access-fund";
import { approveRequest, declineRequest, grantablePlans } from "@/lib/access-fund-data";
import type { FormState } from "./auth";

const vals = (fd: FormData) => Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
const refresh = () => { revalidatePath("/access-fund"); revalidatePath("/player/access-fund"); revalidatePath("/admin/access-fund"); };

const giftSchema = z.object({ amount: z.string(), provider: z.string().min(1, "Choose a way to pay."), country: z.string().optional() });

/** Anyone signed in gives to the fund. Counted only once the provider confirms the payment. */
export async function giveToFund(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser(); if (!user) return { error: "Sign in first." };
  const d = giftSchema.safeParse(vals(fd)); if (!d.success) return { error: d.error.issues[0].message };
  const amount = toCents(d.data.amount);
  const problem = giftProblem(amount); if (problem) return { error: problem };
  if (await tooMany(`checkout:${user.id}`, 20, 36e5)) return { error: "Too many attempts. Please wait a few minutes." };
  const country = await buyerCountry(d.data.country || undefined);
  const provider = (await providersFor(country || null, FUND_CURRENCY, { includeSandbox: isAdminEmail(user.email) })).find((p) => p.id === d.data.provider);
  if (!provider) return { error: "Choose a way to pay that works in your country." };
  const res = await createPayment({ purpose: "access_fund", userId: user.id, email: user.email, owner: { type: "user", id: user.id }, beneficiary: { type: "fund", id: null },
    source: { type: "access_fund", id: null }, amountMinor: amount, currency: FUND_CURRENCY, description: "Gift to the Player Access Fund", provider, baseUrl: await origin() });
  if ("error" in res) return { error: res.error };
  redirect(res.redirect);
}

/** A player asks the fund for a plan. One open request at a time; not while a player plan is running. */
export async function requestAccess(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser(); if (!user) return { error: "Sign in first." };
  const me = await myPlayer(user.id); if (!me) return { error: "Only players with a GSN player profile can ask the fund." };
  const d = requestSchema.safeParse(vals(fd)); if (!d.success) return { error: d.error.issues[0].message };
  if (await tooMany(`access-fund:${user.id}`, 5, 864e5)) return { error: "Too many requests today. Please try again tomorrow." };
  const plan = (await grantablePlans()).find((p) => p.code === d.data.plan); if (!plan) return { error: "Choose one of the plans shown." };
  const db = await getDb();
  const [open] = await db.select({ id: S.accessFundRequests.id }).from(S.accessFundRequests).where(and(eq(S.accessFundRequests.userId, user.id), eq(S.accessFundRequests.status, "requested")));
  if (open) return { error: "You already have a request waiting. You can withdraw it and ask again." };
  const [live] = await db.select({ id: S.billingSubscriptions.id }).from(S.billingSubscriptions).innerJoin(S.billingPlans, eq(S.billingPlans.id, S.billingSubscriptions.planId))
    .where(and(eq(S.billingSubscriptions.subjectType, "user"), eq(S.billingSubscriptions.subjectId, user.id), eq(S.billingPlans.audience, "player"),
      inArray(S.billingSubscriptions.status, ["active", "canceled"]), sql`${S.billingSubscriptions.currentPeriodEnd} > now()`));
  if (live) return { error: "You already have a player plan running. You can ask the fund when it ends." };
  const [r] = await db.insert(S.accessFundRequests).values({ userId: user.id, playerId: me.p.id, planId: plan.id, months: d.data.months, reason: d.data.reason }).returning();
  await audit(user.id, "access_fund.request", `access_fund_request:${r.id}`, { plan: plan.code, months: d.data.months });
  refresh();
  return {};
}

export async function withdrawRequest(id: string): Promise<FormState> {
  const user = await getUser(); if (!user) return { error: "Sign in first." };
  const db = await getDb();
  const [r] = await db.update(S.accessFundRequests).set({ status: "withdrawn" })
    .where(and(eq(S.accessFundRequests.id, id), eq(S.accessFundRequests.userId, user.id), eq(S.accessFundRequests.status, "requested"))).returning({ id: S.accessFundRequests.id });
  if (!r) return { error: "This request can no longer be withdrawn." };
  refresh();
  return {};
}

/** An administrator approves (drawing from the fund) or declines a request. */
export async function decideAccess(id: string, approve: boolean, _p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin(); if (!admin) return { error: "Not allowed." };
  const note = String(fd.get("note") ?? "").trim().slice(0, 500) || null;
  const err = approve ? await approveRequest(admin.id, id, note) : await declineRequest(admin.id, id, note);
  if (err) return { error: err };
  refresh();
  return {};
}
