import { connection } from "next/server";
import { notFound } from "next/navigation";
import { NewsCard, Wrap } from "@/components/club-site/blocks";
import { PageHero } from "@/components/club-site/shell";
import { getPosts } from "@/lib/site-data";
import { loadSiteClub } from "@/lib/site-club";

export default async function News({ params }: PageProps<"/clubs/[slug]/news">) {
  await connection(); // per-request data
  const club = await loadSiteClub((await params).slug);
  if (!club) notFound();
  const posts = await getPosts(club.id, 60);
  return <><title>{`News | ${club.name}`}</title><PageHero skin={club.skinId} title="News" kicker={club.name} />
    <Wrap className="py-14">{posts.length ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{posts.map((p) => <NewsCard key={p.id} club={club} skin={club.skinId} post={p} />)}</div> : <p style={{ color: "var(--muted)" }}>No stories published yet.</p>}</Wrap></>;
}
