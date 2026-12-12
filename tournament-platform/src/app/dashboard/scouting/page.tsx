import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Empty, PageHead } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { sharedReports } from "@/lib/talent-data";
import { AREAS, POTENTIAL, RECOMMENDATION } from "@/lib/talent";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Shared scouting reports | ${BRAND.name}` };

export default async function SharedScouting() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login");
  const rows = await sharedReports(ctx.club.id);
  return (
    <>
      <PageHead title="Shared scouting reports" sub="Reports scouts chose to share with you about your players." crumbs={[["Agents and scouts", "/dashboard/agents"], ["Shared reports"]]} />
      {!rows.length ? <Empty title="No shared reports" body="When a scout shares a report on one of your players, it shows here." /> : (
        <ul className="grid gap-3">{rows.map(({ r, player, agency }) => (
          <li key={r.id} className="rounded-lg border border-black/10 bg-white p-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2"><b>{player} · {agency}</b><span className="text-xs text-black/55">{r.watchedOn} · {r.context}</span></div>
            <p className="mt-1 text-xs tabular-nums text-black/60">{(Object.keys(AREAS) as (keyof typeof AREAS)[]).map((k) => `${AREAS[k]} ${r[k]}`).join(" · ")} · {POTENTIAL[r.potential as keyof typeof POTENTIAL]} · {RECOMMENDATION[r.recommendation as keyof typeof RECOMMENDATION]}</p>
            <p className="mt-2"><b>Strengths:</b> {r.strengths}</p><p className="mt-1"><b>To work on:</b> {r.weaknesses}</p><p className="mt-1 whitespace-pre-line">{r.summary}</p>
          </li>))}</ul>)}
    </>
  );
}
