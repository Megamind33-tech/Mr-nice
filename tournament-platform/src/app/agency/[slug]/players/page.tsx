import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { agencyFor, agencyShortlist, findPlayers } from "@/lib/talent-data";
import { PlayerFilters, PlayerTable } from "@/components/talent-bits";
import { PageHead } from "@/components/workspace/ui";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Player search | ${BRAND.name}` };

export default async function AgencyPlayers({ params, searchParams }: PageProps<"/agency/[slug]/players">) {
  const { slug } = await params;
  const ctx = await agencyFor(slug);
  if (!ctx) notFound();
  const q = await searchParams;
  const one = (k: string) => (typeof q[k] === "string" ? (q[k] as string) : "");
  const f = { q: one("q"), position: one("position"), country: one("country"), maxAge: Number(one("maxAge")) || undefined, minAge: Number(one("minAge")) || undefined, open: one("open") === "1" };
  const [rows, short] = await Promise.all([findPlayers(f, 80), agencyShortlist(ctx.agency.id)]);
  const saved = new Set(short.map((s) => s.player.id));
  return (
    <>
      <PageHead title="Player search" sub="Every public player. Stats come from posted results; under-18s show only with guardian consent." />
      <PlayerFilters f={f} />
      <PlayerTable rows={rows} href={(id) => `/agency/${slug}/players/${id}`} saved={saved} slug={slug} />
      {rows.length === 80 && <p className="mt-3 text-sm text-black/55">Showing the first 80. Narrow the filters to see more. <Link href={`/agency/${slug}/players`} className="underline">Clear filters</Link></p>}
    </>
  );
}
