import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { TicketStudio } from "@/components/ticket-studio";
import { requireSeat } from "@/lib/guard";
import { money } from "@/lib/site-data";
import { clubDesigns, studioEvent } from "@/lib/ticket-studio";
import { parseStudioDesign } from "@/lib/ticket-studio-design";
import { DEFAULT_TEMPLATE_ID, templateDoc } from "@/lib/ticket-studio-design/templates";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Ticket studio | ${BRAND.name}` };

export default async function TicketStudioPage({ params }: PageProps<"/dashboard/tickets/[id]/design">) {
  await connection();
  const { club } = await requireSeat("tickets");
  const { id } = await params;
  const [row, mine] = await Promise.all([studioEvent(club.id, id), clubDesigns(club.id)]);
  if (!row) notFound();
  const { e, sold } = row;
  const doc = parseStudioDesign(e.design)?.doc ?? templateDoc(DEFAULT_TEMPLATE_ID, { accent: club.accent, club: club.name });
  return (
    <TicketStudio
      doc={doc}
      clubDesigns={mine.map((d) => ({ id: d.id, name: d.name }))}
      club={{ name: club.name, slug: club.slug, accent: club.accent, logoUrl: club.logoKey ? `/media/${club.logoKey}` : null }}
      event={{
        id: e.id, title: e.title, opponent: e.opponent ?? "", startsAt: e.startsAt.toISOString().slice(0, 16), venue: e.venue ?? "",
        price: (e.priceCents / 100).toFixed(e.priceCents % 100 ? 2 : 0), capacity: e.capacity == null ? "" : String(e.capacity),
        status: e.status === "published" ? "published" : "draft", sold, priceLabel: money(e.priceCents, club.currency), currency: club.currency,
      }}
    />
  );
}
