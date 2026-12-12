import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { btnLime, Empty, PageHead } from "@/components/workspace/ui";
import { agencyFor, agencyReports } from "@/lib/talent-data";
import { POTENTIAL, RECOMMENDATION } from "@/lib/talent";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Scouting reports | ${BRAND.name}` };

export default async function Reports({ params }: PageProps<"/agency/[slug]/reports">) {
  const { slug } = await params;
  const ctx = await agencyFor(slug);
  if (!ctx) notFound();
  const rows = await agencyReports(ctx.agency.id);
  const b = `/agency/${slug}`;
  return (
    <>
      <PageHead title="Scouting reports" sub="Private to your agency unless a report is shared with the player's club." actions={<Link href={`${b}/players`} className={btnLime}>Find a player to scout</Link>} />
      {!rows.length ? <Empty title="No reports yet" body="Open a player from search and fill in a report after you watch them." /> : (
        <div className="overflow-x-auto rounded-lg border border-black/10 bg-white"><table className="w-full text-sm">
          <caption className="sr-only">Scouting reports</caption>
          <thead className="border-b border-black/10 text-left text-xs text-black/55"><tr><th className="px-3 py-2.5 font-medium">Player</th><th className="px-3 font-medium">Watched</th><th className="px-3 text-right font-medium">Tec</th><th className="px-3 text-right font-medium">Tac</th><th className="px-3 text-right font-medium">Phy</th><th className="px-3 text-right font-medium">Men</th><th className="px-3 font-medium">Level</th><th className="px-3 font-medium">Recommendation</th><th className="px-3 font-medium">By</th></tr></thead>
          <tbody className="divide-y divide-black/5">{rows.map(({ r, player, playerId, author }) => (
            <tr key={r.id}><td className="px-3 py-2"><Link href={`${b}/players/${playerId}`} className="font-semibold hover:underline">{player}</Link></td><td className="px-3"><span className="block tabular-nums">{r.watchedOn}</span><span className="block max-w-56 truncate text-xs text-black/55">{r.context}</span></td>
              <td className="px-3 text-right tabular-nums">{r.technical}</td><td className="px-3 text-right tabular-nums">{r.tactical}</td><td className="px-3 text-right tabular-nums">{r.physical}</td><td className="px-3 text-right tabular-nums">{r.mental}</td>
              <td className="px-3">{POTENTIAL[r.potential as keyof typeof POTENTIAL]}</td><td className="px-3 font-semibold">{RECOMMENDATION[r.recommendation as keyof typeof RECOMMENDATION]}</td><td className="px-3 text-xs text-black/55">{author ?? "former member"}</td></tr>))}</tbody>
        </table></div>)}
    </>
  );
}
