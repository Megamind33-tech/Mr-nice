import { connection } from "next/server";
import { notFound } from "next/navigation";
import { CheckoutForm } from "@/components/club-site/checkout";
import { D, Wrap } from "@/components/club-site/blocks";
import { PageHero } from "@/components/club-site/shell";
import { kickoff } from "@/components/club-site/types";
import { getTicketEvent, money } from "@/lib/site-data";
import { loadSiteClub } from "@/lib/site-club";
import { TicketArt } from "@/components/tickets/ticket-art";
import { designOr, fieldValues } from "@/lib/ticket-design";

export default async function Buy({ params }: PageProps<"/clubs/[slug]/tickets/[id]">) {
  await connection(); // per-request data
  const { slug, id } = await params;
  const club = await loadSiteClub(slug);
  if (!club) notFound();
  const ev = await getTicketEvent(club.id, id);
  if (!ev) notFound();
  return <><title>{`${ev.title} | ${club.name}`}</title><PageHero skin={club.skinId} title={ev.title} kicker="Match tickets" />
    <Wrap className="pt-14"><div className="mx-auto max-w-3xl p-3 sm:p-4" style={{ background: "var(--card)" }}>
      <TicketArt design={designOr(ev.design, club.accent)} values={fieldValues({ club: club.name, title: ev.title, opponent: ev.opponent, startsAt: ev.startsAt, venue: ev.venue, price: money(ev.priceCents, club.currency) })}
        crestKey={club.logoKey} crestText={club.name} uid={ev.id} title={`The ticket for ${ev.title}`} /></div>
      <p className="mt-2 text-center text-sm" style={{ color: "var(--muted)" }}>Your ticket looks like this, with its own QR code for the gate.</p></Wrap>
    <Wrap className="grid gap-10 py-14 lg:grid-cols-[1fr_1fr]">
      <div><p style={D(club.skinId)} className="text-4xl">{kickoff(ev.startsAt)}</p>{ev.venue && <p className="mt-2 text-lg" style={{ color: "var(--muted)" }}>{ev.venue}</p>}
        <p style={D(club.skinId)} className="mt-6 text-5xl" ><span style={{ color: "var(--hi)" }}>{money(ev.priceCents, club.currency)}</span> <span className="text-xl opacity-60">per ticket</span></p>
        {ev.capacity != null && <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>{Math.max(0, ev.capacity - ev.sold)} tickets left</p>}</div>
      <div>{ev.soldOut ? <p style={D(club.skinId)} className="text-3xl">Sold out</p> : <CheckoutForm clubId={club.id} slug={club.slug} kind="ticket" itemId={ev.id} quantity submit="Request tickets" />}</div>
    </Wrap></>;
}
