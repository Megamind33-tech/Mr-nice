import { asc, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { getClubEvents } from "@/lib/site/data";
import { requireClub } from "@/lib/guard";

/** The guest list as a spreadsheet file. Cells that start with = + - @ are neutralised so a hostile name cannot run a formula. */
const cell = (v: string | number | null) => { const s = String(v ?? ""); return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };

export async function GET(_req: Request, ctx: RouteContext<"/dashboard/site/events/[id]/export">) {
  const club = await requireClub("media");
  const { id } = await ctx.params;
  const ev = /^[0-9a-f-]{36}$/i.test(id) ? (await getClubEvents(club.id, { includePast: true })).find((e) => e.id === id) : null;
  if (!ev) return new Response("Not found", { status: 404 });
  const rows = await (await getDb()).select().from(S.clubEventRsvps).where(eq(S.clubEventRsvps.eventId, id)).orderBy(asc(S.clubEventRsvps.createdAt));
  const csv = ["Name,Email,Phone,People,Code,Checked in,RSVP at", ...rows.map((r) => [r.name, r.email, r.phone, r.guests, r.code, r.checkedInAt?.toISOString() ?? "", r.createdAt.toISOString()].map(cell).join(","))].join("\r\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${ev.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "event"}-guests.csv"`, "Cache-Control": "private, no-store" } });
}
