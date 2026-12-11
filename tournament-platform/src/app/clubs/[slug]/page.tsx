import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getClubBySlug, getClubMatches, getClubNames, getLeaderboard, getPublicSquad } from "@/lib/data";
import { TEMPLATES, isTemplate } from "@/components/club-templates";
import { ageOn } from "@/lib/slug";
import { BRAND } from "@/lib/brand";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const club = await getClubBySlug(slug);
  if (!club) return { title: "Club not found" };
  return { title: `${club.name} | ${BRAND.name}`, description: club.about ?? `${club.name}, a club on ${BRAND.name}.` };
}

export default function ClubSite({ params }: Props) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0d0710]" />}>
      <Site params={params} />
    </Suspense>
  );
}

async function Site({ params }: Props) {
  const { slug } = await params;
  const club = await getClubBySlug(slug);
  if (!club) notFound();
  const [squad, rawMatches, stars] = await Promise.all([getPublicSquad(club.id), getClubMatches(club.id, 12), getLeaderboard({ clubId: club.id, limit: 4 })]);
  const visible = rawMatches.filter((m) => m.status !== "disputed");
  const names = await getClubNames([...new Set(visible.flatMap((m) => [m.clubId, m.opponentClubId]).filter(Boolean) as string[])]);
  const matches = visible.map((m) => {
    const mine = m.clubId === club.id;
    const opp = mine ? (m.opponentClubId ? names.get(m.opponentClubId)?.name : null) ?? m.opponentName : names.get(m.clubId)?.name ?? "Opponent";
    return { id: m.id, date: m.playedOn, opponent: opp, ours: mine ? m.goalsFor : m.goalsAgainst, theirs: mine ? m.goalsAgainst : m.goalsFor, confirmed: m.status === "confirmed" };
  });
  const Template = (isTemplate(club.template) ? TEMPLATES[club.template] : TEMPLATES.noir).Component;
  return (
    <Template
      club={{ name: club.name, slug: club.slug, about: club.about, city: club.city, country: club.country, accent: club.accent }}
      squad={squad.map((p) => ({ id: p.id, name: p.name, position: p.position, shirtNumber: p.shirtNumber, age: ageOn(p.dateOfBirth) }))}
      matches={matches}
      stars={stars.filter((p) => p.points > 0)}
      counts={{ results: matches.length, confirmed: matches.filter((m) => m.confirmed).length, players: squad.length }}
    />
  );
}
