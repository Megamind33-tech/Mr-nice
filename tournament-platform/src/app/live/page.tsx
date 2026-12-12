import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { SiteHeader } from "@/components/site-header";
import { LiveCard } from "@/components/live-card";
import { AutoRefresh } from "@/components/auto-refresh";
import { getLiveFeed } from "@/lib/site-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Live matches | ${BRAND.name}`, description: "Watch club matches live, follow the score and catch up on full-time results." };

export default function LiveHub() {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-12">
        <p className="mk-h text-lg text-red-600">Live</p>
        <h1 className="mk-h text-5xl md:text-6xl">Matches happening now</h1>
        <p className="mt-3 max-w-2xl text-black/70">Clubs stream on YouTube and Facebook and show the score and key moments here, so fans, scouts and sponsors can follow every game.</p>
        <Suspense fallback={<p className="mt-10 text-black/60">Loading matches...</p>}><Feed /></Suspense>
      </main>
    </div>
  );
}

type Rows = Awaited<ReturnType<typeof getLiveFeed>>;
function Block({ title, rows, empty }: { title: string; rows: Rows; empty: string }) {
  return (
    <section className="mt-12"><h2 className="mk-h mb-5 text-3xl">{title}</h2>
      {rows.length ? <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{rows.map((r) => <LiveCard key={r.m.id} r={r} />)}</div> : <p className="border border-dashed border-black/20 p-8 text-center text-black/60">{empty}</p>}</section>
  );
}

async function Feed() {
  await connection(); // live data: render per request, not at build time
  const [live, soon, done] = await Promise.all([getLiveFeed("live", 24), getLiveFeed("scheduled", 12), getLiveFeed("ended", 12)]);
  return <>{live.length > 0 && <AutoRefresh seconds={20} />}<Block title="Live now" rows={live} empty="No matches are live right now." /><Block title="Coming up" rows={soon} empty="No matches scheduled yet." /><Block title="Recent results" rows={done} empty="Finished matches will appear here." /></>;
}
