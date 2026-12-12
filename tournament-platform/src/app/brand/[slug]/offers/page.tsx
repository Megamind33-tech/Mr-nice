import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Empty, OfferPill, PageHead, Tabs, btnLime } from "@/components/workspace/ui";
import { brandFor, brandOffers } from "@/lib/brand-data";
import { money } from "@/lib/site-data";
import { PLACEMENTS, type Placement } from "@/lib/sponsor";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Offers | ${BRAND.name}` };
const TABS: [string, string][] = [["", "All"], ["applications", "Applications"], ["sent", "Awaiting reply"], ["accepted", "Live"], ["completed", "Completed"], ["declined", "Declined"], ["withdrawn", "Withdrawn"]];

export default async function Offers({ params, searchParams }: PageProps<"/brand/[slug]/offers">) {
  await connection(); // per-request data
  const { slug } = await params;
  const ctx = await brandFor(slug);
  if (!ctx) notFound();
  const raw = (await searchParams).status;
  const status = TABS.some(([k]) => k && k === raw) ? String(raw) : "";
  const all = await brandOffers(ctx.brand.id);
  const pick = (k: string) => k === "applications" ? all.filter((r) => r.o.origin === "recipient" && r.o.status === "sent") : k ? all.filter((r) => r.o.status === k) : all;
  const rows = pick(status);
  const b = `/brand/${slug}`;
  return (
    <>
      <PageHead title="Offers" sub="Offers your brand has sent, and applications clubs and players sent to you." actions={<Link href={`${b}/clubs`} className={btnLime}>New offer</Link>} />
      <Tabs items={TABS.map(([k, label]) => ({ href: k ? `${b}/offers?status=${k}` : `${b}/offers`, label, on: k === status, count: pick(k).length }))} />
      {!rows.length ? <Empty title={status ? "No offers here" : "No offers yet"} body={status ? undefined : "Pick a club or player from Find talent and send your first offer."} /> : (
        <div className="overflow-hidden rounded-lg border border-black/10 bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-black/10 bg-[#fafbf7] text-left text-xs text-black/55"><tr>
              <th className="px-4 py-2.5 font-medium">Offer</th><th className="hidden px-4 py-2.5 font-medium md:table-cell">With</th>
              <th className="hidden px-4 py-2.5 font-medium lg:table-cell">Dates</th><th className="px-4 py-2.5 text-right font-medium">Amount</th><th className="px-4 py-2.5 font-medium">Status</th></tr></thead>
            <tbody className="divide-y divide-black/5">{rows.map(({ o, clubName, playerName, playerClub, eventName, messages }) => (
              <tr key={o.id} className="hover:bg-black/[0.015]">
                <td className="px-4 py-3"><Link href={`${b}/offers/${o.id}`} className="font-semibold hover:underline">{o.title}</Link>{o.origin === "recipient" && <span className="ml-2 rounded-full bg-[#eef0e7] px-2 py-0.5 text-[11px] font-medium">Application</span>}
                  <p className="text-xs text-black/55">{(o.placements as Placement[]).map((p) => PLACEMENTS[p]).join(", ")}{messages ? ` · ${messages} message${messages > 1 ? "s" : ""}` : ""}</p>
                  <p className="text-xs text-black/55 md:hidden">{clubName ?? eventName ?? playerName}</p></td>
                <td className="hidden px-4 py-3 md:table-cell">{clubName ?? eventName ?? <>{playerName}<span className="block text-xs text-black/50">{playerClub}</span></>}</td>
                <td className="hidden px-4 py-3 text-black/65 lg:table-cell">{o.startsOn} to {o.endsOn}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums">{money(o.amountCents, o.currency)}</td>
                <td className="px-4 py-3"><OfferPill status={o.status} /></td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
