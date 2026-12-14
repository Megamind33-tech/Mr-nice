import { Suspense } from "react";
import { ShellSkeleton } from "@/components/workspace/ui";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { WorkspaceShell } from "@/components/workspace/shell";
import { ClubShell } from "@/components/workspace/club-shell";
import { clubForUser } from "@/lib/club-studio";
import { ALL_AREAS, seatLabel } from "@/lib/club-access";
import { PlayerShell } from "@/components/workspace/player-shell";
import { myPlayer } from "@/lib/player-studio";
import type { NavItem } from "@/components/workspace/frame";
import { getUser } from "@/lib/auth";
import { myWorkspaces, receivedOffers } from "@/lib/brand-data";

/** The club's or player's side of sponsorship: offers received from brands. */
export default function OffersLayout({ children }: LayoutProps<"/offers">) {
  return <Suspense fallback={<ShellSkeleton />}><Shell>{children}</Shell></Suspense>;
}

async function Shell({ children }: { children: React.ReactNode }) {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/offers");
  const club = await clubForUser(user.id);
  if (club) return <ClubShell seat={{ club: club.club, areas: ALL_AREAS, label: seatLabel([club.role]) }}>{children}</ClubShell>; // clubs answer offers inside their studio
  const player = await myPlayer(user.id);
  if (player) return <PlayerShell player={{ id: player.p.id, name: player.p.name }}>{children}</PlayerShell>;
  const [spaces, offers] = await Promise.all([myWorkspaces(user.id), receivedOffers(user.id)]);
  const current = spaces.find((s) => s.kind === "club") ?? spaces.find((s) => s.kind === "player") ?? spaces.find((s) => s.kind === "org") ?? spaces[spaces.length - 1];
  const waiting = offers.filter((o) => o.o.status === "sent" && o.o.origin === "brand").length;
  const home: NavItem[] = [
    ...(spaces.some((s) => s.kind === "club") ? [{ href: "/dashboard", label: "Club dashboard", icon: "building" as const }] : []),
    ...(spaces.some((s) => s.kind === "player") ? [{ href: "/me", label: "My player profile", icon: "user" as const }] : []),
    ...spaces.filter((s) => s.kind === "org").map((s) => ({ href: s.href, label: s.name, icon: "trophy" as const })),
    { href: "/feed", label: "Feed", icon: "home" },
  ];
  return (
    <WorkspaceShell current={current} nav={[
      { items: home },
      { label: "Sponsorship", items: [{ href: "/offers", label: "Offers and applications", icon: "inbox", badge: waiting, exact: true }, { href: "/offers/brands", label: "Find sponsors", icon: "compass" }, { href: "/offers/packages", label: "Packages", icon: "layers" }] },
    ]}>{children}</WorkspaceShell>
  );
}
