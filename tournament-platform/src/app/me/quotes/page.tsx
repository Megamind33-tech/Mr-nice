import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { declineQuote, sendQuote } from "@/app/actions/supply";
import { ActButton } from "@/components/workspace/forms";
import { QuoteForm } from "@/components/workspace/supply-forms";
import { Empty, PageHead } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { formatMoney } from "@/lib/billing/rules";
import { needLabel, QUOTE_STATUS, type QuoteStatus } from "@/lib/supply";
import { requestsForSupplier } from "@/lib/supply-data";
import { poByQuote } from "@/lib/procurement-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Quote requests | ${BRAND.name}` };

export default async function Quotes() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/me/quotes");
  const rows = await requestsForSupplier(user.id);
  const pos = await poByQuote(rows.map((r) => r.q.id));
  return (
    <>
      <PageHead title="Quote requests" sub="Clubs asking you for a price, from your marketplace listings. Send a total price and what it includes. Payment and delivery are agreed with the club directly." />
      {!rows.length ? <Empty title="No quote requests yet" body="Clubs can ask you for a price once you list a service or gear in the marketplace." action={<Link href="/market/new" className="text-sm underline">List something</Link>} /> : (
        <ul className="grid gap-4">{rows.map(({ q, need, clubName, clubSlug, listingTitle, requesterEmail }) => (
          <li key={q.id} className="rounded-lg border border-black/10 bg-white p-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p><Link href={`/clubs/${clubSlug}`} className="font-semibold hover:underline">{clubName}</Link> <span className="text-black/60">· {needLabel(need.kind)}{listingTitle ? ` · via "${listingTitle}"` : ""}</span></p>
              <span className="text-black/60">{QUOTE_STATUS[q.status as QuoteStatus]}</span>
            </div>
            <p className="mt-1 font-semibold">{need.title}</p>
            <p className="mt-1 whitespace-pre-line text-black/75">{need.detail}</p>
            <p className="mt-1 text-black/60">{[need.budgetMinor ? `Budget ${formatMoney(need.budgetMinor, need.currency)}` : null, need.neededBy ? `needed by ${need.neededBy}` : null, [need.city, need.country].filter(Boolean).join(", ") || null].filter(Boolean).join(" · ")}</p>
            {q.message && <p className="mt-2 border-l-2 border-black/15 pl-3 text-black/75">{q.message}</p>}
            {q.priceMinor != null && q.currency && <p className="mt-2">Your price: <b>{formatMoney(q.priceMinor, q.currency)}</b>, valid until {q.validUntil}</p>}
            {q.status === "accepted" && pos.get(q.id) && <p className="mt-2">The club accepted. <Link href={`/po/${pos.get(q.id)}`} className="font-semibold underline">Open the purchase order</Link></p>}
            {q.status === "accepted" && !pos.get(q.id) && requesterEmail && <p className="mt-2">The club accepted. Agree payment and delivery: <a className="font-semibold underline" href={`mailto:${requesterEmail}?subject=${encodeURIComponent(need.title)}`}>{requesterEmail}</a></p>}
            {q.status === "sent" && need.status === "open" && <div className="mt-3 border-t border-black/5 pt-3">
              <QuoteForm action={sendQuote.bind(null, q.id)} currency={need.currency} />
              <div className="mt-2"><ActButton act={declineQuote.bind(null, q.id)} confirm="Tell the club you can't quote for this?">Can&apos;t quote</ActButton></div>
            </div>}
          </li>))}</ul>)}
    </>
  );
}
