import "server-only";
import { and, asc, desc, eq, gt, inArray, or, sql } from "drizzle-orm";
import QRCode from "qrcode";
import { getDb, schema as S } from "@/db";
import { gateCheck, HOLD_MINUTES, makeTicketCode, ticketScope, type GateResult } from "@/lib/tickets";
import { orgAllows, type OrgRole } from "@/lib/governance";
import { ROLE_AREAS } from "@/lib/club-access";

const GATE_ROLES = Object.entries(ROLE_AREAS).filter(([r, a]) => r !== "owner" && a.includes("gate")).map(([r]) => r);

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

/** The club a user may check tickets for: owner, or staff whose role opens the gate area (see club-access.ts). */
export async function gateClubFor(userId: string) {
  const db = await getDb();
  const [owned] = await db.select({ id: S.clubs.id, name: S.clubs.name }).from(S.clubs).where(eq(S.clubs.ownerId, userId)).limit(1);
  if (owned) return owned;
  const [staffed] = await db.select({ id: S.clubs.id, name: S.clubs.name }).from(S.clubs)
    .innerJoin(S.clubStaff, and(eq(S.clubStaff.clubId, S.clubs.id), eq(S.clubStaff.userId, userId), inArray(S.clubStaff.role, GATE_ROLES)))
    .orderBy(S.clubStaff.createdAt).limit(1);
  return staffed ?? null;
}

export type CheckIn = GateResult & { holder?: string; event?: string; seat?: string };

/** Let one ticket in. The update only succeeds while the ticket is still valid, so two gates cannot admit it twice. */
export async function checkIn(scope: string, code: string, staffId: string): Promise<CheckIn> {
  const db = await getDb();
  const [t] = await db.select({ id: S.tickets.id, clubId: S.tickets.clubId, organizationId: S.tickets.organizationId, status: S.tickets.status, usedAt: S.tickets.usedAt, seq: S.tickets.seq,
    qty: sql<number>`coalesce(${S.orders.quantity}, ${S.orgTicketOrders.quantity})`, holder: sql<string>`coalesce(${S.orders.buyerName}, ${S.users.email})`,
    event: sql<string | null>`coalesce(${S.ticketEvents.title}, ${S.orgTicketEvents.title})`, startsAt: sql<Date | null>`coalesce(${S.ticketEvents.startsAt}, ${S.orgTicketEvents.startsAt})` })
    .from(S.tickets).leftJoin(S.orders, eq(S.orders.id, S.tickets.orderId)).leftJoin(S.ticketEvents, eq(S.ticketEvents.id, S.tickets.eventId))
    .leftJoin(S.orgTicketOrders, eq(S.orgTicketOrders.id, S.tickets.orgOrderId)).leftJoin(S.users, eq(S.users.id, S.orgTicketOrders.userId))
    .leftJoin(S.orgTicketEvents, eq(S.orgTicketEvents.id, S.tickets.orgEventId))
    .where(eq(S.tickets.code, code));
  const g = t && { scope: ticketScope(t), status: t.status, usedAt: t.usedAt, startsAt: t.startsAt ? new Date(t.startsAt) : null };
  const seen = g && g.scope === scope ? { holder: t.holder, event: t.event ?? undefined, seat: `Ticket ${t.seq} of ${t.qty}` } : {};
  const r = gateCheck(g, scope);
  if (!r.ok) return { ...r, ...seen };
  const done = await db.update(S.tickets).set({ status: "used", usedAt: new Date(), usedBy: staffId })
    .where(and(eq(S.tickets.id, t!.id), eq(S.tickets.status, "valid"))).returning({ id: S.tickets.id });
  if (!done.length) { const [again] = await db.select({ usedAt: S.tickets.usedAt }).from(S.tickets).where(eq(S.tickets.id, t!.id)); return { ok: false, reason: "used", usedAt: again?.usedAt, ...seen }; }
  return { ok: true, ...seen };
}

export type GateScope = { scope: string; name: string };
/**
 * Every gate a user may work: their club (see gateClubFor) and each association where they may run competitions
 * (admin or competitions role, directly or through a parent body).
 */
export async function gateScopesFor(userId: string): Promise<GateScope[]> {
  const db = await getDb();
  const out: GateScope[] = [];
  const club = await gateClubFor(userId);
  if (club) out.push({ scope: club.id, name: club.name });
  const mine = await db.select({ orgId: S.organizationMembers.organizationId, role: S.organizationMembers.role }).from(S.organizationMembers).where(eq(S.organizationMembers.userId, userId));
  if (!mine.length) return out;
  const roles = new Map<string, OrgRole[]>();
  for (const m of mine) roles.set(m.orgId, [...(roles.get(m.orgId) ?? []), m.role as OrgRole]);
  const orgs = await db.select({ id: S.organizations.id, name: S.organizations.name, parentId: S.organizations.parentId }).from(S.organizations).where(eq(S.organizations.suspended, false));
  const parent = new Map(orgs.map((o) => [o.id, o.parentId]));
  for (const o of orgs) {
    const chain: string[] = [];
    for (let cur: string | null | undefined = o.id; cur && chain.length < 16; cur = parent.get(cur)) chain.push(cur);
    if (orgAllows(roles, chain, "manage_competitions")) out.push({ scope: `org:${o.id}`, name: o.name });
  }
  return out;
}

/* ------------------------------------------------------------------ association and tournament events */

