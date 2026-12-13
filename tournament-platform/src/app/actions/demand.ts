"use server";
/** Suppliers pricing combined demand from the board, and admins editing industry pitches. */
import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { getUser } from "@/lib/auth";
import { audit } from "@/lib/billing/server";
import { formatMoney, parseMajor } from "@/lib/billing/rules";
import { bulkOfferProblem, TRANSACTION_MODELS } from "@/lib/demand";
import { alreadyPriced, demandNeeds, matchingListings } from "@/lib/demand-data";
import { notifyUser } from "@/lib/notify";
import { tooMany } from "@/lib/rate";
import { FEE_KINDS } from "@/lib/sponsor";
import { MAX_REQUESTS_PER_NEED, NEED_KINDS } from "@/lib/supply";
import type { FormState } from "./auth";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const keep = (fd: FormData) => Object.fromEntries([...fd].map(([k, v]) => [k, String(v)]));

/**
 * One price, sent as a quote to every matching open need in this currency. Each club sees it on its own need page and
 * accepts or not; accepting creates that club's purchase order as usual. Clubs the supplier belongs to are skipped.
 */
export async function offerToAll(kind: string, country: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in to offer a price." };
  if (!(kind in NEED_KINDS)) return { error: "Unknown kind of need." };
  const listings = await matchingListings(user.id, kind);
  const listing = listings.find((l) => l.id === str(fd, "listingId"));
  if (!listing) return { error: "Choose one of your active listings that matches this need.", values: keep(fd) };
  const currency = str(fd, "currency");
  const priceMinor = parseMajor(str(fd, "price"), currency);
  const validDays = Number(str(fd, "validDays")), note = str(fd, "note").slice(0, 1000);
  const db = await getDb();
  const needs = (await demandNeeds(kind, country)).filter((n) => n.currency === currency);
  const priced = await alreadyPriced(user.id, needs.map((n) => n.id));
  const mine = new Set((await db.select({ c: S.clubs.id }).from(S.clubs).where(eq(S.clubs.ownerId, user.id))).map((r) => r.c)
    .concat((await db.select({ c: S.clubStaff.clubId }).from(S.clubStaff).where(eq(S.clubStaff.userId, user.id))).map((r) => r.c)));
  const targets = needs.filter((n) => !priced.has(n.id) && !mine.has(n.clubId));
  const problem = bulkOfferProblem({ priceMinor, validDays, note, matching: targets.length });
  if (problem) return { error: problem, values: keep(fd) };
  if (await tooMany(`bulkquote:${user.id}`, 5, 864e5)) return { error: "You have sent a lot of offers today. Try again tomorrow.", values: keep(fd) };
  const validUntil = new Date(Date.now() + validDays * 864e5).toISOString().slice(0, 10);
  let sent = 0;
  for (const n of targets) {
    const [{ c }] = await db.select({ c: sql<number>`count(*)::int` }).from(S.quoteRequests).where(eq(S.quoteRequests.needId, n.id));
    if (c >= MAX_REQUESTS_PER_NEED) continue;
    const added = await db.insert(S.quoteRequests).values({ needId: n.id, supplierId: user.id, listingId: listing.id, message: "Offered from the GSN demand board.", status: "quoted",
      priceMinor, currency, note, validUntil, respondedAt: new Date() }).onConflictDoNothing().returning({ id: S.quoteRequests.id });
    if (!added.length) continue;
    sent++;
    const [club] = await db.select({ owner: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.id, n.clubId));
    const admins = await db.select({ id: S.clubStaff.userId }).from(S.clubStaff).where(and(eq(S.clubStaff.clubId, n.clubId), eq(S.clubStaff.role, "admin")));
    for (const id of new Set([club?.owner, ...admins.map((a) => a.id)].filter(Boolean) as string[]))
      await notifyUser(id, { kind: "market", title: `A supplier priced "${n.title}"`, body: `${formatMoney(priceMinor!, currency)}, valid until ${validUntil}`, href: `/dashboard/needs/${n.id}` });
  }
  await audit(user.id, "demand.bulk_offer", `listing:${listing.id}`, { kind, country, currency, sent });
  revalidatePath("/demand"); revalidatePath(`/demand/${kind}`);
  return { values: { saved: `Price sent to ${sent} club${sent === 1 ? "" : "s"}.` } };
}

export async function saveIndustry(key: string, _p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin(); if (!admin) return { error: "Admins only." };
  const model = str(fd, "model"), feeKind = str(fd, "feeKind");
  if (!(model in TRANSACTION_MODELS)) return { error: "Choose a transaction model." };
  if (!(feeKind in FEE_KINDS)) return { error: "Choose a fee rule." };
  const needKinds = fd.getAll("needKinds").map(String).filter((k) => k in NEED_KINDS);
  const fields = { name: str(fd, "name"), offer: str(fd, "offer"), businessBenefit: str(fd, "businessBenefit"), beneficiaryBenefit: str(fd, "beneficiaryBenefit"), metrics: str(fd, "metrics") };
  if (Object.values(fields).some((v) => v.length < 3)) return { error: "Fill in every text field." };
  await (await getDb()).update(S.industryTemplates).set({ ...fields, model, feeKind, needKinds, licensed: fd.get("licensed") === "on", active: fd.get("active") === "on", updatedAt: new Date() })
    .where(eq(S.industryTemplates.key, key));
  await audit(admin.id, "industry.saved", `industry:${key}`, {});
  revalidatePath("/admin/industries"); revalidatePath(`/brands/industries/${key}`); revalidatePath("/brands");
  return { values: { saved: String(Date.now()) } };
}
