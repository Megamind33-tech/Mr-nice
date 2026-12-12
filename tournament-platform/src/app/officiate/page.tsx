import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { ScoreStrip } from "@/components/scoreboard";
import { getUser } from "@/lib/auth";
import { myAppointments } from "@/lib/officiate-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `My games as match official | ${BRAND.name}` };

export default function MyGames() {
  return (
    <div className="min-h-screen bg-[#f4f5ef] text-black"><SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-3xl px-5 py-16 text-black/60">Loading your games...</p>}><List /></Suspense>
    </div>
  );
}

async function List() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/officiate");
  const games = await myAppointments(user.id);
  const open = games.filter((g) => !g.confirmedAt), past = games.filter((g) => g.confirmedAt);
  const strip = (g: (typeof games)[number]) => (
    <li key={g.id}><ScoreStrip home={{ name: g.home, accent: g.homeAccent, logoKey: g.homeLogo }} away={{ name: g.away, accent: g.awayAccent, logoKey: g.awayLogo }}
      homeScore={g.confirmedAt || g.status === "live" ? g.homeScore : null} awayScore={g.confirmedAt || g.status === "live" ? g.awayScore : null} kickoff={g.kickoffAt} live={g.status === "live" && !g.confirmedAt}
      below={<div className="flex flex-wrap items-center justify-between gap-3 text-xs text-black/55"><span>{g.org}, {g.competition}{g.venue ? `, ${g.venue}` : ""}</span>
        <Link href={`/officiate/${g.id}`} className="rounded-md bg-[#14160f] px-3 py-1.5 text-sm font-semibold text-white">{g.confirmedAt ? "View log" : g.status === "live" ? "Back to the console" : "Open console"}</Link></div>} /></li>);
  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="font-[family-name:var(--font-display)] text-5xl font-bold">My games</h1>
      <p className="mt-2 text-black/65">Games you are appointed to as match official. You run the live score; full time makes it the official result.</p>
      <h2 className="mt-8 text-sm font-medium text-black/60">Coming up and in play</h2>
      {open.length ? <ul className="mt-2 divide-y divide-black/[0.07] overflow-hidden rounded-md ring-1 ring-black/10">{open.map(strip)}</ul>
        : <p className="mt-2 rounded-md bg-white p-6 text-center text-sm text-black/60 ring-1 ring-black/10">No games yet. When an organiser appoints you, the game appears here and you get a notification.</p>}
      {past.length > 0 && <><h2 className="mt-8 text-sm font-medium text-black/60">Played</h2><ul className="mt-2 divide-y divide-black/[0.07] overflow-hidden rounded-md ring-1 ring-black/10">{past.map(strip)}</ul></>}
    </main>
  );
}
