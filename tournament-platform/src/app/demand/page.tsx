import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SiteHeader } from "@/components/site-header";
import { demandBoard } from "@/lib/demand-data";
import { formatMoney } from "@/lib/billing/rules";
import { needLabel } from "@/lib/supply";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `What clubs need | ${BRAND.name}`, description: "Open needs from clubs and academies on GSN, totalled by kind and country, for suppliers to price." };

export default function Demand() {
  return (
    <div className="min-h-screen bg-[#f5f6f1] text-black"><SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-10">
        <h1 className="mk-h text-5xl md:text-6xl">What clubs need</h1>
        <p className="mt-2 max-w-3xl text-black/65">Open needs posted by clubs and academies on GSN, added up by kind and country. Club names are never shown here. Suppliers with a matching listing can price every club in a line at once; each club still decides for itself.</p>
        <Suspense fallback={<p className="mt-8 text-black/60">Loading...</p>}><Board /></Suspense>
      </main>
    </div>
  );
}

async function Board() {
  await connection();
  const groups = await demandBoard();
  if (!groups.length) return <p className="mt-8 text-black/60">No open needs on the board right now.</p>;
  return (
    <div className="mt-8 overflow-x-auto border border-black/10 bg-white">
      <table className="w-full min-w-[560px] text-sm">
        <thead><tr className="border-b border-black/10 text-left text-black/55"><th className="px-4 py-2 font-normal">Need</th><th className="px-4 py-2 font-normal">Country</th><th className="px-4 py-2 text-right font-normal">Clubs</th><th className="px-4 py-2 font-normal">Stated budgets</th><th className="px-4 py-2 font-normal">Earliest date</th></tr></thead>
        <tbody>{groups.map((g) => (
          <tr key={`${g.kind}|${g.country}`} className="border-b border-black/5 last:border-0">
            <td className="px-4 py-2.5"><Link href={`/demand/${g.kind}?country=${encodeURIComponent(g.country)}`} className="font-semibold underline">{needLabel(g.kind)}</Link></td>
            <td className="px-4 py-2.5">{g.country}</td>
            <td className="px-4 py-2.5 text-right tabular-nums">{g.clubs}{g.needs > g.clubs ? <span className="text-black/50"> ({g.needs} needs)</span> : null}</td>
            <td className="px-4 py-2.5 tabular-nums">{Object.entries(g.budgets).map(([c, n]) => formatMoney(n, c)).join(" + ") || <span className="text-black/45">not stated</span>}</td>
            <td className="px-4 py-2.5">{g.earliest ?? <span className="text-black/45">flexible</span>}</td>
          </tr>))}</tbody>
      </table>
    </div>
  );
}
