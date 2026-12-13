import { Suspense } from "react";
import { ShellSkeleton } from "@/components/workspace/ui";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { WorkspaceShell } from "@/components/workspace/shell";
import { brandFor, brandStats } from "@/lib/brand-data";
import { waitingApplications } from "@/lib/sponsorship-data";

export default function BrandLayout({ children, params }: LayoutProps<"/brand/[slug]">) {
  return <Suspense fallback={<ShellSkeleton />}><Shell params={params}>{children}</Shell></Suspense>;
}

async function Shell({ params, children }: { params: Promise<{ slug: string }>; children: React.ReactNode }) {
  await connection();
  const { slug } = await params;
  const ctx = await brandFor(slug);
  if (!ctx) notFound();
  const [stats, applications] = await Promise.all([brandStats(ctx.brand.id), waitingApplications(ctx.brand.id)]);
  const b = `/brand/${slug}`;
  return (
    <WorkspaceShell current={{ kind: "brand", name: ctx.brand.name, href: b, sub: "Sponsor" }} nav={[
      { items: [{ href: b, label: "Overview", icon: "dashboard", exact: true }] },
      { label: "Find talent", items: [
        { href: `${b}/clubs`, label: "Clubs", icon: "building" },
        { href: `${b}/players`, label: "Players", icon: "user" },
        { href: `${b}/events`, label: "Tournaments and competitions", icon: "trophy" },
        { href: `${b}/shortlist`, label: "Shortlist", icon: "star", badge: stats.shortlist },
      ] },
      { label: "Deals", items: [{ href: `${b}/offers`, label: "Offers", icon: "offers", badge: stats.sent }, { href: `${b}/offers?status=applications`, label: "Applications", icon: "inbox", badge: applications }, { href: `${b}/commitments`, label: "Commitments", icon: "coins" }, { href: `${b}/campaigns`, label: "Ad campaigns", icon: "report" }, { href: `${b}/report`, label: "Results", icon: "growth" }] },
      { label: "Brand", items: [{ href: `${b}/partnership`, label: "Verification and partnership", icon: "shield" }, { href: `${b}/settings`, label: "Profile and team", icon: "settings" }] },
    ]}>{children}</WorkspaceShell>
  );
}
