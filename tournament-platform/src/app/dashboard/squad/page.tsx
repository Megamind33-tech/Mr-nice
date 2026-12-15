import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import { requireSeat } from "@/lib/guard";
import { EyeOff } from "lucide-react";
import { AddPlayerForm } from "@/components/club-forms";
import { ClaimLinkButton } from "@/components/org-forms";
import { PlayerPhotoButton } from "@/components/player-photo";
import { Empty, PageHead, Panel, Tabs } from "@/components/workspace/ui";
import { createClaimLink } from "@/app/actions/player";
import { removePlayer } from "@/app/actions/club";
import { toggleOpenToOffers } from "@/app/actions/market";
import { setPlayerTeam } from "@/app/actions/site";
import { getSquad } from "@/lib/data";
import { ageOn } from "@/lib/slug";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Squad | ${BRAND.name}` };
const TEAM: Record<string, string> = { first: "Men", women: "Women", academy: "Academy" };
const POS: Record<string, string> = { GK: "Goalkeeper", DEF: "Defender", MID: "Midfielder", FWD: "Forward" };
const chip = "rounded-md px-2.5 py-1 text-xs font-semibold ring-1 ring-black/15 hover:bg-black/5";

export default async function Squad({ searchParams }: PageProps<"/dashboard/squad">) {
  await connection();
  const ctx = await requireSeat("squad");
  const all = await getSquad(ctx.club.id);
  const raw = (await searchParams).team;
  const team = typeof raw === "string" && raw in TEAM ? raw : "";
  const squad = team ? all.filter((p) => p.team === team) : all;
  return (
    <>
      <PageHead title="Squad" sub="Players, their channels and whether other clubs can approach them." />
      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0">
          <Tabs items={[{ href: "/dashboard/squad", label: "All", on: !team, count: all.length }, ...Object.entries(TEAM).map(([k, l]) => ({ href: `/dashboard/squad?team=${k}`, label: l, on: team === k, count: all.filter((p) => p.team === k).length }))]} />
          {!squad.length ? <Empty title={team ? "Nobody in this team yet" : "No players yet"} body="Add players with the form. Each player gets a profile, stats and their own channel once they claim it." /> : (
            <div className="overflow-x-auto rounded-lg border border-black/10 bg-white">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="border-b border-black/10 bg-[#fafbf7] text-left text-xs text-black/55"><tr>
                  <th className="px-4 py-2.5 font-medium">Player</th><th className="px-3 py-2.5 font-medium">#</th><th className="px-3 py-2.5 font-medium">Age</th>
                  <th className="px-3 py-2.5 font-medium">Team</th><th className="px-3 py-2.5 font-medium">Transfer market</th><th className="px-3 py-2.5 font-medium">Channel</th><th className="px-3 py-2.5"><span className="sr-only">Remove</span></th></tr></thead>
                <tbody className="divide-y divide-black/5">{squad.map((p) => {
                  const age = ageOn(p.dateOfBirth);
                  const hidden = age < 18 && !p.guardianConsent;
                  const next = p.team === "first" ? "women" : p.team === "women" ? "academy" : "first";
                  return (
                    <tr key={p.id} className="align-middle hover:bg-black/[0.015]">
                      <td className="px-4 py-2"><div className="flex items-center gap-3"><PlayerPhotoButton playerId={p.id} current={p.photoKey} name={p.name} />
                        <div className="min-w-0"><Link href={`/players/${p.id}`} target="_blank" className="block truncate font-semibold hover:underline">{p.name}</Link><p className="text-xs text-black/55">{POS[p.position] ?? p.position}</p>
                          {hidden && <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-amber-800"><EyeOff className="size-3" />Hidden until a guardian consents</p>}</div></div></td>
                      <td className="px-3 py-2 font-semibold tabular-nums">{p.shirtNumber ?? "-"}</td>
                      <td className="px-3 py-2 tabular-nums">{age}</td>
                      <td className="px-3 py-2"><form action={setPlayerTeam.bind(null, p.id, next)}><button title={`Move to ${TEAM[next]}`} className={chip}>{TEAM[p.team] ?? p.team}</button></form></td>
                      <td className="px-3 py-2">{ctx.full ? <form action={toggleOpenToOffers.bind(null, p.id, !p.openToOffers)}>
                        <button className={p.openToOffers ? "rounded-md bg-[#c9f53b] px-2.5 py-1 text-xs font-semibold text-black" : chip}>{p.openToOffers ? "Open to offers" : "Not listed"}</button></form>
                        : <span className="text-xs text-black/60">{p.openToOffers ? "Open to offers" : "Not listed"}</span>}</td>
                      <td className="px-3 py-2">{p.userId ? <span className="text-xs font-medium text-emerald-800">Runs own channel</span> : <ClaimLinkButton act={createClaimLink.bind(null, p.id)} name={p.name} />}</td>
                      <td className="px-3 py-2 text-right">{ctx.full && <form action={removePlayer.bind(null, p.id)}><button className="text-xs text-black/50 underline hover:text-red-700">Remove</button></form>}</td>
                    </tr>);
                })}</tbody>
              </table>
            </div>
          )}
          <p className="mt-2 text-xs text-black/50">Click a team to move the player. &ldquo;Open to offers&rdquo; lists them in the transfer market so other clubs can enquire.{!ctx.full && " Transfer listing and removing players stay with the club owner and admins."}</p>
        </div>
        <Panel title="Add a player" className="self-start"><AddPlayerForm /></Panel>
      </div>
    </>
  );
}
