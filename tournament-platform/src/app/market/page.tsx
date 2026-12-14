import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SiteHeader } from "@/components/site-header";
import { listings, merch } from "@/lib/talent-data";
import { CONDITIONS, GEAR_CATEGORIES, SERVICE_CATEGORIES } from "@/lib/talent";
import { listingPrice } from "@/components/talent-bits";
import { money } from "@/lib/site-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Marketplace | ${BRAND.name}`, description: "Club and player merch, sports services and second-hand gear." };

export default function Market({ searchParams }: PageProps<"/market">) {
  return (
    <div className="min-h-screen bg-[#f5f6f1] text-black">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-10">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="mk-h text-5xl md:text-6xl">Marketplace</h1>
          <p className="mt-2 max-w-2xl text-black/65">Official club and player merch, people offering services to clubs and players, and second-hand gear. Services are agreed directly with the seller. Fixed-price gear can be bought through GSN, which holds the payment record.</p></div>
          <Link href="/market/new" className="mk-h bg-[#c9f53b] px-4 py-2 text-lg">List something</Link></div>
        <Suspense fallback={<p className="mt-8 text-black/60">Loading...</p>}><Body searchParams={searchParams} /></Suspense>
      </main>
    </div>
  );
}

async function Body({ searchParams }: { searchParams: PageProps<"/market">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).slice(0, 60) : "");
  const tab = one("tab") === "services" ? "services" : one("tab") === "gear" ? "gear" : "merch";
  const q = one("q"), category = one("category"), country = one("country");
  const cats = tab === "services" ? SERVICE_CATEGORIES : GEAR_CATEGORIES;
  const tabs: [string, string][] = [["merch", "Merch"], ["services", "Services"], ["gear", "Second-hand gear"], ["tickets", "Match tickets"]];
  return (
    <>
      <nav aria-label="Marketplace sections" className="mt-8 flex gap-2 overflow-x-auto border-b border-black/10">{tabs.map(([k, l]) => (
        <Link key={k} href={k === "tickets" ? "/tickets" : `/market?tab=${k}`} aria-current={tab === k ? "page" : undefined} className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2 font-semibold ${tab === k ? "border-black" : "border-transparent text-black/55 hover:text-black"}`}>{l}</Link>))}</nav>
      <form className="mt-4 flex flex-wrap gap-2" role="search"><input type="hidden" name="tab" value={tab} />
        <label className="sr-only" htmlFor="mq">Search</label><input id="mq" name="q" defaultValue={q} placeholder="Search" className="rounded-md border border-black/15 bg-white px-3 py-2 text-sm" />
        {tab !== "merch" && <><label className="sr-only" htmlFor="mc">Category</label><select id="mc" name="category" defaultValue={category} className="rounded-md border border-black/15 bg-white px-3 py-2 text-sm"><option value="">All categories</option>{Object.entries(cats).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <label className="sr-only" htmlFor="mco">Country</label><input id="mco" name="country" defaultValue={country} placeholder="Country" className="rounded-md border border-black/15 bg-white px-3 py-2 text-sm" /></>}
        <button className="rounded-md bg-black px-4 py-2 text-sm font-semibold text-white">Search</button></form>
      {tab === "merch" ? <MerchGrid q={q} /> : <ListingGrid kind={tab === "services" ? "service" : "gear"} q={q} category={category in cats ? category : ""} country={country} />}
    </>
  );
}

async function MerchGrid({ q }: { q: string }) {
  const rows = await merch(q || undefined);
  if (!rows.length) return <p className="mt-8 text-black/60">{q ? "Nothing matches your search." : "No club merch on sale yet."}</p>;
  return <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">{rows.map((p) => (
    <li key={p.id}><Link href={`/clubs/${p.clubSlug}/shop/${p.id}`} className="block border border-black/10 bg-white transition hover:border-black">
      {p.imageKey ? <img src={`/media/${p.imageKey}`} alt="" className="aspect-square w-full object-cover" /> : <div className="aspect-square bg-black/5" />}
      <div className="p-3"><p className="font-semibold">{p.name}</p><p className="text-sm text-black/60">{p.clubName}{p.player ? ` · ${p.player}` : ""}</p><p className="text-sm">{money(p.priceCents, p.currency)}</p></div></Link></li>))}</ul>;
}

async function ListingGrid({ kind, q, category, country }: { kind: "service" | "gear"; q: string; category: string; country: string }) {
  const rows = await listings({ kind, q: q || undefined, category: category || undefined, country: country || undefined });
  if (!rows.length) return <div className="mt-8 text-black/60"><p>{q || category || country ? "Nothing matches. Try fewer filters." : `No ${kind === "service" ? "services" : "gear"} listed yet.`}</p><Link href="/market/new" className="underline">Be the first to list</Link></div>;
  const cats: Record<string, string> = kind === "service" ? SERVICE_CATEGORIES : GEAR_CATEGORIES;
  return <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{rows.map((l) => (
    <li key={l.id}><Link href={`/market/${l.id}`} className="block h-full border border-black/10 bg-white p-4 transition hover:border-black">
      <p className="text-xs uppercase tracking-wide text-black/50">{cats[l.category] ?? l.category}{l.condition ? ` · ${CONDITIONS[l.condition as keyof typeof CONDITIONS]}` : ""}</p>
      <p className="mt-1 font-semibold">{l.title}</p><p className="mt-1 line-clamp-2 text-sm text-black/65">{l.description}</p>
      <p className="mt-2 text-sm font-semibold">{listingPrice(l)}</p><p className="text-xs text-black/55">{[l.city, l.country].filter(Boolean).join(", ")}</p></Link></li>))}</ul>;
}
