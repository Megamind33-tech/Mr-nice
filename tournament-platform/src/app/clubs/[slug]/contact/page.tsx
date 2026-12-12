import { connection } from "next/server";
import { notFound } from "next/navigation";
import { D, Wrap } from "@/components/club-site/blocks";
import { PageHero } from "@/components/club-site/shell";
import { STOCK } from "@/components/club-site/types";
import { ratingOf } from "@/lib/elo";
import { loadSiteClub } from "@/lib/site-club";

export default async function Contact({ params }: PageProps<"/clubs/[slug]/contact">) {
  await connection(); // per-request data
  const club = await loadSiteClub((await params).slug);
  if (!club) notFound();
  const elo = await ratingOf(club.id);
  return <><title>{`About | ${club.name}`}</title><PageHero skin={club.skinId} title="The club" kicker={[club.city, club.country].filter(Boolean).join(", ") || club.name} image={STOCK.pitch} />
    <Wrap className="grid gap-12 py-14 lg:grid-cols-[1.4fr_1fr]">
      <div><h2 style={D(club.skinId)} className="text-3xl">About {club.name}</h2><p className="mt-2 text-sm font-bold uppercase tracking-widest" style={{ color: "var(--hi)" }}>Club rating {elo.rating}{elo.games ? ` · ${elo.games} rated games` : " · unrated"}</p><p className="mt-4 whitespace-pre-line text-lg leading-relaxed" style={{ color: "var(--muted)" }}>{club.about || "The club has not written its story yet."}</p></div>
      <aside className="self-start p-6" style={{ border: "1px solid var(--line)" }}><h2 style={D(club.skinId)} className="text-2xl">Contact</h2>
        <ul className="mt-4 space-y-2">{club.address && <li>{club.address}</li>}{club.email && <li><a className="underline" href={`mailto:${club.email}`}>{club.email}</a></li>}{club.phone && <li>{club.phone}</li>}{!club.address && !club.email && !club.phone && <li style={{ color: "var(--muted)" }}>Contact details have not been added yet.</li>}</ul></aside>
    </Wrap></>;
}
