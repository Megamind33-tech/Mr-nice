import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PlayerCard, Wrap, href } from "@/components/club-site/blocks";
import { PageHero } from "@/components/club-site/shell";
import { POS_LABEL, TEAM_LABEL } from "@/components/club-site/types";
import { getPublicSquad } from "@/lib/data";
import { loadSiteClub } from "@/lib/site-club";

export default async function TeamPage({ params, searchParams }: PageProps<"/clubs/[slug]/team">) {
  await connection(); // per-request data
  const club = await loadSiteClub((await params).slug);
  if (!club) notFound();
  const team = ((await searchParams).team as string) || "first";
  const all = await getPublicSquad(club.id);
  const tabs = ["first", "women", "academy"].filter((t) => t === "first" || all.some((p) => p.team === t));
  const list = all.filter((p) => p.team === (tabs.includes(team) ? team : "first"));
  return <><title>{`Team | ${club.name}`}</title><PageHero skin={club.skinId} title="The team" kicker={club.name} />
    <Wrap className="py-12">
      {tabs.length > 1 && <nav className="mb-10 flex gap-2" aria-label="Teams">{tabs.map((t) => <Link key={t} href={href(club, `/team?team=${t}`)} className="border px-5 py-2 text-sm font-bold uppercase tracking-wider" style={t === (tabs.includes(team) ? team : "first") ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "var(--accent)" } : { borderColor: "var(--line)" }}>{TEAM_LABEL[t]}</Link>)}</nav>}
      {list.length === 0 ? <p style={{ color: "var(--muted)" }}>No players listed yet.</p> : (["GK", "DEF", "MID", "FWD"] as const).map((pos) => { const g = list.filter((p) => p.position === pos); if (!g.length) return null;
        return <section key={pos} className="mb-12"><h2 className="mb-5 border-b pb-2 text-sm font-bold uppercase tracking-[.3em]" style={{ borderColor: "var(--line)", color: "var(--muted)" }}>{POS_LABEL[pos]}</h2>
          <div className="grid grid-cols-2 gap-5 md:grid-cols-4 lg:grid-cols-5">{g.map((p) => <PlayerCard key={p.id} skin={club.skinId} p={p} />)}</div></section>; })}
    </Wrap></>;
}
