import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { OfferView } from "@/components/workspace/offer-view";
import { PageHead } from "@/components/workspace/ui";
import { offerFor } from "@/lib/brand-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Sponsorship offer | ${BRAND.name}` };

export default async function ReceivedOffer({ params }: PageProps<"/offers/[id]">) {
  await connection(); // per-request data
  const { id } = await params;
  const ctx = await offerFor(id);
  if (!ctx || ctx.side !== "recipient") notFound();
  return (<><PageHead title={ctx.offer.o.title} sub={`From ${ctx.offer.brandName}`} crumbs={[["Offers received", "/offers"], [ctx.offer.brandName]]} /><OfferView ctx={ctx} /></>);
}
