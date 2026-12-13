"use server";
/** Buying second-hand gear through GSN: the buyer pays, GSN holds the record, the seller sends, the buyer confirms. */
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, gt, inArray } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { isAdminEmail } from "@/lib/admin";
import { getUser } from "@/lib/auth";
import { audit, buyerCountry, createPayment } from "@/lib/billing/server";
import { providersWithWallet } from "@/lib/billing/providers";
import { notifyUser } from "@/lib/notify";
import { buyableProblem, canMoveMarketOrder, MARKET_ORDER_STATUS, type MarketOrderStatus } from "@/lib/procurement";
import { tooMany } from "@/lib/rate";
import type { FormState } from "./auth";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function buyListing(listingId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in to buy." };
  if (!/^[0-9a-f-]{36}$/.test(listingId)) return { error: "Listing not found." };
  const db = await getDb();
  const [l] = await db.select().from(S.marketListings).where(eq(S.marketListings.id, listingId));
  if (!l) return { error: "Listing not found." };
  const problem = buyableProblem(l, user.id); if (problem) return { error: problem };
  const delivery = str(fd, "delivery").slice(0, 500);
  if (delivery.length < 10) return { error: "Say how you'll collect it or where to send it, with a phone number.", values: { delivery } };
  // One buyer at a time: an unpaid order from someone else in the last 30 minutes holds the item.
  const [held] = await db.select({ id: S.marketOrders.id }).from(S.marketOrders)
    .where(and(eq(S.marketOrders.listingId, l.id), eq(S.marketOrders.status, "pending"), gt(S.marketOrders.createdAt, new Date(Date.now() - 30 * 6e4))));
  if (held) return { error: "Someone is paying for this right now. Try again in half an hour." };
  if (await tooMany(`checkout:${user.id}`, 20, 36e5)) return { error: "Too many attempts. Please wait a few minutes." };
  const country = await buyerCountry(str(fd, "country") || undefined);
  const provider = (await providersWithWallet(country || null, l.currency, { includeSandbox: isAdminEmail(user.email) })).find((p) => p.id === fd.get("provider"));
  if (!provider) return { error: "Choose a way to pay that works for this currency." };
  const [o] = await db.insert(S.marketOrders).values({ listingId: l.id, buyerId: user.id, sellerId: l.sellerId, title: l.title, amountMinor: l.priceMinor!, currency: l.currency, delivery }).returning({ id: S.marketOrders.id });
  const res = await createPayment({ purpose: "marketplace", userId: user.id, email: user.email, owner: { type: "user", id: user.id }, beneficiary: { type: "seller", id: l.sellerId },
    source: { type: "market_order", id: o.id }, amountMinor: l.priceMinor!, currency: l.currency, description: `Marketplace: ${l.title}`, provider, baseUrl: await origin(), auditData: { listing: l.id } });
  if ("error" in res) { await db.update(S.marketOrders).set({ status: "cancelled" }).where(eq(S.marketOrders.id, o.id)); return { error: res.error }; }
  redirect(res.redirect);
}

export async function moveMarketOrder(id: string, to: MarketOrderStatus): Promise<FormState | void> {
  const user = await getUser();
  if (!user || !/^[0-9a-f-]{36}$/.test(id)) return { error: "Sign in first." };
  const db = await getDb();
  const [o] = await db.select().from(S.marketOrders).where(eq(S.marketOrders.id, id));
  if (!o || (o.buyerId !== user.id && o.sellerId !== user.id)) return { error: "Order not found." };
  const side = o.sellerId === user.id ? "seller" : "buyer";
  if (!canMoveMarketOrder(o.status, to, side)) return { error: "That isn't possible now. Refresh." };
  const done = await db.update(S.marketOrders).set({ status: to, ...(to === "shipped" ? { shippedAt: new Date() } : to === "received" ? { receivedAt: new Date() } : {}) })
    .where(and(eq(S.marketOrders.id, id), inArray(S.marketOrders.status, [o.status]))).returning({ id: S.marketOrders.id });
  if (!done.length) return { error: "Someone else changed this just now. Refresh." };
  await audit(user.id, `market_order.${to}`, `market_order:${id}`);
  await notifyUser(side === "seller" ? o.buyerId : o.sellerId, { kind: "market", title: `"${o.title}": ${MARKET_ORDER_STATUS[to]}`, href: "/me/purchases" });
  revalidatePath("/me/purchases");
}
