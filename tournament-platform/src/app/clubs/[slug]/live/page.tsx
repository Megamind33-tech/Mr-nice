import { connection } from "next/server";
import { notFound } from "next/navigation";
import { LiveCard } from "@/components/live-card";
import { AutoRefresh } from "@/components/auto-refresh";
import { Wrap } from "@/components/club-site/blocks";
import { PageHero } from "@/components/club-site/shell";
import { getLiveFeed } from "@/lib/site-data";
import { loadSiteClub } from "@/lib/site-club";

export default async function ClubLive({ params }: PageProps<"/clubs/[slug]/live">) {
  await connection(); // per-request data
  const club = await loadSiteClub((await params).slug);
  if (!club) notFound();
  const [live, soon, done] = await Promise.all([getLiveFeed("live", 6, club.id), getLiveFeed("scheduled", 6, club.id), getLiveFeed("ended", 9, club.id)]);
  const rows = [...live, ...soon, ...done];
  return <><title>{`Live | ${club.name}`}</title><PageHero skin={club.skinId} title="Live matches" kicker={club.name} />
    <Wrap className="py-14">{live.length > 0 && <AutoRefresh seconds={20} />}
      {rows.length ? <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{rows.map((r) => <LiveCard key={r.m.id} r={r} />)}</div> : <p style={{ color: "var(--muted)" }}>No live matches scheduled yet.</p>}</Wrap></>;
}
