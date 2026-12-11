import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { Field } from "@/components/form-bits";
import { ActionForm } from "@/components/manager-bits";
import { Select } from "@/components/org-forms";
import { AGE_GROUPS, FORMAT, GENDER, StatusButtons, StatusPill } from "@/components/org-bits";
import { createTeam, enterCompetition, withdrawEntry } from "@/app/actions/entries";
import { registerPlayer } from "@/app/actions/competition";
import { getUser } from "@/lib/auth";
import { getClubByOwner, getSquad } from "@/lib/data";
import { getClubAffiliations, getClubEntries, getClubRegistrations, getClubTeams, getOpenEditions, getSports } from "@/lib/org-data";
import { teamFitsCompetition } from "@/lib/governance";
import { money } from "@/lib/site-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Leagues and competitions | ${BRAND.name}` };

export default function ClubCompetitionsPage() {
  return (
    <div className="min-h-screen bg-white text-black"><SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-black/60">Loading your club...</p>}><Body /></Suspense>
    </div>
  );
}

async function Body() {
  const user = await getUser();
  if (!user) redirect("/login");
  const club = await getClubByOwner(user.id);
  if (!club) redirect("/register");
  const [teams, open, entries, sports, affs, regs, squad] = await Promise.all([getClubTeams(club.id), getOpenEditions(), getClubEntries(club.id), getSports(), getClubAffiliations(club.id), getClubRegistrations(club.id), getSquad(club.id)]);
  const usable = affs.filter((x) => (x.a.status === "pending" || x.a.status === "approved") && x.seasonStatus !== "completed" && x.seasonStatus !== "archived");
  const entered = new Set(entries.filter((x) => x.entry.status !== "withdrawn").map((x) => `${x.entry.competitionSeasonId}:${x.entry.teamId}`));

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <Link href="/dashboard" className="text-sm text-black/60 hover:text-black hover:underline">{club.name}</Link>
      <h1 className="mk-h text-5xl md:text-6xl">Leagues and competitions</h1>
      <p className="mt-3 max-w-2xl text-black/70">Add your teams, then enter them into leagues and cups run by associations and organisers. Your first entry also asks to join that organisation for the season.</p>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <section className="border border-black/10 bg-[#f4f5ef] p-6">
          <h2 className="mk-h text-3xl">Your teams</h2>
          {teams.length ? (
            <ul className="mt-3 divide-y divide-black/10">{teams.map(({ t, sport }) => (
              <li key={t.id} className="py-3"><b>{t.name}</b><p className="text-sm text-black/60">{sport} · {GENDER[t.gender]} · {t.ageGroup === "open" ? "Open age" : t.ageGroup}</p></li>))}</ul>
          ) : <p className="mt-3 border border-dashed border-black/20 p-6 text-center text-black/60">No teams yet. Add one below to enter competitions.</p>}
          <h3 className="mk-h mt-6 text-2xl">Add a team</h3>
          <ActionForm action={createTeam} submit="Add team" className="mt-3 grid gap-4">
            <Field label="Team name" name="name" placeholder="Women U17" required />
            <div className="grid gap-4 sm:grid-cols-3">
              <Select label="Sport" name="sportId" required defaultValue={sports.find((s) => s.slug === "football")?.id} options={sports.map((s) => [s.id, s.name])} />
              <Select label="Who plays" name="gender" required defaultValue="men" options={Object.entries(GENDER)} />
              <Select label="Age group" name="ageGroup" required defaultValue="open" options={AGE_GROUPS} />
            </div>
          </ActionForm>
        </section>

        <section className="border border-black/10 bg-[#f4f5ef] p-6">
          <h2 className="mk-h text-3xl">Your entries</h2>
          {entries.length ? (
            <ul className="mt-3 divide-y divide-black/10">{entries.map((x) => (
              <li key={x.entry.id} className="grid gap-1 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><b>{x.c} · {x.season}</b><StatusPill status={x.entry.status} /></div>
                <p className="text-sm text-black/60">{x.team} · run by {x.org}</p>
                {x.entry.status === "pending" || x.entry.status === "accepted" ? <StatusButtons next={["withdrawn"]} act={() => withdrawEntry.bind(null, x.entry.id)} /> : null}
              </li>))}</ul>
          ) : <p className="mt-3 border border-dashed border-black/20 p-6 text-center text-black/60">No entries yet.</p>}
        </section>
      </div>

      <section className="mt-8 border border-black/10 bg-[#f4f5ef] p-6">
        <h2 className="mk-h text-3xl">Player registrations</h2>
        <p className="mt-1 text-sm text-black/60">Register players with each organisation you play in this season. The organisation approves them and gives a registration number. A player too old for a team&apos;s age group is refused.</p>
        <div className="mt-4 grid gap-8 lg:grid-cols-2">
          {usable.length && teams.length && squad.length ? (
            <ActionForm action={registerPlayer} submit="Register player" className="grid gap-4 self-start">
              <Select label="Organisation and season" name="affiliationId" required options={usable.map((x) => [x.a.id, `${x.org} · ${x.season}${x.a.status === "pending" ? " (club waiting for approval)" : ""}`])} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Select label="Team" name="teamId" required options={teams.map(({ t }) => [t.id, t.name])} />
                <Select label="Player" name="playerId" required options={squad.map((p) => [p.id, p.name])} />
              </div>
            </ActionForm>
          ) : <p className="text-black/60">{!usable.length ? "Enter a competition first: that makes your club part of the organisation for the season." : !teams.length ? "Add a team first." : "Add players to your squad on the dashboard first."}</p>}
          {regs.length ? (
            <ul className="divide-y divide-black/10">{regs.filter((r) => r.r.status !== "ended").map((r) => (
              <li key={r.r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div><b>{r.player}</b><p className="text-sm text-black/60">{r.team} · {r.org} · {r.season}{r.r.registrationNumber ? ` · ${r.r.registrationNumber}` : ""}</p></div><StatusPill status={r.r.status} />
              </li>))}</ul>
          ) : <p className="text-black/60">No players registered yet.</p>}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="mk-h text-3xl">Open for entries</h2>
        {open.length ? (
          <ul className="mt-4 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{open.map(({ e, c, s, o, sport }) => {
            const fit = teams.filter(({ t }) => !entered.has(`${e.id}:${t.id}`) && !teamFitsCompetition({ sportId: t.sportId, gender: t.gender as "men", ageGroup: t.ageGroup }, { sportId: c.sportId, gender: c.gender as "men", ageGroup: c.ageGroup }));
            return (
              <li key={e.id} className="flex flex-col border border-black/10 bg-[#f4f5ef] p-6">
                <p className="text-sm text-black/60">{o.name} · {s.name}</p>
                <h3 className="mk-h mt-1 text-2xl">{c.name}</h3>
                <p className="mt-1 text-sm text-black/60">{sport} · {FORMAT[c.format]} · {GENDER[c.gender]} · {c.ageGroup === "open" ? "Open age" : c.ageGroup}{e.maxTeams ? ` · up to ${e.maxTeams} teams` : ""} · {e.entryFeeCents ? `${money(e.entryFeeCents, e.currency)} entry` : "Free entry"}</p>
                <div className="mt-4">{fit.length ? (
                  <ActionForm action={enterCompetition.bind(null, e.id)} submit="Enter team" className="grid gap-3">
                    <Select label="Team" name="teamId" required options={fit.map(({ t }) => [t.id, t.name])} />
                  </ActionForm>
                ) : <p className="text-sm text-black/55">{teams.length ? "None of your teams can enter, or they have all entered." : "Add a team to enter."}</p>}</div>
              </li>);
          })}</ul>
        ) : <p className="mt-4 border border-dashed border-black/20 p-10 text-center text-black/60">No competitions are taking entries right now.</p>}
      </section>
    </main>
  );
}
