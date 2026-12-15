import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { myClips, myPlayer } from "@/lib/player-studio";
import { watchThrough } from "@/lib/player-rules";
import { compact } from "@/lib/sponsor";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `My clips | ${BRAND.name}` };

export default async function ClipsPage() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/me");
  const clips = await myClips(me.p.id);
  return (
    <>
      <PageHead title="My clips" sub="Every clip your club has tagged you in, and how each one is doing. Moments your coach marked from match and training video are private to you and are in My game data." />
      <Panel pad={false}>
        {clips.length ? <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
          <thead className="border-b border-black/10 text-left text-xs text-black/50"><tr>
            <th scope="col" className="px-4 py-2 font-medium">Clip</th><th scope="col" className="px-3 py-2 text-right font-medium">Views</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Likes</th><th scope="col" className="px-3 py-2 text-right font-medium">Watched to end</th>
            <th scope="col" className="px-4 py-2 text-right font-medium">Added</th></tr></thead>
          <tbody className="divide-y divide-black/5">{clips.map((c) => { const wt = watchThrough(c.views, c.completions); return (
            <tr key={c.id} className={c.hidden ? "text-black/40" : ""}>
              <td className="max-w-0 px-4 py-2.5"><div className="flex items-center gap-2">
                <Link href={`/watch/${c.videoId}?t=${c.startSec}`} className="truncate font-medium hover:underline">{c.caption}</Link>
                {c.id === me.p.pinnedClipId && <span className="shrink-0 rounded-full bg-[#c9f53b] px-2 py-0.5 text-[11px] font-semibold text-black">Pinned</span>}
                {c.hidden && <span className="shrink-0 rounded-full bg-black/5 px-2 py-0.5 text-[11px]">Hidden</span>}</div>
                <span className="text-xs text-black/45">{c.endSec - c.startSec}s</span></td>
              <td className="px-3 py-2.5 text-right tabular-nums">{compact(c.views)}</td><td className="px-3 py-2.5 text-right tabular-nums">{compact(c.likes)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{wt === null ? "-" : `${wt}%`}</td>
              <td className="px-4 py-2.5 text-right text-black/55">{c.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</td></tr>); })}</tbody>
        </table></div>
          : <div className="p-4"><Empty title="No clips of you yet" body="Your club cuts clips from match videos and tags the players in them. Ask them to tag you." /></div>}
      </Panel>
    </>
  );
}
