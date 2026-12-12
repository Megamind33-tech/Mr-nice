import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ShellSkeleton } from "@/components/workspace/ui";
import { WorkspaceShell } from "@/components/workspace/shell";
import type { NavGroup } from "@/components/workspace/frame";
import { agencyFor, agencyStats } from "@/lib/talent-data";
import { canRepresent, canScout } from "@/lib/talent";

export default function AgencyLayout({ children, params }: LayoutProps<"/agency/[slug]">) {
  return <Suspense fallback={<ShellSkeleton />}><Shell params={params}>{children}</Shell></Suspense>;
}

async function Shell({ params, children }: { params: Promise<{ slug: string }>; children: React.ReactNode }) {
  await connection();
  const { slug } = await params;
  const ctx = await agencyFor(slug);
  if (!ctx) notFound();
  const s = await agencyStats(ctx.agency.id);
  const b = `/agency/${slug}`, k = ctx.agency.kind;
  const nav: NavGroup[] = [
    { items: [{ href: b, label: "Overview", icon: "dashboard", exact: true }] },
    { label: "Find talent", items: [
      { href: `${b}/players`, label: "Player search", icon: "search" },
      { href: `${b}/shortlist`, label: "Shortlist", icon: "star", badge: s.shortlist },
      ...(canScout(k) ? [{ href: `${b}/reports`, label: "Scouting reports", icon: "report" as const }] : []),
    ] },
    ...(canRepresent(k) ? [{ label: "Clients", items: [
      { href: `${b}/clients`, label: "Represented players", icon: "users" as const, badge: s.pending },
      { href: `${b}/deals`, label: "Transfer deals", icon: "transfer" as const, badge: s.deals },
    ] }] : []),
    { label: "Agency", items: [{ href: `${b}/settings`, label: "Profile and team", icon: "settings" }, { href: "/transfers", label: "Transfer market", icon: "external", newTab: true }] },
  ];
  return <WorkspaceShell current={{ kind: "agency", name: ctx.agency.name, href: b, sub: k === "scout" ? "Scouting" : k === "agent" ? "Agent" : "Agent and scout" }} nav={nav}>{children}</WorkspaceShell>;
}
