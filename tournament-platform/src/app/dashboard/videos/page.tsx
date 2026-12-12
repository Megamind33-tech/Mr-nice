import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Eye, Film, Scissors, Video } from "lucide-react";
import { btnLime, Empty, PageHead, Panel, Stat } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { clubClips, clubForUser, clubVideos } from "@/lib/club-studio";
import { compact } from "@/lib/sponsor";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Videos and clips | ${BRAND.name}` };
const dur = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "-");
const STATE: Record<string, [string, string]> = { processing: ["Processing", "bg-amber-100 text-amber-900"], failed: ["Processing failed", "bg-red-100 text-red-800"] };

export default async function Videos() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login");
  const [videos, clips] = await Promise.all([clubVideos(ctx.club.id), clubClips(ctx.club.id)]);
  const views = videos.reduce((n, v) => n + v.views, 0), clipViews = clips.reduce((n, c) => n + c.views, 0);
  const watched = clips.reduce((n, c) => n + c.completions, 0);
  return (
    <>
      <PageHead title="Videos and clips" sub="Full match videos and the short clips you cut from them for the feed."
        actions={<Link href="/dashboard/results" className={btnLime}>Add video to a result</Link>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Match videos" value={videos.length} icon={Video} />
        <Stat label="Video views" value={compact(views)} icon={Eye} />
        <Stat label="Clips" value={clips.length} icon={Scissors} />
        <Stat label="Clip views" value={compact(clipViews)} icon={Film} hint={clipViews ? `${Math.round((watched / clipViews) * 100)}% watched to the end` : undefined} />
      </div>
      <div className="mt-6 grid gap-6 2xl:grid-cols-2">
        <Panel title="Match videos" pad={false}>
          {!videos.length ? <div className="p-4"><Empty title="No videos yet" body="Open a recorded result and upload the match video on its page. Open a video to cut clips from it." /></div> : (
            <ul className="divide-y divide-black/5">{videos.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <div className="min-w-0 flex-1"><Link href={`/watch/${v.id}`} className="font-semibold hover:underline">{v.title || `vs ${v.opponent} ${v.goalsFor}-${v.goalsAgainst}`}</Link>
                  <p className="text-xs text-black/55">{v.playedOn} · {dur(v.durationSec)} · {v.clips} clip{v.clips === 1 ? "" : "s"}</p></div>
                {v.hidden && <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-800">Taken down</span>}
                {STATE[v.processing] && <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATE[v.processing][1]}`}>{STATE[v.processing][0]}</span>}
                <span className="w-20 text-right tabular-nums text-black/70">{compact(v.views)} views</span>
                <Link href={`/watch/${v.id}`} className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold ring-1 ring-black/15 hover:bg-black/5"><Scissors className="size-3.5" />Cut clips</Link>
              </li>))}</ul>
          )}
        </Panel>
        <Panel title="Clips in the feed" pad={false}>
          {!clips.length ? <p className="px-4 py-6 text-center text-sm text-black/55">No clips yet. Open a match video and press &ldquo;Make a clip&rdquo;.</p> : (
            <table className="w-full text-sm">
              <thead className="border-b border-black/10 bg-[#fafbf7] text-left text-xs text-black/55"><tr><th className="px-4 py-2 font-medium">Clip</th><th className="px-3 py-2 text-right font-medium">Views</th><th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Likes</th><th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Watched to end</th></tr></thead>
              <tbody className="divide-y divide-black/5">{clips.map((c) => (
                <tr key={c.id}><td className="px-4 py-2.5"><Link href={`/watch/${c.videoId}?t=${c.startSec}`} className="line-clamp-1 font-medium hover:underline">{c.caption}</Link>
                  <span className="text-xs text-black/50">{c.endSec - c.startSec}s{c.hidden ? " · hidden" : ""}</span></td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{compact(c.views)}</td>
                  <td className="hidden px-3 py-2.5 text-right tabular-nums sm:table-cell">{compact(c.likes)}</td>
                  <td className="hidden px-3 py-2.5 text-right tabular-nums sm:table-cell">{c.views ? `${Math.round((c.completions / c.views) * 100)}%` : "-"}</td></tr>))}</tbody>
            </table>
          )}
        </Panel>
      </div>
    </>
  );
}
