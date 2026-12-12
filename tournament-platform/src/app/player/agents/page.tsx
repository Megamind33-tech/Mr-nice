import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { answerRepresentation, endRepresentation } from "@/app/actions/talent";
import { ActButton } from "@/components/workspace/forms";
import { btnPrimary, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { myPlayer } from "@/lib/player-studio";
import { ageOn } from "@/lib/slug";
import { playerRepresentations } from "@/lib/talent-data";
import { AGENCY_KINDS, type AgencyKind } from "@/lib/talent";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `My agent | ${BRAND.name}` };

export default async function PlayerAgents() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/me");
  const rows = await playerRepresentations(me.p.id);
  const minor = ageOn(me.p.dateOfBirth) < 18;
  const label: Record<string, string> = { requested: "Waiting for you", active: "Represents you", declined: "Declined", ended: "Ended" };
  return (
    <>
      <PageHead title="My agent" sub="Agents need your agreement to represent you, and you can end it at any time. You never pay the platform for this." />
      {minor && <p className="mb-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">You are under 18, so a parent or guardian must also agree. After you accept, your club records their consent.</p>}
      {!rows.length ? <Empty title="No agent requests" body="Licensed agents can ask to represent you. Requests appear here." /> : (
        <Panel title="Requests and agents"><ul className="grid gap-4">{rows.map(({ r, agency: a }) => (
          <li key={r.id} className="rounded-md border border-black/10 p-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2"><b>{a.name}</b><span className="text-xs text-black/55">{label[r.status]}</span></div>
            <p className="mt-1 text-xs text-black/60">{AGENCY_KINDS[a.kind as AgencyKind]} · licence {a.licenceNumber} · {a.licenceAuthority}{a.verifiedAt ? " · verified" : ""} · {a.contactEmail}</p>
            {r.message && <p className="mt-2 whitespace-pre-line">{r.message}</p>}
            {r.status === "requested" && !r.playerConsentAt && <div className="mt-3 flex gap-2"><ActButton act={answerRepresentation.bind(null, r.id, true)} className={btnPrimary} confirm={`Let ${a.name} represent you?`}>Accept</ActButton><ActButton act={answerRepresentation.bind(null, r.id, false)}>Decline</ActButton></div>}
            {r.status === "requested" && r.playerConsentAt && <p className="mt-2 text-black/60">You accepted. Waiting for your parent or guardian&apos;s consent, recorded by your club.</p>}
            {r.status === "active" && <div className="mt-3"><ActButton act={endRepresentation.bind(null, r.id)} confirm={`Stop ${a.name} representing you?`}>End representation</ActButton></div>}
          </li>))}</ul></Panel>)}
    </>
  );
}