/** Seats paid for, and seats held by orders whose payment is still open. */
export async function seatsTaken(q: Pick<Awaited<ReturnType<typeof getDb>>, "select">, eventId: string) {
  const [r] = await q.select({
    paid: sql<number>`coalesce(sum(${S.orgTicketOrders.quantity}) filter (where ${S.orgTicketOrders.status} = 'paid'),0)::int`,
    held: sql<number>`coalesce(sum(${S.orgTicketOrders.quantity}) filter (where ${S.orgTicketOrders.status} = 'pending' and ${S.orgTicketOrders.createdAt} > now() - make_interval(mins => ${HOLD_MINUTES}) and (${S.billingPayments.status} is null or ${S.billingPayments.status} = 'initiated')),0)::int`,
  }).from(S.orgTicketOrders).leftJoin(S.billingPayments, eq(S.billingPayments.id, S.orgTicketOrders.paymentId)).where(eq(S.orgTicketOrders.eventId, eventId));
  return r;
}

export async function orgEvents(orgId: string) {
  const db = await getDb();
  return db.select({ e: S.orgTicketEvents, edition: S.competitions.name,
    sold: sql<number>`(select coalesce(sum(o.quantity),0)::int from org_ticket_orders o where o.event_id = org_ticket_events.id and o.status = 'paid')`,
    admitted: sql<number>`(select count(*)::int from tickets t where t.org_event_id = org_ticket_events.id and t.status = 'used')` })
    .from(S.orgTicketEvents).leftJoin(S.competitionSeasons, eq(S.competitionSeasons.id, S.orgTicketEvents.competitionSeasonId))
    .leftJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
    .where(eq(S.orgTicketEvents.organizationId, orgId)).orderBy(desc(S.orgTicketEvents.startsAt));
}

/** A public event page: the event, its organiser and seats left. */
export async function publicOrgEvent(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const [r] = await db.select({ e: S.orgTicketEvents, org: S.organizations.name, orgSlug: S.organizations.slug, suspended: S.organizations.suspended }).from(S.orgTicketEvents)
    .innerJoin(S.organizations, eq(S.organizations.id, S.orgTicketEvents.organizationId)).where(eq(S.orgTicketEvents.id, id));
  if (!r || r.suspended) return null;
  const t = await seatsTaken(db, id);
  return { ...r, left: Math.max(0, r.e.capacity - t.paid - t.held) };
}

/** Events on sale for a league or cup edition, soonest first. */
export async function editionEvents(editionId: string) {
  const db = await getDb();
  return db.select().from(S.orgTicketEvents).where(and(eq(S.orgTicketEvents.competitionSeasonId, editionId), eq(S.orgTicketEvents.onSale, true), gt(S.orgTicketEvents.startsAt, sql`now() - interval '3 hours'`)))
    .orderBy(asc(S.orgTicketEvents.startsAt)).limit(6);
}

/** A fan's association event tickets, with QR codes for the paid ones. */
export async function myOrgTickets(userId: string) {
  const db = await getDb();
  const orders = await db.select({ o: S.orgTicketOrders, e: S.orgTicketEvents, org: S.organizations.name, pay: S.billingPayments.status }).from(S.orgTicketOrders)
    .innerJoin(S.orgTicketEvents, eq(S.orgTicketEvents.id, S.orgTicketOrders.eventId)).innerJoin(S.organizations, eq(S.organizations.id, S.orgTicketEvents.organizationId))
    .leftJoin(S.billingPayments, eq(S.billingPayments.id, S.orgTicketOrders.paymentId))
    .where(and(eq(S.orgTicketOrders.userId, userId), inArray(S.orgTicketOrders.status, ["paid", "refunded"]))).orderBy(desc(S.orgTicketEvents.startsAt));
  const ids = orders.map((o) => o.o.id);
  const tix = ids.length ? await db.select().from(S.tickets).where(inArray(S.tickets.orgOrderId, ids)).orderBy(asc(S.tickets.seq)) : [];
  const withQr = await Promise.all(tix.map(async (t) => ({ ...t, qr: t.status === "valid" ? await QRCode.toString(`TKT-${t.code}`, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) : null })));
  return orders.map((o) => ({ ...o, tickets: withQr.filter((t) => t.orgOrderId === o.o.id) }));
}

/** Today's and upcoming events with tickets issued and people let in, for the gate screen. */
export async function gateEvents(scope: string) {
  const db = await getDb();
  if (scope.startsWith("org:")) {
    return db.select({ id: S.orgTicketEvents.id, title: S.orgTicketEvents.title, startsAt: S.orgTicketEvents.startsAt,
      issued: sql<number>`count(${S.tickets.id}) filter (where ${S.tickets.status} <> 'void')::int`, admitted: sql<number>`count(${S.tickets.id}) filter (where ${S.tickets.status} = 'used')::int` })
      .from(S.orgTicketEvents).leftJoin(S.tickets, eq(S.tickets.orgEventId, S.orgTicketEvents.id))
      .where(and(eq(S.orgTicketEvents.organizationId, scope.slice(4)), gt(S.orgTicketEvents.startsAt, sql`now() - interval '1 day'`)))
      .groupBy(S.orgTicketEvents.id).orderBy(asc(S.orgTicketEvents.startsAt)).limit(6);
  }
  const clubId = scope;
  return db.select({ id: S.ticketEvents.id, title: S.ticketEvents.title, startsAt: S.ticketEvents.startsAt,
    issued: sql<number>`count(${S.tickets.id}) filter (where ${S.tickets.status} <> 'void')::int`, admitted: sql<number>`count(${S.tickets.id}) filter (where ${S.tickets.status} = 'used')::int` })
    .from(S.ticketEvents).leftJoin(S.tickets, eq(S.tickets.eventId, S.ticketEvents.id))
    .where(and(eq(S.ticketEvents.clubId, clubId), or(gt(S.ticketEvents.startsAt, sql`now() - interval '1 day'`))))
    .groupBy(S.ticketEvents.id).orderBy(asc(S.ticketEvents.startsAt)).limit(6);
}
