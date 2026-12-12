import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { deleteTest, recordAssessment, recordTest, setMatchLine } from "@/app/actions/talent";
import { GrowthSections } from "@/components/growth";
import { ActButton } from "@/components/workspace/forms";
import { AssessmentForm, MatchLineForm, TestForm } from "@/components/workspace/talent-forms";
import { PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { getOwnedPlayer } from "@/lib/data";
import { ageOn } from "@/lib/slug";
import { matchLines } from "@/lib/talent-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Player development | ${BRAND.name}` };

export default async function PlayerDevelopment({ params }: PageProps<"/dashboard/development/[id]">) {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login");
  const { id } = await params;
  const p = /^[0-9a-f-]{36}$/.test(id) ? await getOwnedPlayer(ctx.club.id, id) : null;
  if (!p) notFound();
  const lines = (await matchLines(p.id)).slice(-10).reverse();
  return (
    <>
      <PageHead crumbs={[["Player development", "/dashboard/development"], [p.name]]} title={p.name} sub={`${p.position} · Age ${ageOn(p.dateOfBirth)}`} />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <GrowthSections playerId={p.id} privateData removeTest={(tid) => <ActButton act={deleteTest.bind(null, tid)} className="text-xs text-red-700 underline" confirm="Remove this result?">Remove</ActButton>} />
        <div className="grid min-w-0 grid-cols-1 content-start gap-6">
          <Panel title="Add a test result"><TestForm action={recordTest.bind(null, p.id)} /></Panel>
          <Panel title="Minutes and rating, last 10 matches">
            {!lines.length ? <p className="text-sm text-black/55">No matches with {p.name.split(" ")[0]} on the team sheet yet.</p> : (
              <ul className="grid gap-3">{lines.map((l) => (
                <li key={l.matchId} className="border-b border-black/5 pb-3 last:border-0"><p className="mb-1 text-sm"><b>{l.playedOn}</b> v {l.opponent} · {l.goals}G {l.assists}A</p>
                  <MatchLineForm action={setMatchLine.bind(null, l.matchId, p.id)} minutes={l.minutes} rating={l.rating} /></li>))}</ul>)}
          </Panel>
          <Panel title="New coach report"><AssessmentForm action={recordAssessment.bind(null, p.id)} /></Panel>
        </div>
      </div>
    </>
  );
}
