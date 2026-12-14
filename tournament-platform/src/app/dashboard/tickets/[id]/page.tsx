import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { updateTicketEvent } from "@/app/actions/ticket-studio";
import { PublishControls } from "@/components/ticket-studio/publish-controls";
import { WsField, WsForm } from "@/components/workspace/forms";
import { PageHead, Panel } from "@/components/workspace/ui";
import { requireSeat } from "@/lib/guard";
import { money } from "@/lib/site-data";
import { eventArtUrl, studioEvent } from "@/lib/ticket-studio";
import { fieldValues } from "@/lib/ticket-studio-design";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Ticket | ${BRAND.name}` };

export default async function TicketDesigner({ params }: PageProps<"/dashboard/tickets/[id]">) {
  await connection();
  const { club } = await requireSeat("tickets");
  const { id } = await params;
  const row = await studioEvent(club.id, id);
  if (!row) notFound();
  const { e, sold } = row;
  const values = fieldValues({ club: club.name, title: e.title, opponent: e.opponent, startsAt: e.startsAt, venue: e.venue, price: money(e.priceCents, club.currency), holder: "Ticket holder", seat: "Ticket 1 of 2" });
  return (
    <>
      <PageHead crumbs={[["Tickets", "/dashboard/tickets"], [e.title]]} title={e.title}
        sub={`${values.date} · ${values.time} · ${money(e.priceCents, club.currency)} · ${sold}${e.capacity ? ` of ${e.capacity}` : ""} requested`} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="overflow-hidden rounded-md ring-1 ring-black/10">
          {/* eslint-disable-next-line @next/next/no-img-element -- server-rendered ticket artwork */}
          <img src={eventArtUrl(e, club, 1400)} alt={`The ticket for ${e.title}`} className="block h-auto w-full bg-black/5" />
        </div>
        <div className="grid content-start gap-3">
          <p className="text-sm"><span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${e.status === "published" ? "bg-emerald-100 text-emerald-900" : "bg-black/5 text-black/70"}`}>{e.status === "published" ? "On sale" : "Draft"}</span></p>
          <Link href={`/dashboard/tickets/${e.id}/design`} className="inline-flex h-10 items-center justify-center rounded-md bg-black px-4 text-sm font-semibold text-white hover:bg-black/85">Open ticket studio</Link>
          <PublishControls id={e.id} published={e.status === "published"} />
          {e.status === "published" && <Link href={`/clubs/${club.slug}/tickets/${e.id}`} className="text-sm font-semibold underline">See it on your website</Link>}
        </div>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel title="Event details">
          <WsForm action={updateTicketEvent.bind(null, e.id)} submit="Save details" saved="Saved. The ticket shows the new details.">
            <WsField label="Match or event" name="title" required defaultValue={e.title} />
            <WsField label="Opponent" name="opponent" defaultValue={e.opponent ?? ""} />
            <div className="grid gap-4 sm:grid-cols-2">
              <WsField label="Date and kick-off" name="startsAt" type="datetime-local" required defaultValue={e.startsAt.toISOString().slice(0, 16)} />
              <WsField label="Venue" name="venue" defaultValue={e.venue ?? ""} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <WsField label={`Price (${club.currency})`} name="price" required inputMode="decimal" defaultValue={(e.priceCents / 100).toFixed(e.priceCents % 100 ? 2 : 0)} hint="New orders only." />
              <WsField label="Capacity" name="capacity" inputMode="numeric" defaultValue={e.capacity ?? ""} hint="Empty: no limit." />
            </div>
          </WsForm>
        </Panel>
        <Panel title="How fans get this ticket">
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-black/70">
            <li>Publish: the ticket shows on your website&apos;s Tickets page and on the GSN ticket marketplace.</li>
            <li>A fan requests or buys seats. Each seat becomes one ticket on this design with its own QR code and number.</li>
            <li>At the entrance, stewards scan it on the <Link href="/gate" className="font-semibold text-black underline">gate screen</Link>. Each code gets in once.</li>
          </ol>
          <p className="mt-3 text-xs text-black/55">Changing the design after tickets are sold changes how every ticket looks, including ones already issued. Their codes stay the same.</p>
        </Panel>
      </div>
    </>
  );
}
