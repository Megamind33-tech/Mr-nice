import { connection } from "next/server";
import { notFound } from "next/navigation";
import { FixtureCard, Wrap } from "@/components/club-site/blocks";
import { PageHero } from "@/components/club-site/shell";
import { getTicketEvents } from "@/lib/site-data";
import { loadSiteClub } from "@/lib/site-club";

export default async function Tickets({ params }: PageProps<"/clubs/[slug]/tickets">) {
  await connection(); // per-request data
  const club = await loadSiteClub((await params).slug);
  if (!club) notFound();
  const events = await getTicketEvents(club.id);
  return <><title>{`Tickets | ${club.name}`}</title><PageHero skin={club.skinId} title="Tickets" kicker={club.name} />
    <Wrap className="py-14">{events.length ? <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{events.map((e) => <FixtureCard key={e.id} club={club} skin={club.skinId} ev={e} />)}</div> : <p style={{ color: "var(--muted)" }}>No matches are on sale right now. Check back soon.</p>}</Wrap></>;
}
