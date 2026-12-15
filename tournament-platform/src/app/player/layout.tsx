import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { PlayerShell } from "@/components/workspace/player-shell";
import { ShellSkeleton } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { myPlayer } from "@/lib/player-studio";

/** The player studio: for people who have claimed their player profile. */
export default function PlayerLayout({ children }: LayoutProps<"/player">) {
  return <Suspense fallback={<ShellSkeleton />}><Studio>{children}</Studio></Suspense>;
}

async function Studio({ children }: { children: React.ReactNode }) {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/player");
  const me = await myPlayer(user.id);
  if (!me) redirect("/join/player"); // not a player yet: anyone can create a profile, no invite needed
  return <PlayerShell player={{ id: me.p.id, name: me.p.name }}>{children}</PlayerShell>;
}
