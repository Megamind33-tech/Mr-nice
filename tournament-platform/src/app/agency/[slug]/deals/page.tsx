import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TransferList } from "@/components/transfer-view";
import { Empty, PageHead } from "@/components/workspace/ui";
import { agencyFor, agencyTransfers } from "@/lib/talent-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Transfer deals | ${BRAND.name}` };

export default async function Deals({ params }: PageProps<"/agency/[slug]/deals">) {
  const { slug } = await params;
  const ctx = await agencyFor(slug);
  if (!ctx) notFound();
  const rows = await agencyTransfers(ctx.agency.id);
  return (
    <>
      <PageHead title="Transfer deals" sub="Offers clubs made for players you represent. The clubs and the player decide; you follow each step and advise your client." />
      {rows.length ? <TransferList rows={rows} /> : <Empty title="No deals yet" body="When a club makes an offer for one of your clients, it shows here." />}
    </>
  );
}
