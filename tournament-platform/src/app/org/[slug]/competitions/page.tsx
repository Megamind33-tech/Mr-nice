import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { CompetitionCreate } from "@/components/workspace/org-create";
import { AGE_GROUPS, FORMAT, GENDER } from "@/components/org-bits";
import { createCompetition } from "@/app/actions/org";
import { getCompetitions, getSports, orgFor } from "@/lib/org-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Leagues and cups | ${BRAND.name}` };

export default async function Competitions({ params }: PageProps<"/org/[slug]/competitions">) {
  await connection();
  const { slug } = await params;
  const ctx = await orgFor(slug, "view");
  if (!ctx) notFound();
  const [comps, sports] = await Promise.all([getCompetitions(ctx.org.id), getSports()]);
  const manage = ctx.can("manage_competitions");
  return (
    <>
      <PageHead title="Leagues and cups" sub="Your competitions. Each one is played again every season you add it to." />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Panel pad={false} className="min-w-0 self-start">
          {comps.length ? <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm">
            <thead className="border-b border-black/10 text-left text-xs text-black/50"><tr>
              <th scope="col" className="px-4 py-2 font-medium">Competition</th><th scope="col" className="px-3 py-2 font-medium">Format</th>
              <th scope="col" className="px-3 py-2 font-medium">Who plays</th><th scope="col" className="px-4 py-2 font-medium">Division</th></tr></thead>
            <tbody className="divide-y divide-black/5">{comps.map(({ c, sport }) => (
              <tr key={c.id}><td className="px-4 py-2.5"><span className="font-medium">{c.name}</span><span className="text-xs text-black/50"> · {sport}</span></td>
                <td className="px-3 py-2.5">{FORMAT[c.format]}</td><td className="px-3 py-2.5">{GENDER[c.gender]} · {c.ageGroup === "open" ? "Open age" : c.ageGroup}</td>
                <td className="px-4 py-2.5">{c.tier ?? "Cup"}</td></tr>))}</tbody></table></div>
            : <div className="p-4"><Empty title="No competitions yet" body="Add your leagues and cups here, then add them to a season." /></div>}
        </Panel>
        {manage && <Panel title="Add a competition" className="min-w-0 self-start">
          <CompetitionCreate action={createCompetition.bind(null, slug)} sports={sports.map((s) => [s.id, s.name])} sport={ctx.org.sportId ?? sports[0]?.id}
            formats={Object.entries(FORMAT)} genders={Object.entries(GENDER)} ages={AGE_GROUPS} /></Panel>}
      </div>
    </>
  );
}
