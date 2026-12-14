import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Wrap } from "@/components/club-site/blocks";
import { SiteSections } from "@/components/club-site/sections";
import { PageHero } from "@/components/club-site/shell";
import { loadSiteClub } from "@/lib/site-club";
import { loadSiteData } from "@/lib/site/data";
import { defaultTheme, newSection, blankPage } from "@/lib/site/spec";

/** Everything the club has coming up that people can RSVP to. */
export default async function Events({ params }: PageProps<"/clubs/[slug]/events">) {
  await connection();
  const club = await loadSiteClub((await params).slug);
  if (!club) notFound();
  const data = await loadSiteData(club.id);
  const section = newSection("events"); section.props = { title: "", count: 24 };
  const page = { ...blankPage("events", "Events"), sections: [section] };
  return <><title>{`Events | ${club.name}`}</title><PageHero skin={club.skinId} title="Events" kicker={club.name} />
    <Wrap className="py-14">{data.clubEvents.length ? <SiteSections page={page} club={club} theme={club.doc?.theme ?? defaultTheme(club.accent)} data={data} /> : <p style={{ color: "var(--muted)" }}>No events are planned right now. Check back soon.</p>}</Wrap></>;
}
