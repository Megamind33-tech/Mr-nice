import { Suspense } from "react";
import { ShellSkeleton } from "@/components/workspace/ui";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { WorkspaceShell } from "@/components/workspace/shell";
import { brandFor, brandStats } from "@/lib/brand-data";

export default function BrandLayout({ children, params }: LayoutProps<"/brand/[slug]">) {
  return <Suspense fallback={<ShellSkeleton />}><Shell params={params}>{children}</Shell></Suspense>;
}

async function Shell({ params, children }: { params: Promise<{ slug: string }>; children: React.ReactNode }) {
  await connection();
  const { slug } = await params;
  const ctx = await brandFor(slug);
  if (!ctx) notFound();
  const stats = await brandStats(ctx.brand.id);
  const b = `/brand/${slug}`;
  return (
    <WorkspaceShell current={{ kind: "brand", name: ctx.brand.name, href: b, sub: "Sponsor" }} nav={[
      { items: [{ href: b, label: "Overview", icon: "dashboard", exact: true }] },
      { label: "Find talent", items: [
        { href: `${b}/clubs`, label: "Clubs", icon: "building" },
        { href: `${b}/players`, label: "Players", icon: "user" },
        { href: `${b}/shortlist`, label: "Shortlist", icon: "star", badge: stats.shortlist },
      ] },
      { label: "Deals", items: [{ href: `${b}/offers`, label: "Offers", icon: "offers", badge: stats.sent }] },
      { label: "Brand", items: [{ href: `${b}/settings`, label: "Profile and team", icon: "settings" }] },
    ]}>{children}</WorkspaceShell>
  );
}
