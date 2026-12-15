import { studioCounts, type ClubSeat } from "@/lib/club-studio";
import { areaForPath, type ClubArea } from "@/lib/club-access";
import type { NavGroup } from "./frame";
import { WorkspaceShell } from "./shell";

type Club = { id: string; name: string; slug: string };

export function clubNav(club: Club, c: Awaited<ReturnType<typeof studioCounts>>): NavGroup[] {
  const d = "/dashboard", s = "/dashboard/site";
  return [
    { items: [{ href: d, label: "Overview", icon: "dashboard", exact: true }] },
    { label: "Team", items: [
      { href: `${d}/squad`, label: "Squad", icon: "users", badge: c.needConsent },
      { href: `${d}/recruitment`, label: "Recruitment", icon: "scout" },
      { href: `${d}/development`, label: "Player development", icon: "growth" },
      { href: `${d}/analysis`, label: "Match analysis", icon: "scout" },
      { href: `${d}/results`, label: "Results", icon: "trophy" },
      { href: `${d}/competitions`, label: "Leagues and cups", icon: "calendar" },
      { href: `${s}/live`, label: "Match day live", icon: "radio" },
    ] },
    { label: "Media", items: [
      { href: `${d}/videos`, label: "Videos and clips", icon: "video" },
      { href: `${s}/builder`, label: "Website builder", icon: "globe" },
      { href: `${s}/news`, label: "News", icon: "news" },
      { href: `${s}/events`, label: "Events", icon: "calendar" },
      { href: `${d}/graphics`, label: "Graphics studio", icon: "layers" },
    ] },
    { label: "Money", items: [
      { href: `${s}/orders`, label: "Orders", icon: "receipt", badge: c.orders },
      { href: `${s}/shop`, label: "Shop", icon: "shop" },
      { href: `${d}/kit`, label: "Jerseys", icon: "shirt", badge: c.kitReady },
      { href: `${d}/needs`, label: "Suppliers and quotes", icon: "report", badge: c.quotes },
      { href: `${d}/purchase-orders`, label: "Purchase orders", icon: "receipt" },
      { href: `${d}/shop-codes`, label: "Codes and referrals", icon: "ticket" },
      { href: `${d}/ads`, label: "Ad campaigns", icon: "report" },
      { href: `${d}/tickets`, label: "Tickets and designs", icon: "ticket" },
      { href: "/gate", label: "Check tickets", icon: "approvals" },
      { href: `${s}/giving`, label: "Donations", icon: "heart" },
      { href: `${d}/earnings`, label: "Earnings", icon: "wallet" },
      { href: `${d}/commercial`, label: "Commercial report", icon: "report" },
      { href: `${d}/payouts`, label: "Payouts", icon: "wallet" },
      { href: `${d}/bonuses`, label: "Player bonuses", icon: "coins" },
      { href: `${d}/members`, label: "The Stand: members", icon: "users" },
    ] },
    { label: "Partners", items: [
      { href: `${d}/opportunities`, label: "Opportunities", icon: "inbox" },
      { href: "/offers", label: "Sponsorship offers", icon: "handshake", badge: c.offers, exact: true },
      { href: "/offers/brands", label: "Find sponsors", icon: "compass" },
      { href: "/offers/packages", label: "Sponsorship packages", icon: "layers" },
      { href: `${s}/sponsors`, label: "Sponsor logos", icon: "coins" },
      { href: `${d}/transfers`, label: "Transfers", icon: "transfer", badge: c.transfers },
      { href: `${d}/enquiries`, label: "Transfer enquiries", icon: "message", badge: c.enquiries },
      { href: `${d}/agents`, label: "Agents and scouts", icon: "scout", badge: c.agentRequests },
    ] },
    { label: "Club", items: [
      { href: `${s}/branding`, label: "Website and branding", icon: "globe" },
      { href: `${s}/domain`, label: "Domain", icon: "external" },
      { href: `${s}/newsletter`, label: "Newsletter", icon: "mail" },
      { href: `${d}/staff`, label: "Staff", icon: "shield" },
      { href: "/billing", label: "Plan and billing", icon: "star" },
      { href: `/clubs/${club.slug}`, label: "View my website", icon: "external", newTab: true },
    ] },
  ];
}

/**
 * The menu one seat sees: only links into areas the seat holds. Staff never see links that would take them into
 * money, partner or settings pages, or out to other workspaces. The public website link is open to everyone.
 */
export function seatNav(nav: NavGroup[], areas: readonly ClubArea[], slug: string): NavGroup[] {
  const open = (href: string) => href === `/clubs/${slug}` || (() => { const a = areaForPath(href); return a === "overview" || areas.includes(a); })();
  return nav.map((g) => ({ ...g, items: g.items.filter((i) => open(i.href)) })).filter((g) => g.items.length);
}

export async function ClubShell({ seat, children }: { seat: Pick<ClubSeat, "club" | "areas" | "label">; children: React.ReactNode }) {
  const { club } = seat;
  const counts = await studioCounts(club.id);
  return <WorkspaceShell current={{ kind: "club", name: club.name, href: "/dashboard", sub: seat.label === "Owner" || seat.label === "Admin" ? "Club" : `Club · ${seat.label}` }} nav={seatNav(clubNav(club, counts), seat.areas, club.slug)}>{children}</WorkspaceShell>;
}
