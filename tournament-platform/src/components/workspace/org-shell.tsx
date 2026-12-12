import { consoleCounts } from "@/lib/org-console";
import { ORG_KINDS } from "@/lib/org-data";
import type { NavGroup } from "./frame";
import { WorkspaceShell } from "./shell";

type Org = { id: string; name: string; slug: string; kind: string };
type Can = { results: boolean; production: boolean; officiate?: boolean };

export function orgNav(org: Org, c: Awaited<ReturnType<typeof consoleCounts>>, can: Can): NavGroup[] {
  const o = `/org/${org.slug}`;
  return [
    { items: [{ href: o, label: "Overview", icon: "dashboard", exact: true }, { href: `${o}/approvals`, label: "Approvals", icon: "approvals", badge: c.approvals }] },
    { label: "Competitions", items: [
      { href: `${o}/seasons`, label: "Seasons", icon: "calendar" },
      { href: `${o}/competitions`, label: "Leagues and cups", icon: "trophy" },
      { href: `${o}/results`, label: "Results", icon: "results", badge: can.results ? c.results : undefined },
      { href: `${o}/officials`, label: "Match officials", icon: "whistle" },
      { href: `${o}/tickets`, label: "Tickets", icon: "ticket" },
      ...(can.officiate ? [{ href: "/officiate", label: "My games to officiate", icon: "radio" as const }] : []),
    ] },
    { label: "Sponsorship", items: [
      { href: "/offers", label: "Sponsorship offers", icon: "handshake", exact: true },
      { href: "/offers/packages", label: "Sponsorship packages", icon: "layers" },
      { href: "/offers/brands", label: "Find sponsors", icon: "compass" },
    ] },
    { label: "Register", items: [
      { href: `${o}/clubs`, label: "Clubs", icon: "building", badge: c.clubs },
      { href: `${o}/players`, label: "Players", icon: "idcard", badge: c.players },
    ] },
    { label: "Organisation", items: [
      ...(can.production ? [{ href: `${o}/production`, label: "Match recording", icon: "video" as const }] : []),
      { href: `${o}/members`, label: "Officials and staff", icon: "users" },
    ] },
  ];
}

export async function OrgShell({ org, can, children }: { org: Org; can: Can; children: React.ReactNode }) {
  const counts = await consoleCounts(org.id);
  return <WorkspaceShell current={{ kind: "org", name: org.name, href: `/org/${org.slug}`, sub: ORG_KINDS[org.kind as keyof typeof ORG_KINDS] ?? "Association" }} nav={orgNav(org, counts, can)}>{children}</WorkspaceShell>;
}
