import { Suspense } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { ShellSkeleton, PageHead, btnLime } from "@/components/workspace/ui";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { ClubShell } from "@/components/workspace/club-shell";
import { getUser } from "@/lib/auth";
import { clubForTreasurer, clubSeat } from "@/lib/club-studio";
import { CLUB_AREAS, mayOpen, ROLE_AREAS } from "@/lib/club-access";
import { gateClubFor } from "@/lib/tickets-data";
import { getMyOrgs } from "@/lib/org-data";

/**
 * The club studio: every /dashboard page runs inside the club workspace, and only in the areas the person's role
 * covers. A page outside those areas shows why, inside the studio, instead of sending them to another workspace.
 */
export default function ClubStudioLayout({ children }: LayoutProps<"/dashboard">) {
  return <Suspense fallback={<ShellSkeleton />}><Studio>{children}</Studio></Suspense>;
}

async function Studio({ children }: { children: React.ReactNode }) {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/dashboard");
  const seat = await clubSeat(user.id);
  if (!seat) {
    // People with a club duty that has its own screen go straight there.
    if (await clubForTreasurer(user.id)) redirect("/treasury");
    if (await gateClubFor(user.id)) redirect("/gate");
    redirect((await getMyOrgs(user.id)).length ? "/org" : "/me"); // organiser, player and fan accounts have no club
  }
  const path = (await headers()).get("x-gsn-path") ?? "/dashboard";
  return <ClubShell seat={seat}>{mayOpen(seat.areas, path) ? children : <OutsideRole label={seat.label} roles={seat.roles} />}</ClubShell>;
}

function OutsideRole({ label, roles }: { label: string; roles: string[] }) {
  const mine = new Set(roles.flatMap((r) => ROLE_AREAS[r] ?? []));
  return (
    <>
      <PageHead title="Not part of your role" sub={`You work in this club's studio as ${label}. This page belongs to the club's owner and admins.`} />
      <div className="max-w-xl rounded-lg border border-black/10 bg-white p-5 text-sm">
        <p className="font-semibold">What your role covers</p>
        <ul className="mt-2 list-disc pl-5 text-black/70">{[...mine].map((a) => <li key={a}>{CLUB_AREAS[a]}</li>)}</ul>
        <p className="mt-4 text-black/60">If you need more, ask the club owner or an admin to change your role on the Staff page.</p>
        <Link href="/dashboard" className={`${btnLime} mt-4`}>Back to the studio</Link>
      </div>
    </>
  );
}
