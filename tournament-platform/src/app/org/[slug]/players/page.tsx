import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { StatusTag } from "@/components/workspace/org-ui";
import { RegisterFilters } from "@/components/workspace/org-filters";
import { StatusButtons } from "@/components/org-bits";
import { decideRegistration } from "@/app/actions/competition";
import { getSeasons, orgFor } from "@/lib/org-data";
import { currentSeason, orgRegister } from "@/lib/org-console";
import { ageOn, nextStatuses, type StatusOf } from "@/lib/governance";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Player register | ${BRAND.name}` };
const STATUSES: [string, string][] = [["pending", "Waiting"], ["approved", "Approved"], ["rejected", "Rejected"], ["ended", "Ended"]];

export default async function Players({ params, searchParams }: PageProps<"/org/[slug]/players">) {
  await connection();
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await orgFor(slug, "view");
  if (!ctx) notFound();
  const seasons = await getSeasons(ctx.org.id);
  const season = seasons.find((s) => s.id === sp.season) ?? await currentSeason(ctx.org.id);
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const status = typeof sp.status === "string" && STATUSES.some(([v]) => v === sp.status) ? sp.status : "";
  const rows = season ? await orgRegister(ctx.org.id, season.id, { q, status }) : [];
  const can = ctx.can("approve_registrations");
  return (
    <>
      <PageHead title="Player register" sub={season ? `Players registered to play in ${season.name}. Ages are on ${season.ageCutoffOn}.` : "Create a season first."} />
      {season && <RegisterFilters seasons={seasons} season={season.id} q={q} status={status} statuses={STATUSES} />}
      <Panel pad={false}>
        {rows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm">
          <caption className="sr-only">Player register</caption>
          <thead className="border-b border-black/10 text-left text-xs text-black/50"><tr>
            <th scope="col" className="px-4 py-2 font-medium">Player</th><th scope="col" className="px-3 py-2 font-medium">Club and team</th>
            <th scope="col" className="px-3 py-2 font-medium">Age</th><th scope="col" className="px-3 py-2 font-medium">Number</th><th scope="col" className="px-3 py-2 font-medium">Status</th>
            <th scope="col" className="px-4 py-2"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody className="divide-y divide-black/5">{rows.map((r) => (
            <tr key={r.id}>
              <td className="px-4 py-2.5"><Link href={`/players/${r.playerId}`} target="_blank" className="font-medium hover:underline">{r.player}</Link><span className="text-xs text-black/50"> · {r.position}</span></td>
              <td className="px-3 py-2.5">{r.club}<span className="text-xs text-black/50"> · {r.team}</span></td>
              <td className="px-3 py-2.5 tabular-nums">{ageOn(r.dob, season!.ageCutoffOn)}</td>
              <td className="px-3 py-2.5 font-mono text-xs">{r.number ?? "-"}</td>
              <td className="px-3 py-2.5"><StatusTag status={r.status} /></td>
              <td className="px-4 py-2.5"><div className="flex justify-end">{can && <StatusButtons next={nextStatuses("registration", r.status as StatusOf<"registration">)} act={(to) => decideRegistration.bind(null, slug, r.id, to as StatusOf<"registration">)} />}</div></td>
            </tr>))}</tbody></table></div>
          : <div className="p-4"><Empty title={q || status ? "No players match" : "No players registered"} body={q || status ? "Change the filters." : "Clubs register players from their studio once their entry is accepted."} /></div>}
      </Panel>
      {rows.length === 500 && <p className="mt-2 text-xs text-black/50">Showing the first 500. Search to narrow the list.</p>}
    </>
  );
}
