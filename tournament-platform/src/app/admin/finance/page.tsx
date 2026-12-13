import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { PageHead, Panel } from "@/components/workspace/ui";
import { requireAdmin } from "@/lib/admin";
import { parseRange } from "@/lib/reports";
import { MoneyTable, RangeForm } from "@/components/reports/money-table";
import { moneySummary } from "@/lib/reports-data";

export const metadata: Metadata = { title: "Financial report | Admin", robots: { index: false } };

export default function Finance({ searchParams }: PageProps<"/admin/finance">) {
  return <Suspense fallback={<p className="py-16 text-black/60">Loading...</p>}><Body searchParams={searchParams} /></Suspense>;
}

async function Body({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  if (!(await requireAdmin())) return null;
  const sp = await searchParams;
  const r = parseRange(sp.from, sp.to);
  const lines = await moneySummary(r);
  return (
    <>
      <PageHead title="Financial report" sub="Payments a provider confirmed in the period, by what they were for. Currencies are never added together. A refund reduces what GSN kept and what others got in proportion; the provider fee is not returned. Payments recorded as made outside GSN are not here." />
      <RangeForm action="/admin/finance" from={r.from} to={r.to} extra={<a href={`/admin/finance/export?from=${r.from}&to=${r.to}`} className="h-10 border border-black/30 px-4 leading-10 font-semibold">Download CSV</a>} />
      <Panel title={`${r.from} to ${r.to}`} pad={false}><MoneyTable lines={lines} emptyText="No confirmed payments in this period." /></Panel>
    </>
  );
}
