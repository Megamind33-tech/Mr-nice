import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { WsForm } from "@/components/workspace/forms";
import { Select } from "@/components/org-forms";
import { ScoreStrip } from "@/components/scoreboard";
import { appointOfficial } from "@/app/actions/officiate";
import { orgFor } from "@/lib/org-data";
import { fixturesToStaff, officialsOf } from "@/lib/officiate-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Match officials | ${BRAND.name}` };

export default async function Officials({ params }: PageProps<"/org/[slug]/officials">) {
  await connection();
  const { slug } = await params;
  const ctx = await orgFor(slug, "view");
  if (!ctx) notFound();
  const can = ctx.can("assign_officials");
  const [fixtures, people] = await Promise.all([fixturesToStaff(ctx.org.id), officialsOf(ctx.org.id)]);
  const who = new Map(people.map((p) => [p.id, p.email]));
  const open = fixtures.filter((f) => !f.officialUserId).length;
  return (
    <>
      <PageHead title="Match officials" sub="Appoint an official to each game. Only they, or your results staff, can run its live score and blow full time; clubs never enter scores." />
      {!people.length && <Panel className="mb-6"><Empty title="No match officials yet" body="Invite your referees and commissioners with the match official role. They can only run the games you appoint them to." action={<Link href={`/org/${slug}/members`} className="underline">Invite officials</Link>} /></Panel>}
      <Panel title={`Games to staff (${fixtures.length}${open ? `, ${open} without an official` : ""})`} pad={false}>
        {!can && <p className="px-4 pt-3 text-xs text-black/50">Your role can see appointments but not change them.</p>}
        {fixtures.length ? <ul className="divide-y divide-black/[0.07]">{fixtures.map((f) => (
          <li key={f.id}>
            <ScoreStrip home={{ name: f.home, accent: f.homeAccent, logoKey: f.homeLogo }} away={{ name: f.away, accent: f.awayAccent, logoKey: f.awayLogo }} kickoff={f.kickoffAt} live={f.status === "live"}
              below={<div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <p className="text-xs text-black/55">{f.competition}, {f.stage ?? `round ${f.round}`}{f.venue ? `, ${f.venue}` : ""}. Official: <b className="text-black/80">{f.officialUserId ? who.get(f.officialUserId) ?? "No longer an official here" : "None"}</b></p>
                {can && <WsForm action={appointOfficial.bind(null, slug, f.id)} submit="Appoint" saved="Appointed." className="flex flex-wrap items-end gap-2">
                  <Select label="Match official" name="officialUserId" defaultValue={f.officialUserId ?? ""} options={[["", "No official"], ...people.map((p) => [p.id, p.email] as [string, string])]} />
                </WsForm>}
              </div>} />
          </li>))}</ul>
          : <div className="p-4"><Empty title="No games to staff" body="Games appear here once a competition's fixtures are drawn." /></div>}
      </Panel>
    </>
  );
}
