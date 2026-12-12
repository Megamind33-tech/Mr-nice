import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ProductCard, Wrap } from "@/components/club-site/blocks";
import { PageHero } from "@/components/club-site/shell";
import { getProducts } from "@/lib/site-data";
import { loadSiteClub } from "@/lib/site-club";

export default async function Shop({ params }: PageProps<"/clubs/[slug]/shop">) {
  await connection(); // per-request data
  const club = await loadSiteClub((await params).slug);
  if (!club) notFound();
  const products = await getProducts(club.id);
  return <><title>{`Shop | ${club.name}`}</title><PageHero skin={club.skinId} title="Club shop" kicker="Official merchandise" />
    <Wrap className="py-14">{products.length ? <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">{products.map((p) => <ProductCard key={p.id} club={club} skin={club.skinId} p={p} />)}</div> : <p style={{ color: "var(--muted)" }}>The shop is being stocked. Check back soon.</p>}</Wrap></>;
}
