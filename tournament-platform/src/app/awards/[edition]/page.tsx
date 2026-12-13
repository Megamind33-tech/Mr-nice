import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { EditionFront } from "@/components/awards/edition";
import { AW } from "@/components/awards/ui";
import { getUser } from "@/lib/auth";
import { editionBySlug } from "@/lib/awards-server";
import { BRAND } from "@/lib/brand";

export default function EditionPage({ params }: PageProps<"/awards/[edition]">) {
  return <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16" style={{ color: AW.sage }}>Loading...</p>}><View params={params} /></Suspense>;
}
async function View({ params }: { params: Promise<{ edition: string }> }) {
  await connection();
  const e = await editionBySlug((await params).edition);
  if (!e) notFound();
  return <><title>{`${e.name} | ${BRAND.name}`}</title><EditionFront e={e} signedIn={!!(await getUser())} /></>;
}
