import { Suspense } from "react";
import { ShellSkeleton } from "@/components/workspace/ui";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { ClubShell } from "@/components/workspace/club-shell";
import { getUser } from "@/lib/auth";
import { clubForTreasurer, clubForUser } from "@/lib/club-studio";
import { getMyOrgs } from "@/lib/org-data";

/** The club studio: every /dashboard page runs inside the club workspace. */
export default function ClubStudioLayout({ children }: LayoutProps<"/dashboard">) {
  return <Suspense fallback={<ShellSkeleton />}><Studio>{children}</Studio></Suspense>;
}

async function Studio({ children }: { children: React.ReactNode }) {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/dashboard");
  const ctx = await clubForUser(user.id);
  if (!ctx && await clubForTreasurer(user.id)) redirect("/treasury");
  if (!ctx) redirect((await getMyOrgs(user.id)).length ? "/org" : "/me"); // organiser, player and fan accounts have no club
  return <ClubShell club={ctx.club}>{children}</ClubShell>;
}
