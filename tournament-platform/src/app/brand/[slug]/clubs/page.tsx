import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Discover } from "@/components/workspace/discover";
import { brandFor } from "@/lib/brand-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Find clubs | ${BRAND.name}` };

export default async function FindClubs({ params, searchParams }: PageProps<"/brand/[slug]/clubs">) {
  await connection(); // per-request data
  const { slug } = await params;
  const ctx = await brandFor(slug);
  if (!ctx) notFound();
  return <Discover slug={slug} brandId={ctx.brand.id} type="clubs" search={await searchParams} />;
}
