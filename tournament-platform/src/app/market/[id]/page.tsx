import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { sendMarketEnquiry } from "@/app/actions/talent";
import { requestQuoteForListing } from "@/app/actions/supply";
import { AskQuoteForm } from "@/components/workspace/supply-forms";
import { clubForUser } from "@/lib/club-studio";
import { askedSupplier, openNeeds } from "@/lib/supply-data";
import { discountedMinor } from "@/lib/supply";
import { formatMoney } from "@/lib/billing/rules";
import { SiteHeader } from "@/components/site-header";
import { ReportButton } from "@/components/report-button";
import { EnquiryForm } from "@/components/workspace/talent-forms";
import { getUser } from "@/lib/auth";
import { listingById } from "@/lib/talent-data";
import { CONDITIONS, GEAR_CATEGORIES, SERVICE_CATEGORIES } from "@/lib/talent";
import { listingPrice } from "@/components/talent-bits";
import { supplierRatings } from "@/lib/procurement-data";
import { BRAND } from "@/lib/brand";
import { buyListing } from "@/app/actions/market-buy";
import { ProviderPay } from "@/components/workspace/provider-pay";
import { WsArea } from "@/components/workspace/forms";
import { isAdminEmail } from "@/lib/admin";
import { buyerCountry } from "@/lib/billing/server";
import { payChoices } from "@/lib/pay-choices";
import { buyableProblem } from "@/lib/procurement";

export const metadata: Metadata = { title: `Marketplace | ${BRAND.name}` };

export default function Listing({ params }: PageProps<"/market/[id]">) {
  return <div className="min-h-screen bg-[#f5f6f1] text-black"><SiteHeader /><Suspense fallback={<p className="mx-auto max-w-5xl px-5 py-10 text-black/60">Loading...</p>}><Body params={params} /></Suspense></div>;
}

async function Body({ params }: { params: PageProps<"/market/[id]">["params"] }) {
  await connection();
  const l = await listingById((await params).id);
  const user = await getUser();
  const mine = Boolean(user && l && l.sellerId === user.id);
  if (!l || (!mine && (l.hidden || l.status === "paused"))) notFound();
  const ctx = user && !mine ? await clubForUser(user.id) : null;
  const club = ctx && !ctx.club.suspended && ctx.club.ownerId !== l.sellerId ? ctx.club : null;
  const rating = (await supplierRatings([l.sellerId])).get(l.sellerId);
  const [needs, asked] = club ? await Promise.all([openNeeds(club.id), askedSupplier(club.id, l.sellerId)]) : [[], []];
  const askable = needs.filter((n) => !asked.some((a) => a.needId === n.id));
  const canBuy = user && !buyableProblem(l, user.id);
  const country = canBuy ? await buyerCountry(undefined) : "";
  const providers = canBuy ? (await payChoices({ userId: user.id, country: country || null, currency: l.currency, includeSandbox: isAdminEmail(user.email), purpose: "marketplace", grossMinor: l.priceMinor ?? undefined })).map((p) => ({ ...p, methods: [], testMode: p.test })) : [];
  const cats: Record<string, string> = l.kind === "service" ? SERVICE_CATEGORIES : GEAR_CATEGORIES;
  return (
      <main className="mx-auto grid max-w-5xl gap-8 px-5 py-10 lg:grid-cols-[1.5fr_1fr]">
        <article>
          <Link href={`/market?tab=${l.kind === "service" ? "services" : "gear"}`} className="text-sm underline">Back to the marketplace</Link>
          <p className="mt-4 text-xs uppercase tracking-wide text-black/50">{cats[l.category] ?? l.category}{l.condition ? ` · ${CONDITIONS[l.condition as keyof typeof CONDITIONS]}` : ""}{l.size ? ` · size ${l.size}` : ""}</p>
          <h1 className="mk-h mt-1 text-5xl">{l.title}</h1>
          <p className="mt-2 text-2xl font-semibold">{listingPrice(l)}</p>
          {rating && <p className="mt-1 text-sm">Rated {rating.avg} of 5 by clubs after {rating.count} confirmed order{rating.count === 1 ? "" : "s"}</p>}
          {l.clubDiscountPct ? <p className="mt-1 text-sm"><b>{l.clubDiscountPct}% off for clubs on GSN</b>{l.priceMinor ? ` (${formatMoney(discountedMinor(l.priceMinor, l.clubDiscountPct), l.currency)})` : ""}. Agreed with the seller.</p> : null}
          {l.status === "sold" && <p className="mt-2 inline-block rounded bg-black px-2 py-1 text-sm text-white">Sold</p>}
          <p className="mt-1 text-sm text-black/60">{[l.city, l.country].filter(Boolean).join(", ")} · listed {l.createdAt.toISOString().slice(0, 10)}</p>
          <p className="mt-6 whitespace-pre-line">{l.description}</p>
          {!mine && <ReportButton type="listing" id={l.id} className="mt-8 text-black/55" />}
        </article>
        <aside className="h-fit border border-black/10 bg-white p-5">
          {mine ? <p className="text-sm">This is your listing. <Link href="/me/listings" className="underline">Manage it and read messages</Link>.</p>
            : l.status !== "active" ? <p className="text-black/60">This listing is no longer available.</p>
            : !user ? <p className="text-black/70"><Link href={`/login?next=/market/${l.id}`} className="font-semibold underline">Sign in</Link> to message the seller.</p>
            : <>{canBuy && providers.length > 0 && <div className="mb-6 border-b border-black/10 pb-5"><h2 className="mk-h text-2xl">Buy through GSN</h2>
                <p className="mb-3 mt-1 text-sm text-black/65">Pay {listingPrice(l)} now. The seller is told once the payment is confirmed, sends it, and you confirm it arrived. If it never comes, ask GSN for a refund from your billing page.</p>
                <ProviderPay action={buyListing.bind(null, l.id)} providers={providers} country={country} submit={`Buy for ${listingPrice(l)}`}>
                  <WsArea label="Collection or delivery" name="delivery" rows={2} required maxLength={500} hint="Where to send it, or how you'll collect it, and a phone number." /></ProviderPay></div>}
              <h2 className="mk-h text-2xl">Message the seller</h2><div className="mt-3"><EnquiryForm action={sendMarketEnquiry.bind(null, l.id)} /></div>
              {club && <div className="mt-6 border-t border-black/10 pt-5"><h2 className="mk-h text-2xl">Ask for a quote</h2>
                {askable.length ? <><p className="mb-3 text-sm text-black/65">For {club.name}. The price comes back to your needs page.</p><AskQuoteForm action={requestQuoteForListing.bind(null, l.id)} needs={askable} /></>
                  : <p className="mt-2 text-sm text-black/65">{needs.length ? "You already asked this seller for each open need." : "Post a need first, then ask this seller for a price."} <Link href="/dashboard/needs" className="underline">Your needs</Link></p>}</div>}</>}
        </aside>
      </main>
  );
}
