import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { OfferView } from "@/components/workspace/offer-view";
import { PageHead } from "@/components/workspace/ui";
import { offerFor } from "@/lib/brand-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Offer | ${BRAND.name}` };

export default async function BrandOffer({ params }: PageProps<"/brand/[slug]/offers/[id]">) {
  await connection(); // per-request data
  const { slug, id } = await params;
  const ctx = await offerFor(id);
  if (!ctx || ctx.side !== "brand" || ctx.offer.brandSlug !== slug) notFound();
  return (<><PageHead title={ctx.offer.o.title} crumbs={[["Offers", `/brand/${slug}/offers`], [ctx.offer.clubName ?? ctx.offer.eventName ?? ctx.offer.playerName ?? "Offer"]]} /><OfferView ctx={ctx} /></>);
}
