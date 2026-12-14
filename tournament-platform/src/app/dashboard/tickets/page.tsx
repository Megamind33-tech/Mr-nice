import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ScanLine } from "lucide-react";
import { createTicketEvent } from "@/app/actions/ticket-studio";
import { removeItem } from "@/app/actions/site";
import { WsField, WsForm } from "@/components/workspace/forms";
import { btnGhost, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { requireSeat } from "@/lib/guard";
import { money } from "@/lib/site-data";
import { clubDesigns, eventArtUrl, studioEvents, ticketArtUrl } from "@/lib/ticket-studio";
import { fieldValues } from "@/lib/ticket-studio-design";
import { DEFAULT_TEMPLATE_ID, TICKET_TEMPLATES } from "@/lib/ticket-studio-design/templates";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Tickets | ${BRAND.name}` };

/** The ticket studio: every ticketed event with its ticket, drafts and published, and a new event from a template. */
export default async function TicketStudio() {
  await connection();
  const { club } = await requireSeat("tickets");
  const [events, mine] = await Promise.all([studioEvents(club.id), clubDesigns(club.id)]);
  const now = new Date().getTime();
  const upcoming = events.filter(({ e }) => +e.startsAt > now - 864e5), past = events.filter(({ e }) => +e.startsAt <= now - 864e5);
  const tpl = (id: string) => `/ticket-art/template/${id}?w=480&accent=${encodeURIComponent(club.accent)}&club=${encodeURIComponent(club.name)}`;
  const card = ({ e, sold }: (typeof events)[number]) => {
    const values = fieldValues({ club: club.name, title: e.title, opponent: e.opponent, startsAt: e.startsAt, venue: e.venue, price: money(e.priceCents, club.currency) });
    return (
      <li key={e.id} className="grid gap-3 rounded-lg border border-black/10 bg-white p-3 sm:grid-cols-[minmax(0,15rem)_1fr]">
        <Link href={`/dashboard/tickets/${e.id}`} className="block self-start overflow-hidden rounded-md ring-1 ring-black/10 transition hover:ring-black/40" aria-label={`Open the ticket for ${e.title}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- server-rendered ticket artwork */}
          <img src={eventArtUrl(e, club, 640)} alt={`Ticket for ${e.title}`} loading="lazy" className="block h-auto w-full bg-black/5" />
        </Link>
        <div className="flex min-w-0 flex-col gap-1 text-sm">
          <div className="flex flex-wrap items-center gap-2"><Link href={`/dashboard/tickets/${e.id}`} className="truncate font-semibold hover:underline">{e.title}</Link>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${e.status === "published" ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>{e.status === "published" ? "Published" : "Draft"}</span></div>
          <p className="text-black/60">{values.date} · {values.time}{e.venue ? ` · ${e.venue}` : ""}</p>
          <p className="text-black/60">{money(e.priceCents, club.currency)} · {sold}{e.capacity ? ` of ${e.capacity}` : ""} requested</p>
          <div className="mt-auto flex flex-wrap gap-2 pt-1">
            <Link href={`/dashboard/tickets/${e.id}/design`} className={btnGhost}>{e.status === "published" ? "Edit design" : "Design and publish"}</Link>
            {e.status === "published" && <Link href={`/clubs/${club.slug}/tickets/${e.id}`} target="_blank" className={btnGhost}>On your website</Link>}
            {!sold && <form action={removeItem.bind(null, "events", e.id)}><button className="h-9 px-2 text-xs text-black/50 underline hover:text-red-700">Delete</button></form>}
          </div>
        </div>
      </li>);
  };
  return (
    <>
      <PageHead title="Tickets" sub="Design a ticket for each match or event, then publish it. Published tickets go on sale on your website and on the GSN ticket marketplace. Each buyer gets their own QR code on your design."
        actions={<><Link href="/tickets" target="_blank" className={btnGhost}>Ticket marketplace</Link><Link href="/gate" className={btnGhost}><ScanLine className="size-4" />Check tickets</Link></>} />
      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_28rem]">
        <div className="grid min-w-0 content-start gap-6">
          <Panel title={`Coming up (${upcoming.length})`}>
            {!upcoming.length ? <Empty title="No ticketed events yet" body="Create one with the form. You start from a professional template in your colours, then change anything in the ticket studio." />
              : <ul className="grid gap-3">{upcoming.map(card)}</ul>}
          </Panel>
          {!!past.length && <Panel title={`Past (${past.length})`}><ul className="grid gap-3">{past.slice(0, 12).map(card)}</ul></Panel>}
        </div>
        <Panel title="New ticketed event" className="self-start">
          <WsForm action={createTicketEvent} submit="Create and design the ticket" pendingText="Creating...">
            <WsField label="Match or event" name="title" required placeholder="League match day 6" />
            <WsField label="Opponent" name="opponent" placeholder="Leave empty for an event" />
            <div className="grid gap-4 sm:grid-cols-2">
              <WsField label="Date and kick-off" name="startsAt" type="datetime-local" required />
              <WsField label="Venue" name="venue" placeholder={club.address ?? "Home ground"} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <WsField label={`Price (${club.currency})`} name="price" required inputMode="decimal" placeholder="50" />
              <WsField label="Capacity" name="capacity" inputMode="numeric" placeholder="Leave empty for no limit" hint="Sales stop when it is reached." />
            </div>
            <fieldset className="grid gap-2"><legend className="mb-1 text-[13px] font-medium text-black/75">Start from</legend>
              <div className="grid max-h-[34rem] grid-cols-2 gap-2 overflow-y-auto pr-1">
                {mine.map((t) => (
                  <label key={t.id} className="grid cursor-pointer content-start gap-1 rounded-md border border-black/10 p-1.5 text-xs has-[:checked]:border-black has-[:checked]:ring-1 has-[:checked]:ring-black">
                    <input type="radio" name="template" value={t.id} className="sr-only" />
                    {/* eslint-disable-next-line @next/next/no-img-element -- server-rendered ticket artwork */}
                    <img src={ticketArtUrl("design", t.id, 480, t.design)} alt="" loading="lazy" className="w-full rounded-sm bg-black/5" />
                    <span className="font-medium">{t.name}</span><span className="text-black/50">Your template</span></label>))}
                {TICKET_TEMPLATES.map((t) => (
                  <label key={t.id} className="grid cursor-pointer content-start gap-1 rounded-md border border-black/10 p-1.5 text-xs has-[:checked]:border-black has-[:checked]:ring-1 has-[:checked]:ring-black">
                    <input type="radio" name="template" value={t.id} defaultChecked={t.id === DEFAULT_TEMPLATE_ID} className="sr-only" />
                    {/* eslint-disable-next-line @next/next/no-img-element -- server-rendered ticket artwork */}
                    <img src={tpl(t.id)} alt="" loading="lazy" style={{ aspectRatio: `${t.width} / ${t.height}` }} className="w-full rounded-sm bg-black/5 object-cover" />
                    <span className="font-medium">{t.name}</span><span className="text-black/50">{t.category}</span></label>))}
              </div>
            </fieldset>
            <p className="text-xs text-black/55">It starts as a draft. Nothing is on sale until you publish it.</p>
          </WsForm>
        </Panel>
      </div>
    </>
  );
}
