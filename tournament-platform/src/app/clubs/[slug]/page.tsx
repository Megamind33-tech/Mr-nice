import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getClubMatches, getClubNames, getPublicSquad } from "@/lib/data";
import { getCampaigns, getPosts, getProducts, getSponsors, getTicketEvents } from "@/lib/site-data";
import { loadSiteClub } from "@/lib/site-club";
import { SiteSections } from "@/components/club-site/sections";
import { loadSiteData } from "@/lib/site/data";
import { BroadcastHome, CleanHome, PitchHome, StadiumHome, type HomeData } from "@/components/club-site/home";

export async function loadResults(club: { id: string }) {
  const raw = (await getClubMatches(club.id, 12)).filter((m) => m.status !== "disputed");
  const names = await getClubNames([...new Set(raw.flatMap((m) => [m.clubId, m.opponentClubId]).filter(Boolean) as string[])]);
  return raw.map((m) => {
    const mine = m.clubId === club.id;
    const opponent = mine ? ((m.opponentClubId ? names.get(m.opponentClubId)?.name : null) ?? m.opponentName) : (names.get(m.clubId)?.name ?? "Opponent");
    return { id: m.id, date: m.playedOn, opponent, ours: mine ? m.goalsFor : m.goalsAgainst, theirs: mine ? m.goalsAgainst : m.goalsFor, confirmed: m.status === "confirmed" };
  });
}

export default async function ClubHome({ params }: PageProps<"/clubs/[slug]">) {
  await connection(); // per-request data
  const { slug } = await params;
  const club = await loadSiteClub(slug);
  if (!club) notFound();
  if (club.doc) {
    const page = club.doc.pages.find((p) => p.slug === "home")!;
    return <><title>{page.seoTitle || club.name}</title>{page.seoDescription && <meta name="description" content={page.seoDescription} />}<SiteSections page={page} club={club} theme={club.doc.theme} data={await loadSiteData(club.id)} /></>;
  }
  const [posts, events, results, products, squad, sponsors, campaigns] = await Promise.all([
    getPosts(club.id, 8), getTicketEvents(club.id), loadResults(club), getProducts(club.id), getPublicSquad(club.id), getSponsors(club.id), getCampaigns(club.id),
  ]);
  const d: HomeData = {
    club, skin: club.skinId, posts, events, results, products,
    squad: squad.filter((p) => p.team === "first").map((p) => ({ id: p.id, name: p.name, position: p.position, shirtNumber: p.shirtNumber, photoKey: p.photoKey })),
    sponsors, campaign: campaigns[0] ?? null,
  };
  return <><title>{club.name}</title>{club.skinId === "broadcast" ? <BroadcastHome {...d} /> : club.skinId === "pitch" ? <PitchHome {...d} /> : club.skinId === "clean" ? <CleanHome {...d} /> : <StadiumHome {...d} />}</>;
}
