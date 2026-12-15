import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getSharedPlaylist } from "@/lib/analysis-data";
import { PlaylistPlayer } from "@/components/analysis/playlist-player";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Match clips | ${BRAND.name}`, robots: { index: false, follow: false } };

/** Reads the database on every request, so the page is not prerendered. */
export const instant = false;

/** What a player sees when the coach sends several clips at once: they play in order, each with its note. */
export default async function SharedPlaylist({ params }: PageProps<"/clip/p/[token]">) {
  await connection();
  const { token } = await params;
  const row = await getSharedPlaylist(token);
  if (!row) notFound();
  return (
    <main className="min-h-screen bg-[#07090d] px-4 py-8 text-white">
      <div className="mx-auto max-w-3xl">
        <p className="text-[11px] font-semibold uppercase tracking-[.16em] text-[#c9f53b]">{row.tags.find((t) => t.forPlayer)?.forPlayer ? `Clips for ${row.tags.find((t) => t.forPlayer)?.forPlayer}` : "Clips from your coach"}</p>
        <h1 className="mb-5 mt-1 font-[family-name:var(--font-display)] text-4xl font-bold uppercase leading-none tracking-wide">{row.job.title}</h1>
        {row.job.videoRemovedAt ? <p className="px-2 py-10 text-center text-sm text-white/70">This match video was deleted after the retention period, so the clips can no longer play.</p> : (
          <PlaylistPlayer token={token} clips={row.tags.map((t) => ({ id: t.id, label: t.label, note: t.note, startSec: t.startSec, endSec: t.endSec }))} />
        )}
        <p className="mt-6 text-xs text-white/35">This link shows only these clips. Tap play, and use the speaker button for sound.</p>
      </div>
    </main>
  );
}
