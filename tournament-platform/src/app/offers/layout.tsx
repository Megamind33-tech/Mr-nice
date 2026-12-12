import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { WorkspaceShell } from "@/components/workspace/shell";
import type { NavItem } from "@/components/workspace/frame";
import { getUser } from "@/lib/auth";
import { myWorkspaces, receivedOffers } from "@/lib/brand-data";

/** The club's or player's side of sponsorship: offers received from brands. */
export default function OffersLayout({ children }: LayoutProps<"/offers">) {
  return <Suspense fallback={<div className="min-h-screen bg-[#f5f6f1]" />}><Shell>{children}</Shell></Suspense>;
}

async function Shell({ children }: { children: React.ReactNode }) {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/offers");
  const [spaces, offers] = await Promise.all([myWorkspaces(user.id), receivedOffers(user.id)]);
  const current = spaces.find((s) => s.kind === "club") ?? spaces.find((s) => s.kind === "player") ?? spaces[spaces.length - 1];
  const waiting = offers.filter((o) => o.o.status === "sent").length;
  const home: NavItem[] = [
    ...(spaces.some((s) => s.kind === "club") ? [{ href: "/dashboard", label: "Club dashboard", icon: "building" as const }] : []),
    ...(spaces.some((s) => s.kind === "player") ? [{ href: "/me", label: "My player profile", icon: "user" as const }] : []),
    { href: "/feed", label: "Feed", icon: "home" },
  ];
  return (
    <WorkspaceShell current={current} nav={[
      { items: home },
      { label: "Sponsorship", items: [{ href: "/offers", label: "Offers received", icon: "inbox", badge: waiting }] },
    ]}>{children}</WorkspaceShell>
  );
}
