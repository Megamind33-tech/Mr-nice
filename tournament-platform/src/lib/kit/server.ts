import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { notifyUser } from "@/lib/notify";
import { appUrl, emailConfigured, sendEmail } from "@/lib/email";
import type { JerseyDoc } from "./jersey";
import { canMove, STATUS, type Actor, type Design, type Status } from "./rules";

export const toDesign = (r: typeof S.kitDesigns.$inferSelect): Design => ({
  pattern: r.pattern as Design["pattern"], primary: r.primary, secondary: r.secondary, trim: r.trim, textColor: r.textColor,
  collar: r.collar as Design["collar"], sponsorText: r.sponsorText, showCrest: r.showCrest,
});
export type StudioSnap = { engine: "studio"; studio: { sheet: object; garment: string; neck: string; trim: string }; previewKey: string | null };
/** A Jersey Studio design: the cleaned design document plus a small JPEG preview (data URL). */
export type JerseySnap = { engine: "jersey"; doc: JerseyDoc; preview: string | null };
export const jerseyOf = (r: typeof S.kitDesigns.$inferSelect): JerseySnap | null => {
  const s = r.studio as { doc?: JerseyDoc; preview?: string | null } | null;
  return r.engine === "jersey" && s?.doc ? { engine: "jersey", doc: s.doc, preview: s.preview ?? null } : null;
};
/** What an order freezes when it is sent: a classic design's fields, a studio design's sheet, or a Jersey Studio design. */
export const snapshotOf = (r: typeof S.kitDesigns.$inferSelect): Design | StudioSnap | JerseySnap =>
  jerseyOf(r) ?? (r.engine === "studio" && r.studio ? { engine: "studio", studio: r.studio as StudioSnap["studio"], previewKey: r.previewKey } : toDesign(r));
const isJersey = (x: unknown): x is JerseySnap => Boolean(x && typeof x === "object" && (x as JerseySnap).engine === "jersey");
const isStudio = (x: unknown): x is StudioSnap => Boolean(x && typeof x === "object" && (x as StudioSnap).engine === "studio");

/** The club's crest as a full URL, so print files open anywhere. */
export const crestUrl = (logoKey: string | null) => (logoKey ? `${appUrl()}/media/${logoKey}` : null);

export async function clubDesigns(clubId: string) {
  return (await getDb()).select().from(S.kitDesigns).where(eq(S.kitDesigns.clubId, clubId)).orderBy(desc(S.kitDesigns.updatedAt));
}
export async function clubDesign(clubId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [d] = await (await getDb()).select().from(S.kitDesigns).where(and(eq(S.kitDesigns.id, id), eq(S.kitDesigns.clubId, clubId)));
  return d ?? null;
}
export async function activePrinters() {
  return (await getDb()).select({ id: S.kitPrinters.id, name: S.kitPrinters.name, city: S.kitPrinters.city }).from(S.kitPrinters).where(eq(S.kitPrinters.active, true)).orderBy(asc(S.kitPrinters.name));
}
const shirts = sql<number>`(select coalesce(sum(quantity),0)::int from kit_order_lines l where l.order_id = ${S.kitOrders.id})`;
export async function clubOrders(clubId: string) {
  return (await getDb()).select({ o: S.kitOrders, printer: S.kitPrinters.name, design: S.kitDesigns.name, shirts })
    .from(S.kitOrders).innerJoin(S.kitPrinters, eq(S.kitPrinters.id, S.kitOrders.printerId)).leftJoin(S.kitDesigns, eq(S.kitDesigns.id, S.kitOrders.designId))
    .where(eq(S.kitOrders.clubId, clubId)).orderBy(desc(S.kitOrders.updatedAt));
}
export async function printerByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(token)) return null;
  const [p] = await (await getDb()).select().from(S.kitPrinters).where(and(eq(S.kitPrinters.token, token), eq(S.kitPrinters.active, true)));
  return p ?? null;
}
export async function printerOrders(printerId: string) {
  return (await getDb()).select({ o: S.kitOrders, club: S.clubs.name, shirts }).from(S.kitOrders).innerJoin(S.clubs, eq(S.clubs.id, S.kitOrders.clubId))
    .where(and(eq(S.kitOrders.printerId, printerId), sql`${S.kitOrders.status} <> 'draft'`)).orderBy(desc(S.kitOrders.updatedAt));
}

