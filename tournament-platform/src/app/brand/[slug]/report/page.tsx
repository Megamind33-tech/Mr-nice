import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { MoneyTable, RangeForm } from "@/components/reports/money-table";
import { PageHead, Panel } from "@/components/workspace/ui";
import { campaignFigures } from "@/lib/ads";
import { brandFor } from "@/lib/brand-data";
import { BRAND } from "@/lib/brand";
import { parseRange } from "@/lib/reports";
import { brandSpendAndReach } from "@/lib/reports-data";

export const metadata: Metadata = { title: `Results | ${BRAND.name}` };

export default async function BrandReport({ params, searchParams }: PageProps<"/brand/[slug]/report">) {
  await connection();
  const { slug } = await params;
  const ctx = await brandFor(slug);
  if (!ctx) notFound();
  const r = parseRange((await searchParams).from, (await searchParams).to);
  const { lines, placements } = await brandSpendAndReach(ctx.brand.id, r.start, r.endExclusive);
  const f = campaignFigures(placements);
  const figs: [string, number, string][] = [
    ["Measured visits", f.measuredClicks, "Counted by GSN through clubs' tracked links, all campaigns."],
    ["Estimated reach", f.estimatedReach, "Clubs' GSN subscribers when they approved. An estimate."],
    ["Publications verified", f.verified, `Of ${f.published} published and ${f.invited} clubs invited.`],
  ];
  return (
    <>
      <PageHead title="Results" sub="What you paid through GSN and what your campaigns measured. Each figure says how GSN knows it. Money and visits are shown side by side, not divided into a cost per visit, because GSN does not know which payment bought which visit." />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">{figs.map(([k, v, note]) => (
        <Panel key={k} title={k}><p className="text-3xl font-semibold tabular-nums">{v.toLocaleString("en")}</p><p className="mt-1 text-xs text-black/60">{note}</p></Panel>))}</div>
      <RangeForm action={`/brand/${slug}/report`} from={r.from} to={r.to} />
      <Panel title={`Paid through GSN, ${r.from} to ${r.to}`} pad={false}><MoneyTable lines={lines} emptyText="No confirmed payments from your business in this period." /></Panel>
    </>
  );
}
