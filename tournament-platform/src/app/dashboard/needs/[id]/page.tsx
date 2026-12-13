import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { decideQuote, requestQuote, setNeedOnBoard, setNeedStatus } from "@/app/actions/supply";
import { listingPrice } from "@/components/talent-bits";
import { ActButton } from "@/components/workspace/forms";
import { AskQuoteForm } from "@/components/workspace/supply-forms";
import { btnLime, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { formatMoney } from "@/lib/billing/rules";
import { clubForUser } from "@/lib/club-studio";
import { discountedMinor, MAX_REQUESTS_PER_NEED, needLabel, NEED_STATUS, QUOTE_STATUS, type NeedStatus, type QuoteStatus } from "@/lib/supply";
import { needFor, quotesForNeed, suppliersFor } from "@/lib/supply-data";
import { poByQuote, supplierRatings } from "@/lib/procurement-data";
import { SERVICE_CATEGORIES, GEAR_CATEGORIES } from "@/lib/talent";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Need | ${BRAND.name}` };

const CATS: Record<string, string> = { ...GEAR_CATEGORIES, ...SERVICE_CATEGORIES };

export default async function Need({ params }: PageProps<"/dashboard/needs/[id]">) {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login?next=/dashboard/needs");
  const need = await needFor(ctx.club.id, (await params).id);
  if (!need) notFound();
  const [quotes, suppliers] = await Promise.all([quotesForNeed(need.id), need.status === "open" ? suppliersFor(need) : Promise.resolve([])]);
  const [pos, ratings] = await Promise.all([poByQuote(quotes.map((x) => x.q.id)), supplierRatings(suppliers.map((l) => l.sellerId))]);
  const full = quotes.length >= MAX_REQUESTS_PER_NEED;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <PageHead title={need.title} crumbs={[["Suppliers and quotes", "/dashboard/needs"], [need.title]]}
        sub={`${needLabel(need.kind)} · ${NEED_STATUS[need.status as NeedStatus]}${need.budgetMinor ? ` · budget ${formatMoney(need.budgetMinor, need.currency)}` : ""}${need.neededBy ? ` · needed by ${need.neededBy}` : ""}`}
        actions={<div className="flex flex-wrap gap-2">
          {need.status === "open" ? <><ActButton act={setNeedStatus.bind(null, need.id, "filled")}>Mark filled</ActButton><ActButton act={setNeedStatus.bind(null, need.id, "closed")} confirm="Close this need? Requests still waiting for a price are withdrawn.">Close</ActButton></>
            : <ActButton act={setNeedStatus.bind(null, need.id, "open")}>Reopen</ActButton>}
          {need.status === "open" && <ActButton act={setNeedOnBoard.bind(null, need.id, !need.onBoard)}>{need.onBoard ? "Hide from demand board" : "Show on demand board"}</ActButton>}</div>} />
      <p className="mb-6 max-w-3xl whitespace-pre-line text-sm text-black/75">{need.detail}</p>

      <section aria-labelledby="q-h" className="mb-8">
        <h2 id="q-h" className="mb-3 text-lg font-semibold">Prices from suppliers</h2>
        {!quotes.length ? <Empty title="No suppliers asked yet" body={need.status === "open" ? "Ask suppliers from the list below." : "Reopen the need to ask suppliers."} /> : (
          <ul className="grid gap-3">{quotes.map(({ q, listingTitle, contactEmail, supplierEmail }) => {
            const expired = q.status === "quoted" && q.validUntil != null && q.validUntil < today;
            return (
              <li key={q.id} className="rounded-lg border border-black/10 bg-white p-4 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold">{listingTitle ?? "Supplier"}</span>
                  <span className="text-black/60">{expired ? "Price expired" : QUOTE_STATUS[q.status as QuoteStatus]}</span>
                </div>
                {q.priceMinor != null && q.currency && <p className="mt-1 text-xl font-semibold tabular-nums">{formatMoney(q.priceMinor, q.currency)} <span className="text-sm font-normal text-black/55">valid until {q.validUntil}</span></p>}
                {q.note && <p className="mt-1 whitespace-pre-line text-black/75">{q.note}</p>}
                {q.status === "accepted" && (pos.get(q.id) ? <p className="mt-2"><Link href={`/po/${pos.get(q.id)}`} className="font-semibold underline">Open the purchase order</Link> to pay, track delivery and confirm receipt.</p>
                  : <p className="mt-2">Agree payment and delivery with the supplier: <a className="font-semibold underline" href={`mailto:${contactEmail ?? supplierEmail}?subject=${encodeURIComponent(need.title)}`}>{contactEmail ?? supplierEmail}</a></p>)}
                <div className="mt-3 flex flex-wrap gap-2">
                  {q.status === "quoted" && !expired && <ActButton act={decideQuote.bind(null, q.id, "accept")} className={btnLime}>Accept price</ActButton>}
                  {q.status === "quoted" && <ActButton act={decideQuote.bind(null, q.id, "reject")}>Not this one</ActButton>}
                  {(q.status === "sent" || q.status === "quoted") && <ActButton act={decideQuote.bind(null, q.id, "withdraw")}>Withdraw request</ActButton>}
                </div>
              </li>);
          })}</ul>)}
      </section>

      {need.status === "open" && (
        <section aria-labelledby="s-h">
          <h2 id="s-h" className="mb-1 text-lg font-semibold">Suppliers who can help</h2>
          <p className="mb-3 text-sm text-black/60">Active marketplace listings in matching categories{need.country ? `, ${need.country} first` : ""}. You can ask up to {MAX_REQUESTS_PER_NEED} suppliers per need.</p>
          {full ? <Empty title={`You've asked ${MAX_REQUESTS_PER_NEED} suppliers`} body="Wait for their prices, or withdraw a request to ask someone else." />
            : !suppliers.length ? <Empty title="No matching suppliers yet" body="Nobody lists this kind of service or gear yet. Search the whole marketplace, or come back later." action={<Link href="/market?tab=services" className="text-sm underline">Open the marketplace</Link>} /> : (
            <ul className="grid gap-3 md:grid-cols-2">{suppliers.map((l) => (
              <li key={l.id}><Panel>
                <p className="text-xs text-black/55">{CATS[l.category] ?? l.category}{l.city || l.country ? ` · ${[l.city, l.country].filter(Boolean).join(", ")}` : ""}</p>
                <Link href={`/market/${l.id}`} className="font-semibold hover:underline">{l.title}</Link>
                {ratings.get(l.sellerId) && <p className="text-xs">Rated {ratings.get(l.sellerId)!.avg} of 5 by {ratings.get(l.sellerId)!.count} club{ratings.get(l.sellerId)!.count === 1 ? "" : "s"} after confirmed orders</p>}
                <p className="text-sm">{listingPrice(l)}{l.clubDiscountPct ? <> · <b>{l.clubDiscountPct}% off for clubs</b>{l.priceMinor ? ` (${formatMoney(discountedMinor(l.priceMinor, l.clubDiscountPct), l.currency)})` : ""}</> : null}</p>
                <div className="mt-3"><AskQuoteForm action={requestQuote.bind(null, need.id, l.id)} /></div>
              </Panel></li>))}</ul>)}
        </section>)}
    </>
  );
}
