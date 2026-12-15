import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { PageHead, Panel, btnLime, btnGhost } from "@/components/workspace/ui";
import { applyToOpportunity } from "@/app/actions/recruitment";
import { blockTeam } from "@/app/actions/safeguarding";
import { ReportButton } from "@/components/report-button";
import { getDb, schema as S } from "@/db";
import { and, eq } from "drizzle-orm";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { ageFrom } from "@/lib/player-onboarding-options";
import { myPlayer } from "@/lib/player-studio";
import { opportunityById } from "@/lib/recruitment-data";
import { OPP_KINDS, eligibility } from "@/lib/recruitment";

export const metadata: Metadata = { title: `Opportunity | ${BRAND.name}` };

export default async function OpportunityPage({ params, searchParams }: PageProps<"/player/find-team/[id]">) {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/join/player");
  const r = /^[0-9a-f-]{36}$/.test(id) ? await opportunityById(id) : null;
  if (!r || r.suspended || ["removed", "flagged"].includes(r.o.status)) notFound();
  const age = ageFrom(me.p.dateOfBirth);
  if (age < 18 && !r.verified) notFound();
  const el = eligibility(r.o, { age, gender: me.p.gender, position: me.p.position, altPositions: me.p.altPositions });
  const db = await getDb();
  const [mine] = await db.select({ id: S.opportunityApplications.id }).from(S.opportunityApplications).where(and(eq(S.opportunityApplications.opportunityId, id), eq(S.opportunityApplications.playerId, me.p.id)));
  const o = r.o;
  return (
    <>
      <PageHead title={o.title} sub={`${OPP_KINDS[o.kind as keyof typeof OPP_KINDS]} · ${r.club}${r.verified ? " · verified by GSN" : " · not verified yet"}`} crumbs={[["Find a team", "/player/find-team"]]} />
      {sp.e && <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{String(sp.e)}</p>}
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <Panel title="About this opportunity"><p className="whitespace-pre-wrap break-words text-sm">{o.description}</p>
          {o.requirements && <><h3 className="mt-4 text-sm font-semibold">What they ask for</h3><p className="whitespace-pre-wrap break-words text-sm">{o.requirements}</p></>}
          <dl className="mt-4 grid grid-cols-2 gap-2 text-sm"><dt className="text-black/60">Positions</dt><dd>{o.positions.replaceAll(",", ", ") || "All"}</dd><dt className="text-black/60">Ages</dt><dd>{o.ageMin ?? "any"} to {o.ageMax ?? "any"}</dd><dt className="text-black/60">Where</dt><dd>{[o.city, o.country].filter(Boolean).join(", ") || "Not given"}</dd>{o.eventDate && <><dt className="text-black/60">Date</dt><dd>{o.eventDate}</dd></>}{o.deadline && <><dt className="text-black/60">Apply by</dt><dd>{o.deadline}</dd></>}</dl>
          {!r.verified && <p className="mt-4 rounded-md bg-amber-50 p-3 text-sm">GSN has not verified this team yet. Never pay anyone to be seen, tried out or signed, and report anything that asks you to.</p>}
        </Panel>
        <Panel title="Apply">
          {mine ? <p className="text-sm">You have already applied. <Link className="underline" href={`/player/applications/${mine.id}`}>See your application</Link>.</p> : (
            <>
              {!el.ok && <ul className="mb-3 grid gap-1 rounded-md bg-black/[0.04] p-3 text-sm">{el.reasons.map((x) => <li key={x}>{x}</li>)}</ul>}
              <form action={applyToOpportunity.bind(null, id, "submitted")} className="grid gap-3">
                <label className="grid gap-1 text-sm">A short message to the team (optional)<textarea name="message" rows={4} maxLength={1500} className="w-full min-w-0 rounded-md border border-black/15 p-3 text-sm" placeholder="Who you are and why this fits" /></label>
                <p className="text-xs text-black/60">The team sees your football profile, not your contact details or date of birth. You decide later whether to share more.</p>
                <button disabled={!el.ok} className={`${btnLime} h-11 w-full`} type="submit">Send my application</button>
              </form>
              <form action={applyToOpportunity.bind(null, id, "interest")} className="mt-3"><button disabled={!el.ok} className={`${btnGhost} h-11 w-full`} type="submit">Just show interest</button></form>
              <p className="mt-2 text-xs text-black/60">Interest is a light hello. It is not an application, an offer or a transfer.</p>
            </>)}
          <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-black/10 pt-4 text-sm">
            <ReportButton type="opportunity" id={o.id} />
            <form action={blockTeam.bind(null, o.clubId, `/player/find-team`)}><button className="underline">Block this team</button></form>
          </div>
        </Panel>
      </div>
    </>
  );
}
