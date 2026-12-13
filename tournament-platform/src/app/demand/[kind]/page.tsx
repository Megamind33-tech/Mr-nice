import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { offerToAll } from "@/app/actions/demand";
import { WsArea, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { getUser } from "@/lib/auth";
import { formatMoney } from "@/lib/billing/rules";
import { alreadyPriced, demandNeeds, matchingListings } from "@/lib/demand-data";
import { needLabel, NEED_KINDS } from "@/lib/supply";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Club demand | ${BRAND.name}` };

export default function DemandKind({ params, searchParams }: PageProps<"/demand/[kind]">) {
  return <div className="min-h-screen bg-[#f5f6f1] text-black"><SiteHeader /><Suspense fallback={<p className="mx-auto max-w-5xl px-5 py-10 text-black/60">Loading...</p>}><Body params={params} searchParams={searchParams} /></Suspense></div>;
}

async function Body({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const { kind } = await params;
  if (!(kind in NEED_KINDS)) notFound();
  const country = String((await searchParams).country ?? "Anywhere").slice(0, 60);
  const [needs, user] = await Promise.all([demandNeeds(kind, country), getUser()]);
  const listings = user ? await matchingListings(user.id, kind) : [];
  const priced = user ? await alreadyPriced(user.id, needs.map((n) => n.id)) : new Set<string>();
  const currencies = [...new Set(needs.map((n) => n.currency))];
  const clubs = new Set(needs.map((n) => n.clubId)).size;
  return (
    <main className="mx-auto grid max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[1.4fr_1fr]">
      <section>
        <Link href="/demand" className="text-sm underline">All demand</Link>
        <h1 className="mk-h mt-3 text-5xl">{needLabel(kind)}</h1>
        <p className="mt-1 text-black/65">{country} · {clubs} club{clubs === 1 ? "" : "s"} · {needs.length} open need{needs.length === 1 ? "" : "s"}</p>
        {!needs.length ? <p className="mt-6 text-black/60">Nothing open here right now.</p> : (
          <ul className="mt-6 grid gap-3">{needs.map((n) => (
            <li key={n.id} className="border border-black/10 bg-white p-4 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2"><b>{n.title}</b><span className="text-black/55">{n.city ? `A club in ${n.city}` : "A club"}{priced.has(n.id) ? " · you've priced this" : ""}</span></div>
              <p className="mt-1 whitespace-pre-line text-black/75">{n.detail}</p>
              <p className="mt-1 text-black/55">{[n.budgetMinor ? `Budget ${formatMoney(n.budgetMinor, n.currency)}` : `Currency ${n.currency}`, n.neededBy ? `needed by ${n.neededBy}` : null].filter(Boolean).join(" · ")}</p>
            </li>))}</ul>)}
      </section>
      <aside className="h-fit border border-black/10 bg-white p-5">
        <h2 className="mk-h text-2xl">Price every club at once</h2>
        {!user ? <p className="mt-2 text-sm"><Link href={`/login?next=${encodeURIComponent(`/demand/${kind}?country=${country}`)}`} className="font-semibold underline">Sign in</Link> with a supplier account to offer a price.</p>
          : !listings.length ? <p className="mt-2 text-sm text-black/65">You need an active marketplace listing in a matching category first. <Link href="/market/new" className="underline">List a service or gear</Link></p>
          : !currencies.length ? <p className="mt-2 text-sm text-black/60">Nothing to price.</p>
          : <div className="mt-3"><WsForm action={offerToAll.bind(null, kind, country)} submit="Send price to these clubs" pendingText="Sending..." saved="Price sent.">
              <p className="text-sm text-black/65">Your price goes to each matching club as a quote. Each club accepts or not on its own; an accepted price becomes that club&apos;s purchase order, paid through GSN.</p>
              <WsSelect label="From your listing" name="listingId" options={listings.map((l) => [l.id, l.title])} />
              <div className="grid grid-cols-2 gap-3"><WsSelect label="Currency" name="currency" options={currencies.map((c) => [c, c])} /><WsField label="Price per club" name="price" inputMode="decimal" required /></div>
              <WsField label="Valid for (days)" name="validDays" inputMode="numeric" defaultValue="14" required />
              <WsArea label="What the price includes" name="note" rows={3} required maxLength={1000} />
            </WsForm></div>}
      </aside>
    </main>
  );
}
