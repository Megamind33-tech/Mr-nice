import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SiteHeader } from "@/components/site-header";
import { PlayerFilters, PlayerTable } from "@/components/talent-bits";
import { findPlayers, recentTransfers } from "@/lib/talent-data";
import { TRANSFER_KINDS, type TransferKind } from "@/lib/talent";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Transfer market | ${BRAND.name}`, description: "Players their clubs have opened to offers, with verified match stats." };

export default function TransferMarket({ searchParams }: PageProps<"/transfers">) {
  return (
    <div className="min-h-screen bg-[#f5f6f1] text-black">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-10">
        <h1 className="mk-h text-5xl md:text-6xl">Transfer market</h1>
        <p className="mt-2 max-w-2xl text-black/65">Players their clubs have opened to offers. Clubs make offers here, negotiate the fee, and the player agrees before anything is final. Fees are paid between the clubs.</p>
        <p className="mt-2 text-sm"><Link href="/register" className="underline">Register your club</Link> to make offers · <Link href="/agencies/register" className="underline">Agents and scouts</Link> · <Link href="/transfers/find" className="underline">Find a player by ID</Link> · <Link href="/transfers/professionals" className="underline">Professionals for players</Link></p>
        <Suspense fallback={<p className="mt-8 text-black/60">Loading players...</p>}><Market searchParams={searchParams} /></Suspense>
      </main>
    </div>
  );
}

async function Market({ searchParams }: { searchParams: PageProps<"/transfers">["searchParams"] }) {
  await connection();
  const q = await searchParams;
  const one = (k: string) => (typeof q[k] === "string" ? (q[k] as string) : "");
  const f = { q: one("q"), position: one("position"), country: one("country"), maxAge: Number(one("maxAge")) || undefined, minAge: Number(one("minAge")) || undefined, open: true, free: one("free") === "1" };
  const [rows, recent] = await Promise.all([findPlayers(f, 80), recentTransfers(8)]);
  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_280px]">
      <div className="min-w-0"><PlayerFilters f={f} showOpen={false} />
        <p className="mb-3 text-sm">{f.free ? <>Showing free agents only: players with no club, approached without a transfer fee. <Link href="/transfers" className="font-semibold underline">Show everyone</Link></> : <Link href="/transfers?free=1" className="font-semibold underline">Show free agents only</Link>}</p><PlayerTable rows={rows} href={(id) => `/players/${id}`} /></div>
      <aside className="h-fit rounded-lg border border-black/10 bg-white p-4">
        <h2 className="text-sm font-semibold">Recent transfers</h2>
        {recent.length ? <ul className="mt-2 divide-y divide-black/5 text-sm">{recent.map((t) => (
          <li key={t.id} className="py-2"><Link href={`/players/${t.playerId}`} className="font-semibold hover:underline">{t.player}</Link><span className="block text-xs text-black/55">{t.seller} → {t.buyer} · {TRANSFER_KINDS[t.kind as TransferKind]} · {t.completedAt?.toISOString().slice(0, 10)}</span></li>))}</ul>
          : <p className="mt-2 text-sm text-black/55">None yet.</p>}
        <p className="mt-3 text-xs text-black/50">Fees are not published.</p>
      </aside>
    </div>
  );
}
