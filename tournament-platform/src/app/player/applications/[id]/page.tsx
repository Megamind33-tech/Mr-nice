import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { PageHead, Panel, btnGhost, btnLime } from "@/components/workspace/ui";
import { ApplicationThread } from "@/components/application-thread";
import { playerMove } from "@/app/actions/recruitment";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { myPlayer } from "@/lib/player-studio";
import { thread } from "@/lib/recruitment-data";
import { STATUS_LABEL, isOpenStatus, nextFor, registrationCheck, type AppStatus } from "@/lib/recruitment";

export const metadata: Metadata = { title: `Application | ${BRAND.name}` };
const BUTTON: Partial<Record<AppStatus, string>> = { trial_confirmed: "Confirm I will attend", registered: "Complete my registration", declined: "Decline", withdrawn: "Withdraw" };
const EXPLAIN: Partial<Record<AppStatus, string>> = {
  interest: "You said hello. Nothing is agreed.", submitted: "Your application is with the team.", viewed: "The team has seen it.", shortlisted: "You are on their shortlist. This is not an offer.",
  trial_invited: "They invited you to a trial. Confirm if you can go.", trial_confirmed: "You confirmed. See you there.", discussion: "You are talking terms. Nothing is binding yet.",
  agreed: "You have agreed terms. Only you can complete your registration, and only if you are free to move.", registered: "You are registered with this team.",
  declined: "You declined.", rejected: "The team is not taking this forward.", withdrawn: "You withdrew.",
};

export default async function ApplicationPage({ params, searchParams }: PageProps<"/player/applications/[id]">) {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/join/player");
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await getDb();
  const [r] = await db.select({ a: S.opportunityApplications, o: S.opportunities, club: S.clubs.name, verified: S.clubs.verifiedAt }).from(S.opportunityApplications)
    .innerJoin(S.opportunities, eq(S.opportunities.id, S.opportunityApplications.opportunityId)).innerJoin(S.clubs, eq(S.clubs.id, S.opportunities.clubId))
    .where(and(eq(S.opportunityApplications.id, id), eq(S.opportunityApplications.playerId, me.p.id)));
  if (!r) notFound();
  const status = r.a.status as AppStatus;
  const msgs = await thread(id);
  const options = nextFor("player", status);
  const reg = status === "agreed" ? registrationCheck({ clubId: me.p.clubId }, r.o.clubId) : { ok: true };
  return (
    <>
      <PageHead title={r.o.title} sub={`${r.club} · ${STATUS_LABEL[status]}`} crumbs={[["My applications", "/player/applications"]]} />
      {sp.e && <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{String(sp.e)}</p>}
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <Panel title="Messages"><ApplicationThread appId={id} side="player" msgs={msgs} closed={!isOpenStatus(status)} /></Panel>
        <Panel title="Where this stands">
          <p className="text-sm">{EXPLAIN[status]}</p>
          {!reg.ok && <p className="mt-3 rounded-md bg-amber-50 p-3 text-sm">{reg.reason}</p>}
          <div className="mt-4 grid gap-2">{options.filter((t) => t !== "registered" || reg.ok).map((t) => (
            <form key={t} action={playerMove.bind(null, id, t)}><button className={`${t === "trial_confirmed" || t === "registered" ? btnLime : btnGhost} h-11 w-full`} type="submit">{BUTTON[t] ?? STATUS_LABEL[t]}</button></form>
          ))}</div>
        </Panel>
      </div>
    </>
  );
}
