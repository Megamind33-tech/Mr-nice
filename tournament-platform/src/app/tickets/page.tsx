import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SiteHeader } from "@/components/site-header";
import { marketTickets } from "@/lib/ticket-studio";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Tickets | ${BRAND.name}`, description: "Match and event tickets from clubs and associations, each on the club's own ticket design." };

/** The public ticket marketplace: every published club ticket and association event on sale, soonest first. */
export default function TicketMarket({ searchParams }: PageProps<"/tickets">) {
  return (
    <div className="min-h-screen bg-[#f5f6f1] text-black"><SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h1 className="mk-h text-5xl md:text-6xl">Tickets</h1>
            <p className="mt-2 max-w-2xl text-black/65">Match days, cup finals and club events on sale now. Each ticket comes on the club&apos;s own design with a QR code for the gate.</p></div>
          <Link href="/dashboard/tickets" className="mk-h bg-[#c9f53b] px-4 py-2 text-lg">Sell tickets for your club</Link>
        </div>
        <Suspense fallback={<p className="mt-8 text-black/60">Loading tickets...</p>}><Body searchParams={searchParams} /></Suspense>
      </main>
    </div>
  );
}

async function Body({ searchParams }: { searchParams: PageProps<"/tickets">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).slice(0, 60) : "");
  const q = one("q"), country = one("country");
  const rows = await marketTickets({ q: q || undefined, country: country || undefined });
  const sel = "rounded-md border border-black/15 bg-white px-3 py-2 text-sm";
  return (
    <>
      <form className="mt-6 flex flex-wrap gap-2" role="search">
        <label className="sr-only" htmlFor="tq">Search</label><input id="tq" name="q" defaultValue={q} placeholder="Club, opponent, venue or city" className={`${sel} min-w-0 flex-1 sm:max-w-xs`} />
        <label className="sr-only" htmlFor="tc">Country</label><input id="tc" name="country" defaultValue={country} placeholder="Country" className={`${sel} w-36`} />
        <button className="rounded-md bg-black px-4 py-2 text-sm font-semibold text-white">Search</button>
      </form>
      {!rows.length ? <div className="mt-10 text-black/60"><p>{q || country ? "No tickets match. Try fewer words or another country." : "No tickets on sale right now."}</p>
        <p className="mt-2"><Link href="/events" className="underline">See everything coming up</Link></p></div> : (
        <ul className="mt-8 grid gap-6 md:grid-cols-2">{rows.map((t) => (
          <li key={t.key} className="flex flex-col border border-black/10 bg-white transition hover:border-black">
            <Link href={t.href} className="block p-3" aria-label={`${t.title} by ${t.seller}: buy tickets`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- server-rendered ticket artwork */}
              <img src={t.art} alt={`${t.title}, ${t.values.date} ${t.values.time}`} loading="lazy" className="block h-auto w-full" />
            </Link>
            <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-black/10 px-4 py-3 text-sm">
              <span className="min-w-0 flex-1"><Link href={t.sellerHref} className="font-semibold hover:underline">{t.seller}</Link>
                <span className="block text-black/60">{t.values.date} · {t.values.time}{t.place ? ` · ${t.place}` : ""}</span></span>
              <span className="text-right"><span className="block font-semibold">{t.price}</span>
                <span className="block text-xs text-black/55">{t.left === null ? "On sale" : t.left === 0 ? "Sold out" : `${t.left} left`}</span></span>
              <Link href={t.href} className={`inline-flex h-9 items-center rounded-md px-3.5 text-sm font-semibold ${t.left === 0 ? "bg-black/10 text-black/60" : "bg-[#14160f] text-white hover:bg-black"}`}>{t.left === 0 ? "View" : "Buy tickets"}</Link>
            </div>
          </li>))}</ul>)}
    </>
  );
}
