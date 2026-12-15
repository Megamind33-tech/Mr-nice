import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getSharedClip } from "@/lib/analysis-data";
import { fmtClock } from "@/lib/analysis";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Match clip | ${BRAND.name}`, robots: { index: false, follow: false } };

const KIND: Record<string, string> = { "Key pass": "The pass that set up a shot.", Assist: "The pass that set up a goal." };

export const instant = false; // read per request, like the report page

/** What a player sees when the coach sends a clip: just that moment, looping, with the coach's note. */
export default async function SharedClip({ params }: PageProps<"/clip/[token]">) {
  await connection();
  const row = await getSharedClip((await params).token);
  if (!row) notFound();
  const { tag, job } = row;
  return (
    <main className="min-h-screen bg-[#07090d] px-4 py-8 text-white">
      <div className="mx-auto max-w-3xl">
        <p className="text-[11px] font-semibold uppercase tracking-[.16em] text-[#c9f53b]">{tag.forPlayer ? `A clip for ${tag.forPlayer}` : "A clip from your coach"}</p>
        <h1 className="mt-1 font-[family-name:var(--font-display)] text-4xl font-bold uppercase leading-none tracking-wide">{tag.label}</h1>
        <p className="mt-1 text-sm text-white/55">{job.title} · {fmtClock(tag.startSec)} to {fmtClock(tag.endSec)}</p>
        {KIND[tag.label] && <p className="mt-3 inline-block border-l-[3px] border-[#c9f53b] bg-white/[.05] px-3 py-1.5 text-sm text-white/80">{KIND[tag.label]}</p>}
        <div className="mt-5 overflow-hidden rounded-2xl bg-black ring-1 ring-white/10">
          {job.videoRemovedAt ? <p className="grid aspect-video place-items-center px-6 text-center text-sm text-white/70">This match video was deleted after the retention period, so the clip can no longer play.</p> : (
            <video src={`/api/analysis/clip/${(await params).token}/video#t=${tag.startSec},${tag.endSec}`} controls playsInline loop autoPlay muted className="aspect-video w-full" />
          )}
        </div>
        {tag.note && <div className="mt-5 rounded-2xl border border-white/10 bg-white/[.05] p-5"><p className="text-[11px] font-semibold uppercase tracking-[.14em] text-white/50">Coach&apos;s note</p><p className="mt-1.5 whitespace-pre-line text-lg leading-snug">{tag.note}</p></div>}
        <p className="mt-6 text-xs text-white/35">This link shows only this clip. Tap play, and use the speaker button for sound.</p>
      </div>
    </main>
  );
}
