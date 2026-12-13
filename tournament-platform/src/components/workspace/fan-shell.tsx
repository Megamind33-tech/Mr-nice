import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { unreadCount } from "@/lib/notify";
import type { NavGroup } from "./frame";
import { logout } from "@/app/actions/auth";
import { MkLogo } from "@/components/marketing";
import { MediaFrame } from "@/components/fan/media-frame";
import { myWorkspaces } from "@/lib/brand-data";
import { ShellSkeleton } from "./ui";

export function fanNav(unread: number): NavGroup[] {
  return [
    { items: [{ href: "/me", label: "Home", icon: "home", exact: true }, { href: "/notifications", label: "Notifications", icon: "inbox", badge: unread }] },
    { label: "Watch", items: [
      { href: "/feed", label: "Clips feed", icon: "video" },
      { href: "/live", label: "Live matches", icon: "radio" },
      { href: "/subscriptions", label: "Videos from my clubs", icon: "compass" },
      { href: "/me/liked", label: "Liked clips", icon: "heart" },
    ] },
    { label: "Me", items: [
      { href: "/me/wallet", label: "GSN Wallet", icon: "coins" },
      { href: "/me/memberships", label: "My memberships", icon: "idcard" },
      { href: "/me/following", label: "Following", icon: "star" },
      { href: "/me/tickets", label: "My tickets", icon: "ticket" },
      { href: "/me/orders", label: "Club tickets and orders", icon: "receipt" },
      { href: "/me/experiences", label: "Player bookings", icon: "star" },
      { href: "/me/listings", label: "My listings", icon: "store" },
      { href: "/me/purchases", label: "Marketplace orders", icon: "receipt" },
      { href: "/me/payouts", label: "Payouts", icon: "wallet" },
      { href: "/me/work", label: "Work for players", icon: "briefcase" },
      { href: "/me/quotes", label: "Quote requests", icon: "inbox" },
      { href: "/me/purchase-orders", label: "Orders to supply", icon: "receipt" },
      { href: "/billing", label: "Plans and billing", icon: "wallet" },
    ] },
  ];
}

/** The fan's home: a media app frame (see MediaFrame). Any signed-in person has one. */
export function FanLayout({ next, children }: { next: string; children: React.ReactNode }) {
  return <Suspense fallback={<ShellSkeleton />}><Fan next={next}>{children}</Fan></Suspense>;
}

async function Fan({ next, children }: { next: string; children: React.ReactNode }) {
  await connection();
  const user = await getUser();
  if (!user) redirect(`/login?next=${next}`);
  const [unread, spaces] = await Promise.all([unreadCount(user.id), myWorkspaces(user.id)]);
  return <MediaFrame logo={<MkLogo className="text-lg" />} email={user.email} unread={unread} spaces={spaces} logout={logout}>{children}</MediaFrame>;
}
