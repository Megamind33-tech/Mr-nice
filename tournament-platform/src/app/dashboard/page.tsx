import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ExternalLink, EyeOff } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { AddPlayerForm, ClubSettingsForm } from "@/components/club-forms";
import { getUser } from "@/lib/auth";
import { getClubByOwner, getSquad } from "@/lib/data";
import { removePlayer } from "@/app/actions/club";
import { ageOn } from "@/lib/slug";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Dashboard | ${BRAND.name}` };

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-[#0d0710] text-white">
      <SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-white/60">Loading your club...</p>}>
        <Dashboard />
      </Suspense>
    </div>
  );
}

async function Dashboard() {
  const user = await getUser();
  if (!user) redirect("/login");
  const club = await getClubByOwner(user.id);
  if (!club) redirect("/register");
  const squad = await getSquad(club.id);

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="display text-lg text-[#00ff85]">Team HQ</p>
          <h1 className="display text-5xl md:text-6xl">{club.name}</h1>
        </div>
        <Link href={`/clubs/${club.slug}`} className="display inline-flex items-center gap-2 border border-white/50 px-5 py-2.5 text-lg hover:border-[#00ff85] hover:text-[#00ff85]">
          View my website <ExternalLink className="size-4" />
        </Link>
      </div>
      <p className="mt-3 text-sm text-white/60">Your free website address: <b className="text-white">/clubs/{club.slug}</b> (becomes {club.slug}.{BRAND.domain} when the domain is connected)</p>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <section className="border border-white/10 bg-[#17101c] p-6">
          <h2 className="display text-3xl">Website</h2>
          <div className="mt-5"><ClubSettingsForm club={club} /></div>
        </section>
        <section className="border border-white/10 bg-[#17101c] p-6">
          <h2 className="display text-3xl">Add a player</h2>
          <div className="mt-5"><AddPlayerForm /></div>
        </section>
      </div>

      <section className="mt-8 border border-white/10 bg-[#17101c] p-6">
        <h2 className="display text-3xl">Squad ({squad.length})</h2>
        {squad.length === 0 ? (
          <p className="mt-4 text-white/60">No players yet. Add your first player above.</p>
        ) : (
          <ul className="mt-4 divide-y divide-white/10">
            {squad.map((p) => {
              const age = ageOn(p.dateOfBirth);
              const hidden = age < 18 && !p.guardianConsent;
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-4 py-3">
                  <span className="display w-10 text-3xl text-[#00ff85]">{p.shirtNumber ?? "-"}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">{p.name}</div>
                    <div className="text-sm text-white/60">{p.position} · Age {age}</div>
                  </div>
                  {hidden && <span className="flex items-center gap-1 bg-[#ff2d78]/20 px-3 py-1 text-xs font-semibold text-[#ff8fb5]"><EyeOff className="size-3" />Hidden: guardian consent needed</span>}
                  <form action={removePlayer.bind(null, p.id)}><button className="text-sm text-white/55 underline hover:text-[#ff2d78]">Remove</button></form>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
