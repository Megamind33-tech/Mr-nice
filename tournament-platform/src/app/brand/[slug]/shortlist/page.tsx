import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { toggleShortlist } from "@/app/actions/brand";
import { ActButton } from "@/components/workspace/forms";
import { Avatar, btnGhost, btnLime, Empty, PageHead } from "@/components/workspace/ui";
import { brandFor, getShortlist } from "@/lib/brand-data";
import { compact } from "@/lib/sponsor";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Shortlist | ${BRAND.name}` };

export default async function Shortlist({ params }: PageProps<"/brand/[slug]/shortlist">) {
  await connection(); // per-request data
  const { slug } = await params;
  const ctx = await brandFor(slug);
  if (!ctx) notFound();
  const rows = await getShortlist(ctx.brand.id);
  const b = `/brand/${slug}`;
  return (
    <>
      <PageHead title="Shortlist" sub="Clubs and players you are considering. Send an offer when you are ready." />
      {!rows.length ? <Empty title="Your shortlist is empty" body="Use the star next to a club or player to save them here." action={<div className="flex gap-2"><Link href={`${b}/clubs`} className={btnLime}>Find clubs</Link><Link href={`${b}/players`} className={btnGhost}>Find players</Link></div>} /> : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{rows.map((r) => {
          const kind = r.clubId ? "club" : "player"; const id = (r.clubId ?? r.playerId)!; const name = (r.clubId ? r.clubName : r.playerName) ?? "";
          return (
            <li key={r.id} className="flex flex-col rounded-lg border border-black/10 bg-white p-4">
              <div className="flex items-start gap-3">
                <Avatar name={name} src={(r.clubId ? r.logoKey : r.photoKey) ? `/media/${r.clubId ? r.logoKey : r.photoKey}` : null} round={kind === "player"} />
                <div className="min-w-0 flex-1"><p className="truncate font-semibold">{name}</p>
                  <p className="truncate text-xs text-black/55">{kind === "club" ? [r.city, r.country].filter(Boolean).join(", ") || "Club" : `${r.position} · ${r.clubName}`}</p></div>
                <span className="rounded bg-[#eef0e7] px-1.5 py-0.5 text-[11px] font-semibold uppercase text-black/55">{kind}</span>
              </div>
              <p className="mt-3 text-sm"><b className="tabular-nums">{compact(r.followers)}</b> <span className="text-black/55">followers</span></p>
              <div className="mt-4 flex gap-2 border-t border-black/5 pt-3">
                <Link href={`${b}/offers/new?${kind}=${id}`} className="inline-flex h-8 flex-1 items-center justify-center rounded-md bg-[#14160f] text-xs font-semibold text-white hover:bg-black">Send offer</Link>
                <Link href={kind === "club" ? `/clubs/${r.clubSlug}` : `/players/${id}`} target="_blank" className="inline-flex h-8 items-center rounded-md px-3 text-xs font-semibold ring-1 ring-black/15 hover:bg-black/5">View</Link>
                <ActButton act={toggleShortlist.bind(null, slug, kind, id)} className="inline-flex h-8 items-center rounded-md px-3 text-xs text-black/55 hover:text-red-700">Remove</ActButton>
              </div>
            </li>);
        })}</ul>
      )}
    </>
  );
}
