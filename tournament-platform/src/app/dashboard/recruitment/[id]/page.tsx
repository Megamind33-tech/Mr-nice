import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { PageHead, Panel, btnGhost, btnPrimary } from "@/components/workspace/ui";
import { ApplicationThread } from "@/components/application-thread";
import { teamMove } from "@/app/actions/recruitment";
import { blockApplicant } from "@/app/actions/safeguarding";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { clubForArea } from "@/lib/club-studio";
import { ageFrom } from "@/lib/player-onboarding-options";
import { applicantsFor, opportunityById, thread } from "@/lib/recruitment-data";
import { STATUS_LABEL, isOpenStatus, nextFor, type AppStatus } from "@/lib/recruitment";

export const metadata: Metadata = { title: `Applicants | ${BRAND.name}` };

export default async function Pipeline({ params, searchParams }: PageProps<"/dashboard/recruitment/[id]">) {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  const user = await getUser();
  const club = user && await clubForArea(user.id, "squad");
  if (!club) redirect("/login?next=/dashboard/recruitment");
  const r = /^[0-9a-f-]{36}$/.test(id) ? await opportunityById(id) : null;
  if (!r || r.o.clubId !== club.id) notFound();
  const apps = await applicantsFor(id);
  const sel = typeof sp.app === "string" ? apps.find((a) => a.a.id === sp.app) : undefined;
  const msgs = sel ? await thread(sel.a.id) : [];
  return (
    <>
      <PageHead title={r.o.title} sub={`${apps.length} ${apps.length === 1 ? "applicant" : "applicants"}`} crumbs={[["Recruitment", "/dashboard/recruitment"]]} />
      {sp.ok && <p role="status" className="mb-4 rounded-md bg-[#c9f53b]/30 px-3 py-2 text-sm">{String(sp.ok)}</p>}
      {sp.e && <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{String(sp.e)}</p>}
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <ul className="grid min-w-0 content-start gap-3">
          {apps.length === 0 && <li className="text-sm text-black/60">Nobody has applied yet.</li>}
          {apps.map(({ a, p }) => (
            <li key={a.id} className={`min-w-0 rounded-lg border bg-white p-4 ${sel?.a.id === a.id ? "border-[#14160f]" : "border-black/10"}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0"><p className="break-words font-semibold">{p.name} <span className="text-xs font-normal text-black/50">{p.publicCode}</span></p>
                  <p className="text-sm text-black/70">{p.position} · age {ageFrom(p.dob)} · {[p.city, p.country].filter(Boolean).join(", ") || "location not given"}{p.currentTeam ? ` · now at ${p.currentTeam}` : ""}</p></div>
                <span className="rounded-full bg-black/5 px-3 py-1 text-xs font-semibold">{STATUS_LABEL[a.status as AppStatus]}</span>
              </div>
              {a.message && <p className="mt-2 break-words text-sm">&ldquo;{a.message}&rdquo;</p>}
              <p className="mt-1 text-xs text-black/50">Player-submitted profile. Not verified by GSN.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {nextFor("team", a.status).map((t) => <form key={t} action={teamMove.bind(null, a.id, t)}><button className={`${t === "rejected" ? btnGhost : btnPrimary} h-9`} type="submit">{t === "rejected" ? "Not taking forward" : STATUS_LABEL[t]}</button></form>)}
                <Link href={`/dashboard/recruitment/${id}?app=${a.id}`} className={`${btnGhost} h-9`}>Messages</Link>
                <form action={blockApplicant.bind(null, p.id, id)}><button className={`${btnGhost} h-9`} type="submit">Block</button></form>
              </div>
            </li>))}
        </ul>
        {sel && <Panel title={`Messages with ${sel.p.name}`}><ApplicationThread appId={sel.a.id} side="team" msgs={msgs} closed={!isOpenStatus(sel.a.status)} /></Panel>}
      </div>
    </>
  );
}
