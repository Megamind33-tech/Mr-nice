import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { unreadCount } from "@/lib/notify";
import type { NavGroup } from "./frame";
import { WorkspaceShell } from "./shell";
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
      { href: "/me/following", label: "Following", icon: "star" },
      { href: "/me/orders", label: "Tickets and orders", icon: "ticket" },
      { href: "/me/listings", label: "My listings", icon: "store" },
      { href: "/billing", label: "Plans and billing", icon: "wallet" },
    ] },
  ];
}

/** The fan's home workspace. Any signed-in person has one. */
export function FanLayout({ next, children }: { next: string; children: React.ReactNode }) {
  return <Suspense fallback={<ShellSkeleton />}><Fan next={next}>{children}</Fan></Suspense>;
}

async function Fan({ next, children }: { next: string; children: React.ReactNode }) {
  await connection();
  const user = await getUser();
  if (!user) redirect(`/login?next=${next}`);
  return <WorkspaceShell current={{ kind: "fan", name: "My home", href: "/me", sub: "Fan" }} nav={fanNav(await unreadCount(user.id))}>{children}</WorkspaceShell>;
}
