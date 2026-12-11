import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ExternalLink, EyeOff } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { AddPlayerForm, ClubSettingsForm } from "@/components/club-forms";
import { getUser } from "@/lib/auth";
import { PostResultForm } from "@/components/post-result-form";
import { getInbox, getAwaitingConfirmation, getClubByOwner, getClubMatches, getClubNames, getSquad, listClubs } from "@/lib/data";
import { deleteMatch, resendDisputed } from "@/app/actions/match";
import { toggleOpenToOffers } from "@/app/actions/market";
import { removePlayer } from "@/app/actions/club";
import { setPlayerTeam } from "@/app/actions/site";
import { PlayerPhotoButton } from "@/components/player-photo";
import { ageOn } from "@/lib/slug";
import { BRAND } from "@/lib/brand";
import { getMyOrgs } from "@/lib/org-data";
import { ClaimLinkButton } from "@/components/org-forms";
import { createClaimLink } from "@/app/actions/player";

export const metadata: Metadata = { title: `Dashboard | ${BRAND.name}` };

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-black/60">Loading your club...</p>}>
        <Dashboard />
      </Suspense>
    </div>
  );
}

async function Dashboard() {
  const user = await getUser();
  if (!user) redirect("/login");
  const club = await getClubByOwner(user.id);
  if (!club) redirect((await getMyOrgs(user.id)).length ? "/org" : "/me"); // organiser, player and fan accounts have no club
  const squad = await getSquad(club.id);
  const [allClubs, matches, awaiting] = await Promise.all([listClubs(200), getClubMatches(club.id), getAwaitingConfirmation(club.id)]);
  const opponents = allClubs.filter((c) => c.id !== club.id).map((c) => ({ id: c.id, name: c.name }));
  const inbox = await getInbox(club.id);
  const names = await getClubNames([...new Set([...matches.flatMap((m) => [m.clubId, m.opponentClubId]), ...awaiting.map((m) => m.clubId)].filter(Boolean) as string[])]);

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mk-h text-lg text-black">Team HQ</p>
          <h1 className="mk-h text-5xl md:text-6xl">{club.name}</h1>
        </div>
        <div className="flex flex-wrap gap-3">
        <Link href="/dashboard/site" className="mk-h bg-[#c9f53b] px-5 py-2.5 text-lg text-black hover:bg-black hover:text-white">Website, shop and tickets</Link>
        <Link href="/dashboard/competitions" className="mk-h border border-black/50 px-5 py-2.5 text-lg hover:border-black hover:text-black">Leagues and competitions</Link>
        <Link href={`/clubs/${club.slug}`} className="mk-h inline-flex items-center gap-2 border border-black/50 px-5 py-2.5 text-lg hover:border-black hover:text-black">
          View my website <ExternalLink className="size-4" />
        </Link>
        </div>
      </div>
      <p className="mt-3 text-sm text-black/60">Your free website address: <b className="text-black">/clubs/{club.slug}</b> (becomes {club.slug}.{BRAND.domain} when the domain is connected)</p>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <section className="border border-black/10 bg-[#f4f5ef] p-6">
          <h2 className="mk-h text-3xl">Website</h2>
          <div className="mt-5"><ClubSettingsForm club={club} /></div>
        </section>
        <section className="border border-black/10 bg-[#f4f5ef] p-6">
          <h2 className="mk-h text-3xl">Add a player</h2>
          <div className="mt-5"><AddPlayerForm /></div>
        </section>
      </div>

      {inbox.length > 0 && (
        <section className="mt-8 border border-black/50 bg-black/5 p-6">
          <h2 className="mk-h text-3xl">Offers and enquiries ({inbox.length})</h2>
          <ul className="mt-3 divide-y divide-black/10">
            {inbox.map((i) => (
              <li key={i.id} className="py-4">
                <div className="flex flex-wrap items-baseline gap-2"><b>{i.fromName}</b><span className="text-sm text-black/60">asked about {i.playerName}</span></div>
                <p className="mt-2 whitespace-pre-line text-black/85">{i.message}</p>
                <p className="mt-2 text-sm text-black/60">Reply to <a className="font-semibold text-black underline" href={`mailto:${i.fromEmail}`}>{i.fromEmail}</a> · <Link className="underline" href={`/clubs/${i.fromSlug}`}>View their club</Link></p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {awaiting.length > 0 && (
        <section className="mt-8 border border-black/30 bg-[#c9f53b]/30 p-6">
          <h2 className="mk-h text-3xl">Results waiting for your confirmation ({awaiting.length})</h2>
          <ul className="mt-3 divide-y divide-black/10">
            {awaiting.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="flex-1">{names.get(m.clubId)?.name} {m.goalsFor} - {m.goalsAgainst} {club.name}</span>
                <Link href={`/matches/${m.id}`} className="mk-h border border-black/50 px-4 py-2 text-base hover:border-black hover:text-black">Review</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section id="results" className="mt-8 border border-black/10 bg-[#f4f5ef] p-6">
        <h2 className="mk-h text-3xl">Post a result</h2>
        <p className="mt-1 text-sm text-black/60">Results with video evidence earn a verified badge and build player rankings.</p>
        <div className="mt-5 max-w-2xl"><PostResultForm opponents={opponents} squad={squad.map((p) => ({ id: p.id, name: p.name, shirtNumber: p.shirtNumber }))} /></div>
      </section>

      <section className="mt-8 border border-black/10 bg-[#f4f5ef] p-6">
        <h2 className="mk-h text-3xl">Results ({matches.length})</h2>
        {matches.length === 0 ? <p className="mt-4 text-black/60">No results yet. Post your first match above.</p> : (
          <ul className="mt-4 divide-y divide-black/10">
            {matches.map((m) => {
              const mine = m.clubId === club.id;
              const opp = mine ? (m.opponentClubId ? names.get(m.opponentClubId)?.name : null) ?? m.opponentName : names.get(m.clubId)?.name;
              const [a, b] = mine ? [m.goalsFor, m.goalsAgainst] : [m.goalsAgainst, m.goalsFor];
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-4 py-3">
                  <span className="mk-h w-20 text-3xl text-black">{a}-{b}</span>
                  <div className="min-w-0 flex-1"><div className="font-bold">vs {opp}</div><div className="text-sm text-black/60">{m.playedOn} · {m.status === "confirmed" ? "Confirmed" : m.status === "disputed" ? "Disputed" : "Awaiting verification"}</div></div>
                  <Link href={`/matches/${m.id}`} className="text-sm underline hover:text-black">Open</Link>
                  {mine && m.status === "disputed" && <form action={resendDisputed.bind(null, m.id)}><button title="Use after you have agreed the score with the other club" className="text-sm text-black underline">Send back for confirmation</button></form>}
                  {mine && <form action={deleteMatch.bind(null, m.id)}><button className="text-sm text-black/55 underline hover:text-red-600">Delete</button></form>}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-8 border border-black/10 bg-[#f4f5ef] p-6">
        <h2 className="mk-h text-3xl">Squad ({squad.length})</h2>
        {squad.length === 0 ? (
          <p className="mt-4 text-black/60">No players yet. Add your first player above.</p>
        ) : (
          <ul className="mt-4 divide-y divide-black/10">
            {squad.map((p) => {
              const age = ageOn(p.dateOfBirth);
              const hidden = age < 18 && !p.guardianConsent;
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-4 py-3">
                  <PlayerPhotoButton playerId={p.id} current={p.photoKey} name={p.name} /><span className="mk-h w-10 text-3xl text-black">{p.shirtNumber ?? "-"}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">{p.name}</div>
                    <div className="text-sm text-black/60">{p.position} · Age {age}</div>
                  </div>
                  {hidden && <span className="flex items-center gap-1 bg-black/5 px-3 py-1 text-xs font-semibold text-red-600"><EyeOff className="size-3" />Hidden: guardian consent needed</span>}
                  <form action={setPlayerTeam.bind(null, p.id, p.team === "first" ? "women" : p.team === "women" ? "academy" : "first")}><button title="Change team" className="mk-h border border-black/25 px-3 py-1 text-sm uppercase text-black/70 hover:border-black">{p.team === "first" ? "Men" : p.team === "women" ? "Women" : "Academy"}</button></form>
                  <form action={toggleOpenToOffers.bind(null, p.id, !p.openToOffers)}><button className={p.openToOffers ? "mk-h bg-[#c9f53b] px-3 py-1 text-sm text-black" : "mk-h border border-black/40 px-3 py-1 text-sm text-black/70 hover:border-black hover:text-black"}>{p.openToOffers ? "Open to offers" : "List in market"}</button></form>
                  {p.userId ? <span className="text-sm font-semibold text-black/60">Runs own channel</span> : <ClaimLinkButton act={createClaimLink.bind(null, p.id)} name={p.name} />}
                  <form action={removePlayer.bind(null, p.id)}><button className="text-sm text-black/55 underline hover:text-red-600">Remove</button></form>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
