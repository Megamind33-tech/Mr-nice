import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { D, href, Wrap } from "@/components/club-site/blocks";
import { PageHero } from "@/components/club-site/shell";
import { getTicketEvents, money } from "@/lib/site-data";
import { loadSiteClub } from "@/lib/site-club";
import { fieldValues } from "@/lib/ticket-studio-design";
import { eventArtUrl } from "@/lib/ticket-studio";

/** The club's published tickets, each shown on the ticket the club designed. */
export default async function Tickets({ params }: PageProps<"/clubs/[slug]/tickets">) {
  await connection(); // per-request data
  const club = await loadSiteClub((await params).slug);
  if (!club) notFound();
  const events = await getTicketEvents(club.id);
  return <><title>{`Tickets | ${club.name}`}</title><PageHero skin={club.skinId} title="Tickets" kicker={club.name} />
    <Wrap className="py-14">{!events.length ? <p style={{ color: "var(--muted)" }}>No matches are on sale right now. Check back soon.</p> : (
      <ul className="grid gap-8 lg:grid-cols-2">{events.map((e) => {
        const price = money(e.priceCents, club.currency);
        const values = fieldValues({ club: club.name, title: e.title, opponent: e.opponent, startsAt: e.startsAt, venue: e.venue, price });
        const left = e.capacity == null ? null : Math.max(0, e.capacity - e.sold);
        return (
          <li key={e.id} className="flex flex-col" style={{ background: "var(--card)", color: "var(--card-ink)" }}>
            <Link href={href(club, `/tickets/${e.id}`)} className="block p-4 transition hover:opacity-90" aria-label={`${e.title}: buy tickets`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- server-rendered ticket artwork */}
              <img src={eventArtUrl(e, club, 1000)} alt={`${e.title}, ${values.date} ${values.time}`} loading="lazy" className="block h-auto w-full" />
            </Link>
            <div className="mt-auto flex items-stretch">
              <div className="flex-1 px-5 py-4"><div style={D(club.skinId)} className="text-xl">{values.date} · {values.time}</div>
                <div className="text-sm opacity-70">{e.venue ?? e.title}{left !== null && !e.soldOut ? ` · ${left} left` : ""}</div></div>
              {e.soldOut ? <span style={{ ...D(club.skinId), background: "#7a7a7a", color: "#fff" }} className="flex items-center px-6 text-lg">Sold out</span>
                : <Link href={href(club, `/tickets/${e.id}`)} style={{ ...D(club.skinId), background: "var(--accent)", color: "var(--on-accent)" }} className="flex items-center px-6 text-lg transition hover:brightness-110">Buy {price}</Link>}
            </div>
          </li>);
      })}</ul>)}
    </Wrap></>;
}
