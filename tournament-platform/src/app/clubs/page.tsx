import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowRight, Shield } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { listClubs } from "@/lib/data";
import { getRatings } from "@/lib/elo";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Clubs | ${BRAND.name}` };

export default function ClubsPage() {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-5 py-14">
        <h1 className="mk-h text-6xl">Clubs</h1>
        <p className="mt-3 max-w-xl text-black/65">Every club registered on {BRAND.name} has its own free website. Clubs are ordered by Elo rating, built from confirmed results and tournament matches.</p>
        <Suspense fallback={<p className="mt-10 text-black/60">Loading clubs...</p>}><Directory /></Suspense>
      </main>
    </div>
  );
}

async function Directory() {
  await connection(); // live data: render per request, not at build time
  await connection(); // always read the live database at request time, never at build
  const [list, ratings] = await Promise.all([listClubs(), getRatings()]);
  const clubs = [...list].sort((a, b) => (ratings.get(b.id)?.rating ?? 1000) - (ratings.get(a.id)?.rating ?? 1000));
  if (clubs.length === 0) {
    return (
      <div className="mt-10 border border-dashed border-black/25 p-10 text-center">
        <p className="mk-h text-3xl">No clubs yet</p>
        <p className="mt-2 text-black/60">Be the first club on {BRAND.name}.</p>
        <Link href="/register" className="mk-h mt-6 inline-flex items-center gap-2 bg-[#c9f53b] px-6 py-3 text-lg text-black hover:bg-black hover:text-white">Register your club free <ArrowRight className="size-5" /></Link>
      </div>
    );
  }
  return (
    <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {clubs.map((c) => (
        <li key={c.id}>
          <Link href={`/clubs/${c.slug}`} className="group flex h-full flex-col border-t-4 bg-[#f4f5ef] p-6 transition hover:bg-[#f4f5ef]" style={{ borderColor: c.accent }}>
            <span className="flex size-14 items-center justify-center rounded-full" style={{ background: c.accent, color: "#2a0a33" }}><Shield className="size-7" /></span>
            <span className="mk-h mt-4 text-3xl">{c.name}</span>
            {c.isExample && <span className="mt-1 w-fit bg-black px-2 py-0.5 text-xs font-semibold text-white">Example club</span>}
            <span className="mt-1 text-sm text-black/60">{[c.city, c.country].filter(Boolean).join(", ") || "Independent club"}</span>
            <span className="mt-4 flex items-baseline gap-2 border-t border-black/10 pt-3"><b className="mk-h text-3xl text-black">{Math.round(ratings.get(c.id)?.rating ?? 1000)}</b><span className="text-xs uppercase tracking-widest text-black/50">{(ratings.get(c.id)?.games ?? 0) > 0 ? `Rating · ${ratings.get(c.id)!.games} rated games` : "Unrated"}</span></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