/** Everything about one order. Who may see it is checked by the caller (club membership or the printer's link). */
export async function orderFull(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const [row] = await db.select({ o: S.kitOrders, club: S.clubs, printer: S.kitPrinters, design: S.kitDesigns }).from(S.kitOrders)
    .innerJoin(S.clubs, eq(S.clubs.id, S.kitOrders.clubId)).innerJoin(S.kitPrinters, eq(S.kitPrinters.id, S.kitOrders.printerId))
    .leftJoin(S.kitDesigns, eq(S.kitDesigns.id, S.kitOrders.designId)).where(eq(S.kitOrders.id, id));
  if (!row) return null;
  const [lines, events] = await Promise.all([
    db.select().from(S.kitOrderLines).where(eq(S.kitOrderLines.orderId, id)).orderBy(asc(S.kitOrderLines.number), asc(S.kitOrderLines.createdAt)),
    db.select().from(S.kitOrderEvents).where(eq(S.kitOrderEvents.orderId, id)).orderBy(desc(S.kitOrderEvents.createdAt)),
  ]);
  // A sent order prints from its frozen snapshot; a draft follows the live design.
  const snap = (row.o.designSnapshot as Design | StudioSnap | JerseySnap | null) ?? (row.design ? snapshotOf(row.design) : null);
  const jersey = isJersey(snap) ? snap : null, studio = isStudio(snap) ? snap : null, design = studio || jersey ? null : (snap as Design | null);
  return { ...row, design, studio, jersey, designName: row.design?.name ?? "Deleted design", lines, events };
}

/**
 * Move an order to a new status, if this side is allowed to. The update is conditional on the old status,
 * so two clicks at once cannot both succeed. Returns an error message or null.
 */
export async function moveOrder(orderId: string, actor: Actor, to: Status, extra: { note?: string | null; quoteMinor?: number } = {}) {
  const db = await getDb();
  const [cur] = await db.select().from(S.kitOrders).where(eq(S.kitOrders.id, orderId));
  if (!cur) return "Order not found.";
  if (!canMove(actor, cur.status, to)) return `This order is ${STATUS[cur.status as Status]?.toLowerCase() ?? cur.status}, so that cannot be done now.`;
  const patch: Partial<typeof S.kitOrders.$inferInsert> = { status: to, updatedAt: new Date() };
  if (to === "submitted") {
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(S.kitOrderLines).where(eq(S.kitOrderLines.orderId, orderId));
    if (!n) return "Add at least one shirt first.";
    const [d] = cur.designId ? await db.select().from(S.kitDesigns).where(eq(S.kitDesigns.id, cur.designId)) : [];
    if (!d) return "This order's design was deleted. Start a new order.";
    patch.designSnapshot = snapshotOf(d); patch.submittedAt = new Date();
  }
  if (to === "quoted") { if (!extra.quoteMinor || extra.quoteMinor <= 0) return "Enter the total price."; patch.quoteMinor = extra.quoteMinor; }
  if (actor === "printer" && extra.note !== undefined) patch.printerNote = extra.note;
  const done = await db.update(S.kitOrders).set(patch).where(and(eq(S.kitOrders.id, orderId), eq(S.kitOrders.status, cur.status))).returning({ id: S.kitOrders.id });
  if (!done.length) return "Someone else just changed this order. Reload and try again.";
  await db.insert(S.kitOrderEvents).values({ orderId, status: to, by: actor, note: extra.note ?? null });
  await tell(orderId, actor, to);
  return null;
}

async function tell(orderId: string, actor: Actor, to: Status) {
  const db = await getDb();
  const [r] = await db.select({ owner: S.clubs.ownerId, club: S.clubs.name, pEmail: S.kitPrinters.email, token: S.kitPrinters.token }).from(S.kitOrders)
    .innerJoin(S.clubs, eq(S.clubs.id, S.kitOrders.clubId)).innerJoin(S.kitPrinters, eq(S.kitPrinters.id, S.kitOrders.printerId)).where(eq(S.kitOrders.id, orderId));
  if (!r) return;
  if (actor === "printer") await notifyUser(r.owner, { kind: "kit", title: `Jersey order: ${STATUS[to]}`, href: `/dashboard/kit/orders/${orderId}` });
  else if (r.pEmail && emailConfigured() && ["submitted", "accepted", "cancelled"].includes(to)) {
    await sendEmail(r.pEmail, `${r.club}: jersey order ${STATUS[to].toLowerCase()}`, `Open the order: ${appUrl()}/printer/${r.token}/orders/${orderId}`).catch(() => null);
  }
}
