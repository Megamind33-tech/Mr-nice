import { getDb, schema as S } from "@/db";
import { and, eq, sql } from "drizzle-orm";
import type { NavGroup } from "./frame";
import { WorkspaceShell } from "./shell";

export async function playerNav(playerId: string): Promise<NavGroup[]> {
  const db = await getDb();
  const [{ offers }] = await db.select({ offers: sql<number>`count(*)::int` }).from(S.sponsorshipOffers)
    .where(and(eq(S.sponsorshipOffers.playerId, playerId), eq(S.sponsorshipOffers.status, "sent"), eq(S.sponsorshipOffers.origin, "brand")));
  const [{ bookings }] = await db.select({ bookings: sql<number>`count(*)::int` }).from(S.experienceBookings)
    .where(and(eq(S.experienceBookings.playerId, playerId), sql`${S.experienceBookings.status} in ('requested','paid')`));
  return [
    { items: [{ href: "/player", label: "Overview", icon: "dashboard", exact: true }] },
    { label: "Find a team", items: [
      { href: "/player/find-team", label: "Find a team", icon: "compass" },
      { href: "/player/movement", label: "Player movement", icon: "transfer" },
      { href: "/player/applications", label: "My applications", icon: "inbox" },
      { href: "/player/portfolio", label: "Portfolio and invites", icon: "external" },
      { href: "/player/connections", label: "My connections", icon: "users" },
    ] },
    { label: "My channel", items: [
      { href: "/player/profile", label: "My football profile", icon: "user" },
      { href: "/player/channel", label: "Channel and links", icon: "user" },
      { href: "/player/clips", label: "Clips and stats", icon: "video" },
      { href: "/player/fans", label: "Fans", icon: "heart" },
      { href: "/player/data", label: "My game data", icon: "report" },
      { href: "/player/footage", label: "My footage", icon: "video" },
      { href: "/player/growth", label: "My growth", icon: "growth" },
      { href: "/player/agents", label: "My agent", icon: "scout" },
      { href: "/player/team", label: "My team", icon: "users" },
      { href: "/player/transfers", label: "Transfers", icon: "transfer" },
    ] },
    { label: "Money", items: [
      { href: "/offers", label: "Sponsorship offers", icon: "handshake", badge: offers, exact: true },
      { href: "/offers/brands", label: "Find sponsors", icon: "compass" },
      { href: "/offers/packages", label: "Sponsorship packages", icon: "layers" },
      { href: "/player/merch", label: "Shirts and merch", icon: "shop" },
      { href: "/player/experiences", label: "Experiences", icon: "star", badge: bookings },
      { href: "/player/earnings", label: "Earnings", icon: "wallet" }, { href: "/me/payouts?party=player", label: "Payouts", icon: "coins" }, { href: "/billing", label: "Player Pro", icon: "star" },
      { href: "/player/access-fund", label: "Access Fund", icon: "heart" },
    ] },
    { items: [
      { href: `/players/${playerId}`, label: "View my channel", icon: "external", newTab: true },
      { href: "/feed", label: "Clips feed", icon: "home" },
    ] },
  ];
}

export async function PlayerShell({ player, children }: { player: { id: string; name: string }; children: React.ReactNode }) {
  return <WorkspaceShell current={{ kind: "player", name: player.name, href: "/player", sub: "Player" }} nav={await playerNav(player.id)}>{children}</WorkspaceShell>;
}
