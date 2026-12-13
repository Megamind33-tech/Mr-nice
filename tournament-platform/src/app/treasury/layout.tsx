import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { WorkspaceShell } from "@/components/workspace/shell";
import { ShellSkeleton } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { clubForTreasurer } from "@/lib/club-studio";

/** The treasurer's desk: the club's money only. Owners and admins can use it too. */
export default function TreasuryLayout({ children }: LayoutProps<"/treasury">) {
  return <Suspense fallback={<ShellSkeleton />}><Desk>{children}</Desk></Suspense>;
}

async function Desk({ children }: { children: React.ReactNode }) {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/treasury");
  const ctx = await clubForTreasurer(user.id);
  if (!ctx) redirect("/me");
  const nav = [{ items: [
    { href: "/treasury", label: "Money and payouts", icon: "wallet" as const, exact: true },
    { href: "/treasury/bonuses", label: "Player bonuses", icon: "coins" as const },
  ] }];
  return <WorkspaceShell current={{ kind: "club", name: ctx.club.name, href: "/treasury", sub: "Treasurer" }} nav={nav}>{children}</WorkspaceShell>;
}
