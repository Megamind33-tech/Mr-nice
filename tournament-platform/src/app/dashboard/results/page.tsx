import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { PostResultForm } from "@/components/post-result-form";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { deleteMatch, resendDisputed } from "@/app/actions/match";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { getAwaitingConfirmation, getClubMatches, getClubNames, getSquad, listClubs } from "@/lib/data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Results | ${BRAND.name}` };

export default async function Results() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login");
  const { club } = ctx;
  const [squad, allClubs, matches, awaiting] = await Promise.all([getSquad(club.id), listClubs(200), getClubMatches(club.id), getAwaitingConfirmation(club.id)]);
  const names = await getClubNames([...new Set([...matches.flatMap((m) => [m.clubId, m.opponentClubId]), ...awaiting.map((m) => m.clubId)].filter(Boolean) as string[])]);
  const opponents = allClubs.filter((c) => c.id !== club.id).map((c) => ({ id: c.id, name: c.name }));
  const tally = matches.filter((m) => m.status === "confirmed").reduce((t, m) => {
    const [a, b] = m.clubId === club.id ? [m.goalsFor, m.goalsAgainst] : [m.goalsAgainst, m.goalsFor];
    return { w: t.w + (a > b ? 1 : 0), d: t.d + (a === b ? 1 : 0), l: t.l + (a < b ? 1 : 0), gf: t.gf + a, ga: t.ga + b };
  }, { w: 0, d: 0, l: 0, gf: 0, ga: 0 });
  return (
    <>
      <PageHead title="Results" sub={`Confirmed record: ${tally.w} won, ${tally.d} drawn, ${tally.l} lost · goals ${tally.gf}-${tally.ga}`} />
      {awaiting.length > 0 && (
        <Panel title={`Waiting for your confirmation (${awaiting.length})`} className="mb-6 border-amber-300" pad={false}>
          <ul className="divide-y divide-black/5">{awaiting.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <span className="flex-1"><b>{names.get(m.clubId)?.name}</b> posted {m.goalsFor}-{m.goalsAgainst} against you on {m.playedOn}</span>
              <Link href={`/matches/${m.id}`} className="rounded-md bg-[#14160f] px-3 py-1.5 text-xs font-semibold text-white hover:bg-black">Review and confirm</Link>
            </li>))}</ul>
        </Panel>
      )}
      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_30rem]">
        <div className="min-w-0">
          {!matches.length ? <Empty title="No results yet" body="Post your first match with the form. Add video so the result is verified." /> : (
            <div className="overflow-x-auto rounded-lg border border-black/10 bg-white">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="border-b border-black/10 bg-[#fafbf7] text-left text-xs text-black/55"><tr>
                  <th className="px-4 py-2.5 font-medium">Date</th><th className="px-3 py-2.5 font-medium">Opponent</th><th className="px-3 py-2.5 font-medium">Score</th><th className="px-3 py-2.5 font-medium">Status</th><th className="px-3 py-2.5"><span className="sr-only">Actions</span></th></tr></thead>
                <tbody className="divide-y divide-black/5">{matches.map((m) => {
                  const mine = m.clubId === club.id;
                  const opp = mine ? (m.opponentClubId ? names.get(m.opponentClubId)?.name : null) ?? m.opponentName : names.get(m.clubId)?.name;
                  const [a, b] = mine ? [m.goalsFor, m.goalsAgainst] : [m.goalsAgainst, m.goalsFor];
                  const res = a > b ? ["W", "bg-emerald-600"] : a < b ? ["L", "bg-red-600"] : ["D", "bg-black/40"];
                  return (
                    <tr key={m.id} className="hover:bg-black/[0.015]">
                      <td className="px-4 py-2.5 tabular-nums text-black/65">{m.playedOn}</td>
                      <td className="px-3 py-2.5"><Link href={`/matches/${m.id}`} className="font-medium hover:underline">{opp}</Link>{m.competition && <span className="block text-xs text-black/50">{m.competition}</span>}</td>
                      <td className="px-3 py-2.5"><span className="flex items-center gap-2"><span className={`flex size-5 items-center justify-center rounded text-[10px] font-bold text-white ${res[1]}`}>{res[0]}</span><b className="tabular-nums">{a}-{b}</b></span></td>
                      <td className="px-3 py-2.5"><span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${m.status === "confirmed" ? "bg-emerald-100 text-emerald-900" : m.status === "disputed" ? "bg-red-100 text-red-800" : "bg-black/5 text-black/60"}`}>{m.status === "confirmed" ? "Confirmed" : m.status === "disputed" ? "Disputed" : "Unverified"}</span></td>
                      <td className="px-3 py-2.5"><div className="flex justify-end gap-3 text-xs">
                        {mine && m.status === "disputed" && <form action={resendDisputed.bind(null, m.id)}><button title="Use after you have agreed the score with the other club" className="underline">Send back for confirmation</button></form>}
                        {mine && <form action={deleteMatch.bind(null, m.id)}><button className="text-black/50 underline hover:text-red-700">Delete</button></form>}
                      </div></td>
                    </tr>);
                })}</tbody>
              </table>
            </div>
          )}
        </div>
        <Panel title="Post a result" className="self-start"><div id="post" className="scroll-mt-20" />
          <p className="mb-4 text-xs text-black/55">Results with video evidence earn a verified badge and build player rankings.</p>
          <PostResultForm opponents={opponents} squad={squad.map((p) => ({ id: p.id, name: p.name, shirtNumber: p.shirtNumber }))} />
        </Panel>
      </div>
    </>
  );
}
