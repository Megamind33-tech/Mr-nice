"use server";
/** Admin decisions on purchase-order disputes. A decision never moves money: refunds go to the refund queue and count only once the provider confirms them. */
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { audit } from "@/lib/billing/server";
import { notifyUser } from "@/lib/notify";
import { disputeNoteProblem, type DisputeOutcome } from "@/lib/reports";
import type { FormState } from "./auth";

export async function decidePoDispute(poId: string, outcome: DisputeOutcome, _p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Only platform admins can decide disputes." };
  const note = String(fd.get("note") ?? "").trim().slice(0, 2000);
  const bad = disputeNoteProblem(note); if (bad) return { error: bad };
  const db = await getDb();
  const [po] = await db.select().from(S.purchaseOrders).where(eq(S.purchaseOrders.id, poId));
  if (!po || po.status !== "disputed") return { error: "This order is no longer in dispute. Refresh." };
  const to = outcome === "supplier" ? "received" : "cancelled";
  const now = new Date();
  const payments = outcome === "club" ? await db.select().from(S.billingPayments).where(and(eq(S.billingPayments.sourceType, "purchase_order"), eq(S.billingPayments.sourceId, poId), eq(S.billingPayments.status, "succeeded"))) : [];
  const ok = await db.transaction(async (tx) => {
    const done = await tx.update(S.purchaseOrders).set({ status: to, ...(to === "received" ? { receivedAt: now } : {}) })
      .where(and(eq(S.purchaseOrders.id, poId), eq(S.purchaseOrders.status, "disputed"))).returning({ id: S.purchaseOrders.id });
    if (!done.length) return false;
    await tx.insert(S.poEvents).values({ poId, actorId: admin.id, kind: `admin_${to}`, note });
    for (const p of payments) await tx.insert(S.billingRefunds).values({ paymentId: p.id, amountMinor: p.amountMinor, reason: `Dispute decided for the club: ${note}`.slice(0, 500), status: "requested", requestedBy: admin.id });
    return true;
  });
  if (!ok) return { error: "Someone else decided this just now. Refresh." };
  await audit(admin.id, `po.dispute.${outcome}`, `po:${poId}`, { refundsRequested: payments.length });
  const [c] = await db.select({ ownerId: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.id, po.clubId));
  const staff = await db.select({ id: S.clubStaff.userId }).from(S.clubStaff).where(and(eq(S.clubStaff.clubId, po.clubId), eq(S.clubStaff.role, "admin")));
  const title = `GSN decided the dispute on "${po.title}"`;
  for (const id of new Set([po.supplierId, c?.ownerId, ...staff.map((s) => s.id)].filter(Boolean) as string[])) await notifyUser(id, { kind: "market", title, body: note, href: `/po/${poId}` });
  revalidatePath("/admin/disputes"); revalidatePath(`/po/${poId}`); revalidatePath("/admin/billing");
  return { values: { saved: String(now.getTime()) } };
}
