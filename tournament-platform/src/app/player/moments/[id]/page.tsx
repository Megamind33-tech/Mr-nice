import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { PageHead } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { myPlayer } from "@/lib/player-studio";
import { getPlayerMoment } from "@/lib/analysis-data";
import { fmtClock } from "@/lib/analysis";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `A moment from your game | ${BRAND.name}`, robots: { index: false } };

/** One moment from a video, played inside the player's own studio. Not a public link: only the player it is about can open it. */
export default async function Moment({ params }: PageProps<"/player/moments/[id]">) {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/me");
  const { id } = await params;
  const row = await getPlayerMoment(id, me.p.id);
  if (!row) notFound();
  const { tag, job } = row;
  return (
    <>
      <Link href="/player/data" className="mb-3 inline-flex items-center gap-1.5 text-sm text-black/60 hover:text-black"><ArrowLeft className="size-4" />My game data</Link>
      <PageHead title={tag.label} sub={`${job.title} · ${fmtClock(tag.startSec)} to ${fmtClock(tag.endSec)}${job.matchId ? "" : " · training, only you and your club can see this"}`} />
      <div className="max-w-3xl overflow-hidden bg-black">
        {job.videoRemovedAt ? <p className="grid aspect-video place-items-center bg-black/90 px-6 text-center text-sm text-white/70">This match video was deleted after the retention period. Your numbers and ratings are kept.</p> : (
          <video src={`/api/analysis/moment/${tag.id}/video#t=${tag.startSec},${tag.endSec}`} controls playsInline loop autoPlay muted className="aspect-video w-full" />
        )}
      </div>
      {tag.note && <p className="mt-4 max-w-3xl border-l-4 border-black bg-black/5 px-3 py-2 text-sm"><b>Coach&apos;s note: </b>{tag.note}</p>}
      <p className="mt-4 text-xs text-black/50">Tap play, and use the speaker button for sound.</p>
    </>
  );
}
