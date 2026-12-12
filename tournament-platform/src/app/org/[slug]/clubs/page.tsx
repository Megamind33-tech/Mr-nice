import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Avatar, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { StatusTag } from "@/components/workspace/org-ui";
import { RegisterFilters } from "@/components/workspace/org-filters";
import { StatusButtons } from "@/components/org-bits";
import { decideAffiliation } from "@/app/actions/entries";
import { getSeasons, orgFor } from "@/lib/org-data";
import { currentSeason, orgClubs } from "@/lib/org-console";
import { nextStatuses, type StatusOf } from "@/lib/governance";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Clubs | ${BRAND.name}` };

export default async function Clubs({ params, searchParams }: PageProps<"/org/[slug]/clubs">) {
  await connection();
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await orgFor(slug, "view");
  if (!ctx) notFound();
  const seasons = await getSeasons(ctx.org.id);
  const season = seasons.find((s) => s.id === sp.season) ?? await currentSeason(ctx.org.id);
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const rows = season ? await orgClubs(ctx.org.id, season.id, q) : [];
  const can = ctx.can("approve_affiliations");
  return (
    <>
      <PageHead title="Clubs" sub="Clubs that asked to play in your competitions, by season." />
      {season && <RegisterFilters seasons={seasons} season={season.id} q={q} />}
      <Panel pad={false}>
        {rows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-black/10 text-left text-xs text-black/50"><tr>
            <th scope="col" className="px-4 py-2 font-medium">Club</th><th scope="col" className="px-3 py-2 font-medium">Status</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Teams entered</th><th scope="col" className="px-3 py-2 text-right font-medium">Players</th>
            <th scope="col" className="px-4 py-2 text-right font-medium"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody className="divide-y divide-black/5">{rows.map((c) => (
            <tr key={c.id}>
              <td className="px-4 py-2.5"><div className="flex items-center gap-2.5"><Avatar name={c.name} src={c.logoKey ? `/media/${c.logoKey}` : null} />
                <div className="min-w-0"><Link href={`/clubs/${c.slug}`} target="_blank" className="font-medium hover:underline">{c.name}</Link><p className="text-xs text-black/50">{[c.city, c.country].filter(Boolean).join(", ")}</p></div></div></td>
              <td className="px-3 py-2.5"><StatusTag status={c.status} /></td>
              <td className="px-3 py-2.5 text-right tabular-nums">{c.teams}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{c.players}{c.waiting ? <span className="text-xs text-amber-800"> +{c.waiting} waiting</span> : ""}</td>
              <td className="px-4 py-2.5"><div className="flex justify-end">{can && <StatusButtons next={nextStatuses("affiliation", c.status as StatusOf<"affiliation">)} act={(to) => decideAffiliation.bind(null, slug, c.id, to as StatusOf<"affiliation">)} />}</div></td>
            </tr>))}</tbody></table></div>
          : <div className="p-4"><Empty title={q ? "No clubs match" : "No clubs yet"} body={q ? "Try another name." : season ? "Open registration on a competition and clubs can enter from their studio." : "Create a season first."} /></div>}
      </Panel>
    </>
  );
}
