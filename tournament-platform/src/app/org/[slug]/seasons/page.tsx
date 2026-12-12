import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { StatusTag } from "@/components/workspace/org-ui";
import { SeasonCreate } from "@/components/workspace/org-create";
import { StatusButtons } from "@/components/org-bits";
import { createSeason, setSeasonStatus } from "@/app/actions/org";
import { getSeasons, orgFor } from "@/lib/org-data";
import { seasonStats } from "@/lib/org-console";
import { nextStatuses, type StatusOf } from "@/lib/governance";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Seasons | ${BRAND.name}` };

export default async function Seasons({ params }: PageProps<"/org/[slug]/seasons">) {
  await connection();
  const { slug } = await params;
  const ctx = await orgFor(slug, "view");
  if (!ctx) notFound();
  const seasons = await getSeasons(ctx.org.id);
  const stats = await Promise.all(seasons.map((s) => seasonStats(ctx.org.id, s.id)));
  const manage = ctx.can("manage_seasons");
  return (
    <>
      <PageHead title="Seasons" sub="Planning, then registration open, then in play, then finished." />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Panel pad={false} className="min-w-0 self-start">
          {seasons.length ? <ul className="divide-y divide-black/5">{seasons.map((s, i) => (
            <li key={s.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Link href={`/org/${slug}/seasons/${s.id}`} className="font-semibold hover:underline">{s.name}</Link><StatusTag status={s.status} /></div>
                <p className="text-xs text-black/55">{s.startsOn} to {s.endsOn} · {stats[i].competitions} competitions · {stats[i].clubs} clubs · {stats[i].players} players · {stats[i].played} played</p></div>
              {manage && <StatusButtons next={nextStatuses("season", s.status as StatusOf<"season">)} act={(to) => setSeasonStatus.bind(null, slug, s.id, to as StatusOf<"season">)} />}
            </li>))}</ul>
            : <div className="p-4"><Empty title="No seasons yet" body="Add your first season. You then add competitions to it and open registration." /></div>}
        </Panel>
        {manage && <Panel title="Add a season" className="min-w-0 self-start"><SeasonCreate action={createSeason.bind(null, slug)} year={new Date().getFullYear()} /></Panel>}
      </div>
    </>
  );
}
