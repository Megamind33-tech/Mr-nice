import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Trophy } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { getTournaments, money } from "@/lib/site-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Tournaments | ${BRAND.name}`, description: "Enter tournaments, follow brackets and league tables, and organise your own." };

export default function Tournaments() {
  return (
    <div className="min-h-screen bg-[#0d0710] text-white"><SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="display text-lg text-[#00ff85]">Compete</p><h1 className="display text-5xl md:text-6xl">Tournaments</h1><p className="mt-3 max-w-2xl text-white/70">Any club can organise a knockout cup or a league and invite other clubs. Entering costs nothing unless the organiser sets a fee.</p></div>
          <Link href="/tournaments/new" className="display bg-[#00ff85] px-6 py-3 text-xl text-[#2a0a33] hover:bg-white">Organise a tournament</Link></div>
        <Suspense fallback={<p className="mt-10 text-white/60">Loading...</p>}><List /></Suspense>
      </main></div>
  );
}

async function List() {
  const rows = await getTournaments();
  if (!rows.length) return <p className="mt-10 border border-dashed border-white/20 p-10 text-center text-white/60">No tournaments yet. Be the first club to organise one.</p>;
  return (
    <ul className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{rows.map(({ t, org, teams }) => (
      <li key={t.id}><Link href={`/tournaments/${t.id}`} className="block h-full border border-white/10 bg-[#17101c] p-6 transition hover:border-[#00ff85]">
        <div className="flex items-center justify-between"><Trophy className="size-7 text-[#00ff85]" /><span className="display bg-white/10 px-2 py-0.5 text-sm uppercase">{t.status === "open" ? "Open for entries" : t.status === "running" ? "In progress" : "Finished"}</span></div>
        <h2 className="display mt-4 text-3xl">{t.name}</h2>
        <p className="mt-1 text-sm text-white/60">{t.format === "knockout" ? "Knockout cup" : "League"} · {teams}/{t.maxTeams} clubs · {t.entryFeeCents ? money(t.entryFeeCents, t.currency) + " entry" : "Free entry"}</p>
        <p className="mt-3 text-sm text-white/50">Organised by {org}{t.startsOn ? ` · starts ${t.startsOn}` : ""}</p></Link></li>))}</ul>
  );
}
