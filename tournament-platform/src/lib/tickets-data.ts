import "server-only";
import { and, asc, eq, gt, inArray, or, sql } from "drizzle-orm";
import QRCode from "qrcode";
import { getDb, schema as S } from "@/db";
import { gateCheck, makeTicketCode, type GateResult } from "@/lib/tickets";

/** Make sure a paid ticket order has one valid ticket per seat. Safe to call again: it only fills gaps and revives voided ones. */
export async function issueTickets(orderId: string) {
  const db = await getDb();
  const [o] = await db.select().from(S.orders).where(and(eq(S.orders.id, orderId), eq(S.orders.kind, "ticket")));
  if (!o || (o.status !== "paid" && o.status !== "fulfilled")) return 0;
  await db.update(S.tickets).set({ status: "valid" }).where(and(eq(S.tickets.orderId, o.id), eq(S.tickets.status, "void")));
  const have = new Set((await db.select({ seq: S.tickets.seq }).from(S.tickets).where(eq(S.tickets.orderId, o.id))).map((r) => r.seq));
  const missing = Array.from({ length: o.quantity }, (_, i) => i + 1).filter((n) => !have.has(n));
  if (missing.length) await db.insert(S.tickets).values(missing.map((seq) => ({ orderId: o.id, eventId: o.itemId, clubId: o.clubId, seq, code: makeTicketCode() }))).onConflictDoNothing();
  return missing.length;
}

/** Cancelled or unpaid again: unused tickets stop working. Used ones stay as a record. */
export async function voidTickets(orderId: string) {
  const db = await getDb();
  await db.update(S.tickets).set({ status: "void" }).where(and(eq(S.tickets.orderId, orderId), eq(S.tickets.status, "valid")));
}

export async function ticketsForOrder(orderId: string) {
  const db = await getDb();
  const rows = await db.select().from(S.tickets).where(eq(S.tickets.orderId, orderId)).orderBy(asc(S.tickets.seq));
  return Promise.all(rows.map(async (t) => ({ ...t, qr: await QRCode.toString(`TKT-${t.code}`, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) })));
}

/** The club a user may check tickets for: owner, admin, or staff with the gate, secretary or team manager role. */
export async function gateClubFor(userId: string) {
  const db = await getDb();
  const [owned] = await db.select({ id: S.clubs.id, name: S.clubs.name }).from(S.clubs).where(eq(S.clubs.ownerId, userId)).limit(1);
  if (owned) return owned;
  const [staffed] = await db.select({ id: S.clubs.id, name: S.clubs.name }).from(S.clubs)
    .innerJoin(S.clubStaff, and(eq(S.clubStaff.clubId, S.clubs.id), eq(S.clubStaff.userId, userId), inArray(S.clubStaff.role, ["admin", "gate", "secretary", "team_manager"])))
    .orderBy(S.clubStaff.createdAt).limit(1);
  return staffed ?? null;
}

export type CheckIn = GateResult & { holder?: string; event?: string; seat?: string };

/** Let one ticket in. The update only succeeds while the ticket is still valid, so two gates cannot admit it twice. */
export async function checkIn(clubId: string, code: string, staffId: string): Promise<CheckIn> {
  const db = await getDb();
  const [t] = await db.select({ id: S.tickets.id, clubId: S.tickets.clubId, status: S.tickets.status, usedAt: S.tickets.usedAt, seq: S.tickets.seq, qty: S.orders.quantity,
    holder: S.orders.buyerName, event: S.ticketEvents.title, startsAt: S.ticketEvents.startsAt })
    .from(S.tickets).innerJoin(S.orders, eq(S.orders.id, S.tickets.orderId)).leftJoin(S.ticketEvents, eq(S.ticketEvents.id, S.tickets.eventId))
    .where(eq(S.tickets.code, code));
  const seen = t && t.clubId === clubId ? { holder: t.holder, event: t.event ?? undefined, seat: `Ticket ${t.seq} of ${t.qty}` } : {};
  const r = gateCheck(t, clubId);
  if (!r.ok) return { ...r, ...seen };
  const done = await db.update(S.tickets).set({ status: "used", usedAt: new Date(), usedBy: staffId })
    .where(and(eq(S.tickets.id, t!.id), eq(S.tickets.status, "valid"))).returning({ id: S.tickets.id });
  if (!done.length) { const [again] = await db.select({ usedAt: S.tickets.usedAt }).from(S.tickets).where(eq(S.tickets.id, t!.id)); return { ok: false, reason: "used", usedAt: again?.usedAt, ...seen }; }
  return { ok: true, ...seen };
}

/** Today's and upcoming events with tickets issued and people let in, for the gate screen. */
export async function gateEvents(clubId: string) {
  const db = await getDb();
  return db.select({ id: S.ticketEvents.id, title: S.ticketEvents.title, startsAt: S.ticketEvents.startsAt,
    issued: sql<number>`count(${S.tickets.id}) filter (where ${S.tickets.status} <> 'void')::int`, admitted: sql<number>`count(${S.tickets.id}) filter (where ${S.tickets.status} = 'used')::int` })
    .from(S.ticketEvents).leftJoin(S.tickets, eq(S.tickets.eventId, S.ticketEvents.id))
    .where(and(eq(S.ticketEvents.clubId, clubId), or(gt(S.ticketEvents.startsAt, sql`now() - interval '1 day'`))))
    .groupBy(S.ticketEvents.id).orderBy(asc(S.ticketEvents.startsAt)).limit(6);
}
