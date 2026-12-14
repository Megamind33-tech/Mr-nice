import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ClubShell } from "@/components/club-site/shell";
import { SiteShell } from "@/components/club-site/site-shell";
import { loadSiteClub } from "@/lib/site-club";

export default function ClubLayout({ children, params }: LayoutProps<"/clubs/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" aria-busy="true" />}>
      <Shell params={params}>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ params, children }: { params: Promise<{ slug: string }>; children: React.ReactNode }) {
  await connection(); // per-request data
  const { slug } = await params;
  const club = await loadSiteClub(slug);
  if (!club) notFound();
  return club.doc ? <SiteShell club={club} doc={club.doc}>{children}</SiteShell> : <ClubShell club={club} skin={club.skinId}>{children}</ClubShell>;
}
