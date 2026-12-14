import { and, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { formatMoney } from "@/lib/billing/rules";
import { clubForArea } from "@/lib/club-studio";
import { money } from "@/lib/site-data";
import { renderTicketPng, type RenderInput } from "@/lib/ticket-render";
import { fieldValues, parseStudioDesign } from "@/lib/ticket-studio-design";
import { DEFAULT_TEMPLATE_ID, templateById, templateDoc } from "@/lib/ticket-studio-design/templates";

/**
 * Ticket artwork as an image, rendered from the studio design on the server.
 *
 *   /ticket-art/event/<id>     a club's ticketed event: public once published; drafts only for the club's ticket staff
 *   /ticket-art/org/<id>       an association's event on sale (shown on the ticket marketplace)
 *   /ticket-art/template/<id>  a built-in template with sample data, in ?accent= colours (template gallery)
 *   /ticket-art/design/<id>    one of a club's saved templates (club ticket staff only)
 *
 * ?w= sets the width in pixels (200 to 2400). Holder, seat and code are left out and the QR is a sample: an issued ticket,
 * with its own code, is only ever drawn on its buyer's order page.
 */

const UUID = /^[0-9a-f-]{36}$/i;
/** Public artwork leaves out what belongs to one buyer: those lines are hidden. */
const SAMPLE = { holder: "", seat: "", code: "" };

function png(body: Buffer, cache: "public" | "private") {
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": cache === "public" ? "public, max-age=300, stale-while-revalidate=3600" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

const notFound = () => new Response("Not found", { status: 404 });

async function staffClubId() {
  const user = await getUser();
  const club = user ? await clubForArea(user.id, "tickets") : null;
  return club?.id ?? null;
}

export async function GET(req: Request, { params }: RouteContext<"/ticket-art/[kind]/[id]">) {
  const { kind, id } = await params;
  const url = new URL(req.url);
  const width = Math.min(2400, Math.max(200, Number(url.searchParams.get("w")) || 1200));
  const db = await getDb();
  let input: RenderInput;
  let cache: "public" | "private" = "public";

  if (kind === "event") {
    if (!UUID.test(id)) return notFound();
    const [row] = await db.select({ e: S.ticketEvents, club: S.clubs }).from(S.ticketEvents).innerJoin(S.clubs, eq(S.clubs.id, S.ticketEvents.clubId)).where(eq(S.ticketEvents.id, id));
    if (!row) return notFound();
    const { e, club } = row;
    const visible = e.status === "published" && !club.suspended;
    if (!visible) {
      if ((await staffClubId()) !== club.id) return notFound();
      cache = "private";
    }
    const design = parseStudioDesign(e.design);
    input = {
      doc: design?.doc ?? templateDoc(DEFAULT_TEMPLATE_ID, { accent: club.accent, club: club.name }),
      values: fieldValues({ club: club.name, title: e.title, opponent: e.opponent, startsAt: e.startsAt, venue: e.venue, price: money(e.priceCents, club.currency), ...SAMPLE }),
      logoKey: club.logoKey, width,
    };
  } else if (kind === "org") {
    if (!UUID.test(id)) return notFound();
    const [row] = await db.select({ e: S.orgTicketEvents, org: S.organizations }).from(S.orgTicketEvents).innerJoin(S.organizations, eq(S.organizations.id, S.orgTicketEvents.organizationId)).where(eq(S.orgTicketEvents.id, id));
    if (!row || !row.e.onSale || row.org.suspended) return notFound();
    const { e, org } = row;
    input = {
      doc: templateDoc("tournament-wide", { accent: "#c9f53b", club: org.name }),
      values: fieldValues({ club: org.name, title: e.title, startsAt: e.startsAt, venue: e.venue, price: formatMoney(e.priceMinor, e.currency), ...SAMPLE }),
      logoKey: org.logoKey, width,
    };
  } else if (kind === "template") {
    if (!templateById(id)) return notFound();
    const accent = /^#[0-9a-f]{6}$/i.test(url.searchParams.get("accent") ?? "") ? url.searchParams.get("accent")! : "#c9f53b";
    const club = (url.searchParams.get("club") ?? "").trim().slice(0, 60) || "Your Club FC";
    input = {
      doc: templateDoc(id, { accent, club }),
      values: fieldValues({ club, title: "Super League · Round 12", opponent: "City Rovers", startsAt: "2027-03-14T15:00:00Z", venue: "Heroes Stadium", price: "K 150", ...SAMPLE }),
      width,
    };
  } else if (kind === "design") {
    if (!UUID.test(id)) return notFound();
    const clubId = await staffClubId();
    if (!clubId) return notFound();
    const [row] = await db.select({ d: S.ticketDesigns, club: S.clubs }).from(S.ticketDesigns).innerJoin(S.clubs, eq(S.clubs.id, S.ticketDesigns.clubId)).where(and(eq(S.ticketDesigns.id, id), eq(S.ticketDesigns.clubId, clubId)));
    const design = row && parseStudioDesign(row.d.design);
    if (!design) return notFound();
    cache = "private";
    input = {
      doc: design.doc,
      values: fieldValues({ club: row.club.name, title: "Your next event", opponent: "Opponent", startsAt: "2027-03-14T15:00:00Z", venue: "Your ground", price: money(5000, row.club.currency), ...SAMPLE }),
      logoKey: row.club.logoKey, width,
    };
  } else {
    return notFound();
  }

  try {
    return png(await renderTicketPng(input), cache);
  } catch (err) {
    console.error("ticket art failed", kind, id, err);
    return new Response("The ticket could not be drawn.", { status: 500 });
  }
}
