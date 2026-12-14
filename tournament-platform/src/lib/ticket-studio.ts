import "server-only";
import { and, asc, desc, eq, gt, ilike, or, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { createHash } from "node:crypto";
import { fieldValues } from "@/lib/ticket-studio-design";
import { money } from "@/lib/site-data";
import { formatMoney } from "@/lib/billing/rules";

const sold = sql<number>`(select coalesce(sum(o.quantity),0)::int from orders o where o.item_id = ticket_events.id and o.kind = 'ticket' and o.status <> 'cancelled')`;
const UUID = /^[0-9a-f-]{36}$/i;

/**
 * Where a ticket's artwork is drawn (see /ticket-art). The version changes whenever the design does, so browsers and
 * caches fetch the new artwork straight after an edit.
 */
export function ticketArtUrl(kind: "event" | "org" | "design", id: string, width: number, design?: unknown, extra = "") {
  const v = createHash("sha1").update(JSON.stringify(design ?? null) + extra).digest("hex").slice(0, 10);
  return `/ticket-art/${kind}/${id}?w=${width}&v=${v}`;
}

type ArtEvent = { id: string; design: unknown; title: string; opponent: string | null; startsAt: Date; venue: string | null; priceCents: number };

/** A club event's ticket artwork, versioned by everything that is drawn on it. */
export function eventArtUrl(e: ArtEvent, club: { name: string; logoKey: string | null; currency: string }, width: number) {
  return ticketArtUrl("event", e.id, width, e.design, [club.name, club.logoKey, club.currency, e.title, e.opponent, +e.startsAt, e.venue, e.priceCents].join("|"));
}

/** Every ticketed event of a club for the ticket studio, drafts included, newest first, with seats sold. */
export async function studioEvents(clubId: string) {
  return (await getDb()).select({ e: S.ticketEvents, sold }).from(S.ticketEvents).where(eq(S.ticketEvents.clubId, clubId)).orderBy(desc(S.ticketEvents.startsAt));
}

/** One of the club's events, for the designer. */
export async function studioEvent(clubId: string, id: string) {
  if (!UUID.test(id)) return null;
  const [r] = await (await getDb()).select({ e: S.ticketEvents, sold }).from(S.ticketEvents).where(and(eq(S.ticketEvents.id, id), eq(S.ticketEvents.clubId, clubId)));
  return r ?? null;
}

/** The club's saved designs (club templates), newest first. */
export async function clubDesigns(clubId: string) {
  return (await getDb()).select({ id: S.ticketDesigns.id, name: S.ticketDesigns.name, design: S.ticketDesigns.design }).from(S.ticketDesigns)
    .where(eq(S.ticketDesigns.clubId, clubId)).orderBy(desc(S.ticketDesigns.createdAt)).limit(40);
}

export type MarketTicket = {
  key: string; kind: "club" | "association"; title: string; opponent: string | null; startsAt: Date; venue: string | null;
  price: string; seller: string; sellerHref: string; href: string; place: string; left: number | null;
  /** The ticket artwork (server-rendered image). */
  art: string; values: ReturnType<typeof fieldValues>;
};

/**
 * The public ticket marketplace: published club events and association events on sale, from clubs and bodies that
 * are not suspended, soonest first. Example clubs are left out: nothing can be bought from them.
 */
export async function marketTickets(f: { q?: string; country?: string; limit?: number } = {}): Promise<MarketTicket[]> {
  const db = await getDb();
  const limit = Math.min(f.limit ?? 60, 120);
  const q = f.q?.replace(/[%_]/g, "").trim();
  const country = f.country?.replace(/[%_]/g, "").trim();
  const since = sql`now() - interval '3 hours'`;
  const clubWhere = [eq(S.ticketEvents.status, "published"), eq(S.ticketEvents.active, true), gt(S.ticketEvents.startsAt, since), eq(S.clubs.suspended, false), eq(S.clubs.isExample, false)];
  if (q) clubWhere.push(or(ilike(S.ticketEvents.title, `%${q}%`), ilike(S.ticketEvents.opponent, `%${q}%`), ilike(S.ticketEvents.venue, `%${q}%`), ilike(S.clubs.name, `%${q}%`), ilike(S.clubs.city, `%${q}%`))!);
  if (country) clubWhere.push(ilike(S.clubs.country, country));
  const orgWhere = [eq(S.orgTicketEvents.onSale, true), gt(S.orgTicketEvents.startsAt, since), eq(S.organizations.suspended, false)];
  if (q) orgWhere.push(or(ilike(S.orgTicketEvents.title, `%${q}%`), ilike(S.orgTicketEvents.venue, `%${q}%`), ilike(S.organizations.name, `%${q}%`))!);
  if (country) orgWhere.push(ilike(S.organizations.country, country));
  const [clubRows, orgRows] = await Promise.all([
    db.select({ e: S.ticketEvents, sold, club: { name: S.clubs.name, slug: S.clubs.slug, logoKey: S.clubs.logoKey, currency: S.clubs.currency, city: S.clubs.city, country: S.clubs.country } })
      .from(S.ticketEvents).innerJoin(S.clubs, eq(S.clubs.id, S.ticketEvents.clubId)).where(and(...clubWhere)).orderBy(asc(S.ticketEvents.startsAt)).limit(limit),
    db.select({ e: S.orgTicketEvents, org: { name: S.organizations.name, slug: S.organizations.slug, logoKey: S.organizations.logoKey, country: S.organizations.country },
      paid: sql<number>`(select coalesce(sum(o.quantity),0)::int from org_ticket_orders o where o.event_id = org_ticket_events.id and o.status = 'paid')` })
      .from(S.orgTicketEvents).innerJoin(S.organizations, eq(S.organizations.id, S.orgTicketEvents.organizationId)).where(and(...orgWhere)).orderBy(asc(S.orgTicketEvents.startsAt)).limit(limit),
  ]);
  const clubs: MarketTicket[] = clubRows.map(({ e, sold: n, club }) => {
    const price = money(e.priceCents, club.currency);
    return { key: `c-${e.id}`, kind: "club", title: e.title, opponent: e.opponent, startsAt: e.startsAt, venue: e.venue, price, seller: club.name, sellerHref: `/clubs/${club.slug}`,
      href: `/clubs/${club.slug}/tickets/${e.id}`, place: [club.city, club.country].filter(Boolean).join(", "), left: e.capacity == null ? null : Math.max(0, e.capacity - n),
      art: eventArtUrl(e, club, 900),
      values: fieldValues({ club: club.name, title: e.title, opponent: e.opponent, startsAt: e.startsAt, venue: e.venue, price }) };
  });
  const orgs: MarketTicket[] = orgRows.map(({ e, org, paid }) => {
    const price = formatMoney(e.priceMinor, e.currency);
    return { key: `o-${e.id}`, kind: "association", title: e.title, opponent: null, startsAt: e.startsAt, venue: e.venue, price, seller: org.name, sellerHref: `/associations/${org.slug}`,
      href: `/tickets/${e.id}`, place: org.country ?? "", left: Math.max(0, e.capacity - paid),
      art: ticketArtUrl("org", e.id, 900, null, `${e.title}|${+e.startsAt}|${e.venue}|${price}|${org.logoKey}`),
      values: fieldValues({ club: org.name, title: e.title, startsAt: e.startsAt, venue: e.venue, price }) };
  });
  return [...clubs, ...orgs].sort((a, b) => +a.startsAt - +b.startsAt).slice(0, limit);
}
