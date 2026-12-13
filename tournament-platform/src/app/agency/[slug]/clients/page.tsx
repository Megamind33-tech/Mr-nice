import { connection } from "next/server";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { endRepresentation } from "@/app/actions/talent";
import { ActButton } from "@/components/workspace/forms";
import { Avatar, btnGhost, btnLime, Empty, PageHead } from "@/components/workspace/ui";
import { ageOn } from "@/lib/slug";
import { agencyClients, agencyFor } from "@/lib/talent-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Represented players | ${BRAND.name}` };

export default async function Clients({ params }: PageProps<"/agency/[slug]/clients">) {
  await connection();
  const { slug } = await params;
  const ctx = await agencyFor(slug);
  if (!ctx) notFound();
  const rows = await agencyClients(ctx.agency.id);
  const b = `/agency/${slug}`;
  return (
    <>
      <PageHead title="Represented players" sub="Players who agreed to be represented by your agency, and requests waiting for an answer." actions={<><Link href={`${b}/clients/new`} className={btnGhost}>Add a player to GSN</Link><Link href={`${b}/players`} className={btnLime}>Find players</Link></>} />
      {!rows.length ? <Empty title="No clients yet" body={ctx.agency.verifiedAt ? "Open a player from search and ask to represent them. They answer from their own account." : "Once your licence is verified you can ask players to be represented by you."} /> : (
        <ul className="grid gap-3">{rows.map(({ r, player, club, freeAgent }) => {
          const minor = ageOn(player.dateOfBirth) < 18;
          const waiting = r.status === "requested" ? (!r.playerConsentAt ? (player.userId ? "Waiting for the player" : freeAgent ? "Invite sent: waiting for the player to set up their account" : "Waiting for the club (player does not run their profile)") : minor && !r.guardianConsentAt ? "Player agreed · waiting for guardian consent" : "Waiting") : null;
          return (
            <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-black/10 bg-white p-4">
              <Avatar name={player.name} src={player.photoKey ? `/media/${player.photoKey}` : null} round />
              {freeAgent ? <span className="min-w-0 flex-1"><span className="block font-semibold">{player.name}</span><span className="block text-xs text-black/55">{player.position} · {ageOn(player.dateOfBirth)} · {club}</span></span>
                : <Link href={`${b}/players/${player.id}`} className="min-w-0 flex-1 hover:underline"><span className="block font-semibold">{player.name}</span><span className="block text-xs text-black/55">{player.position} · {ageOn(player.dateOfBirth)} · {club}</span></Link>}
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.status === "active" ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>{r.status === "active" ? `Client since ${r.playerConsentAt?.toISOString().slice(0, 10)}` : waiting}</span>
              <ActButton act={endRepresentation.bind(null, r.id)} confirm={r.status === "active" ? `End representation of ${player.name}?` : "Withdraw this request?"}>{r.status === "active" ? "End" : "Withdraw"}</ActButton>
            </li>);
        })}</ul>)}
    </>
  );
}
