import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { GateScanner } from "@/components/gate-scanner";
import { getUser } from "@/lib/auth";
import { gateClubFor, gateEvents } from "@/lib/tickets-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Check tickets | ${BRAND.name}` };

export default function Gate() {
  return (
    <div className="min-h-screen bg-[#f4f5ef] text-black"><SiteHeader />
      <main className="mx-auto max-w-md px-4 py-8">
        <Suspense fallback={<p className="text-black/60">Loading...</p>}><Body /></Suspense>
      </main>
    </div>
  );
}

async function Body() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/gate");
  const club = await gateClubFor(user.id);
  if (!club) return <><h1 className="text-2xl font-bold">Check tickets</h1><p className="mt-2 text-black/65">Only a club&apos;s owner, admins and staff with the Gate, Secretary or Team manager role can check tickets. Ask your club to add you in Staff.</p></>;
  const events = await gateEvents(club.id);
  const fmt = (d: Date) => d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return (
    <>
      <h1 className="text-2xl font-bold">Check tickets</h1>
      <p className="mb-5 mt-1 text-sm text-black/60">{club.name}. Each ticket gets in once.</p>
      <GateScanner />
      <h2 className="mt-8 text-sm font-semibold">Events</h2>
      {events.length ? <ul className="mt-2 divide-y divide-black/5 rounded-lg border border-black/10 bg-white">{events.map((e) => (
        <li key={e.id} className="flex items-center gap-3 px-4 py-3 text-sm"><span className="min-w-0 flex-1"><span className="block truncate font-medium">{e.title}</span><span className="text-xs text-black/55">{fmt(e.startsAt)}</span></span>
          <span className="tabular-nums text-black/70"><b className="text-black">{e.admitted}</b> in of {e.issued}</span></li>))}</ul>
        : <p className="mt-2 text-sm text-black/60">No upcoming events. <Link href="/dashboard/site/tickets" className="underline">Add one</Link>.</p>}
    </>
  );
}
