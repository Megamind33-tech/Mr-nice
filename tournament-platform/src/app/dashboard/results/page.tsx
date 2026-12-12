import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { deleteMatch } from "@/app/actions/match";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { getClubMatches, getClubNames } from "@/lib/data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Results | ${BRAND.name}` };

export default async function Results() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login");
  const { club } = ctx;
  const matches = await getClubMatches(club.id);
  const names = await getClubNames([...new Set([...matches.flatMap((m) => [m.clubId, m.opponentClubId])].filter(Boolean) as string[])]);
  const tally = matches.filter((m) => m.status === "confirmed").reduce((t, m) => {
    const [a, b] = m.clubId === club.id ? [m.goalsFor, m.goalsAgainst] : [m.goalsAgainst, m.goalsFor];
    return { w: t.w + (a > b ? 1 : 0), d: t.d + (a === b ? 1 : 0), l: t.l + (a < b ? 1 : 0), gf: t.gf + a, ga: t.ga + b };
  }, { w: 0, d: 0, l: 0, gf: 0, ga: 0 });
  return (
    <>
      <PageHead title="Results" sub={`Confirmed record: ${tally.w} won, ${tally.d} drawn, ${tally.l} lost · goals ${tally.gf}-${tally.ga}`} />
      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_30rem]">
        <div className="min-w-0">
          {!matches.length ? <Empty title="No results yet" body="Results appear here when the league or tournament running your match records them." /> : (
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
                        {mine && <form action={deleteMatch.bind(null, m.id)}><button className="text-black/50 underline hover:text-red-700">Delete</button></form>}
                      </div></td>
                    </tr>);
                })}</tbody>
              </table>
            </div>
          )}
        </div>
        <Panel title="Who records scores" className="self-start">
          <p className="text-sm text-black/70">Scores come from the people running the match: the league, association or tournament organiser and their officials. Clubs cannot enter or change a score.</p>
          <p className="mt-3 text-sm text-black/70">Once a result is recorded, open its match page to add your video. Older results your club posted itself stay listed here as club-posted.</p>
          <Link href="/events" className="mt-4 inline-block text-sm font-semibold underline">Find a league or tournament to enter</Link>
        </Panel>
      </div>
    </>
  );
}
