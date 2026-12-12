import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { saveShortlistNote, setShortlistStage, toggleAgencyShortlist } from "@/app/actions/talent";
import { ActButton } from "@/components/workspace/forms";
import { NoteForm } from "@/components/workspace/talent-forms";
import { Avatar, btnGhost, btnLime, Empty, PageHead, Tabs } from "@/components/workspace/ui";
import { ageOn } from "@/lib/slug";
import { agencyFor, agencyShortlist } from "@/lib/talent-data";
import { STAGES } from "@/lib/talent";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Shortlist | ${BRAND.name}` };

export default async function Shortlist({ params, searchParams }: PageProps<"/agency/[slug]/shortlist">) {
  const { slug } = await params;
  const ctx = await agencyFor(slug);
  if (!ctx) notFound();
  const stage = (await searchParams).stage;
  const all = await agencyShortlist(ctx.agency.id);
  const rows = typeof stage === "string" && stage in STAGES ? all.filter((r) => r.s.stage === stage) : all;
  const b = `/agency/${slug}`;
  return (
    <>
      <PageHead title="Shortlist" sub="Players you are following, with your own stages and notes. Only your agency sees this." actions={<Link href={`${b}/players`} className={btnLime}>Find players</Link>} />
      <Tabs items={[{ href: `${b}/shortlist`, label: "All", on: !stage, count: all.length }, ...Object.entries(STAGES).map(([k, l]) => ({ href: `${b}/shortlist?stage=${k}`, label: l, on: stage === k, count: all.filter((r) => r.s.stage === k).length }))]} />
      {!rows.length ? <Empty title="Nobody here yet" body="Star players in search to follow them." /> : (
        <ul className="grid gap-3">{rows.map(({ s, player, club, reports }) => (
          <li key={player.id} className="grid gap-3 rounded-lg border border-black/10 bg-white p-4 md:grid-cols-[1.3fr_1fr_1.4fr_auto] md:items-start">
            <Link href={`${b}/players/${player.id}`} className="flex items-center gap-3 hover:underline"><Avatar name={player.name} src={player.photoKey ? `/media/${player.photoKey}` : null} round />
              <span><span className="block font-semibold">{player.name}</span><span className="block text-xs text-black/55">{player.position} · {ageOn(player.dateOfBirth)} · {club}{player.openToOffers ? " · open to offers" : ""}</span><span className="block text-xs text-black/55">{reports} report{reports === 1 ? "" : "s"}</span></span></Link>
            <div className="flex flex-wrap gap-1" role="group" aria-label={`Stage for ${player.name}`}>{Object.entries(STAGES).map(([k, l]) => (
              <ActButton key={k} act={setShortlistStage.bind(null, slug, player.id, k)} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${s.stage === k ? "bg-[#14160f] text-white" : "border border-black/15 text-black/70 hover:border-black/40"}`}>{l}</ActButton>))}</div>
            <NoteForm action={saveShortlistNote.bind(null, slug, player.id)} note={s.note} />
            <ActButton act={toggleAgencyShortlist.bind(null, slug, player.id)} className={btnGhost} confirm={`Remove ${player.name} from the shortlist?`}>Remove</ActButton>
          </li>))}</ul>)}
    </>
  );
}
