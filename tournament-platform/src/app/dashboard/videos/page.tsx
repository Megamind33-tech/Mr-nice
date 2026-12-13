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
import { WsForm } from "@/components/workspace/forms";
import { setVideoPass, setVideoPrice } from "@/app/actions/media";
import { getDb, schema as S } from "@/db";
import { and, eq, gt, sql } from "drizzle-orm";
import { formatMoney } from "@/lib/billing/rules";
import { PASS_DAYS, PASS_MAX_MINOR, passLabel, PPV_MAX_MINOR, PPV_MIN_MINOR } from "@/lib/media-earnings";

export const metadata: Metadata = { title: `Videos and clips | ${BRAND.name}` };
const dur = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "-");
const STATE: Record<string, [string, string]> = { processing: ["Processing", "bg-amber-100 text-amber-900"], failed: ["Processing failed", "bg-red-100 text-red-800"] };

export default async function Videos() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login");
  const [videos, clips] = await Promise.all([clubVideos(ctx.club.id), clubClips(ctx.club.id)]);
  const [{ active }] = await (await getDb()).select({ active: sql<number>`count(distinct ${S.videoPasses.userId})::int` }).from(S.videoPasses)
    .where(and(eq(S.videoPasses.clubId, ctx.club.id), eq(S.videoPasses.status, "paid"), gt(S.videoPasses.endsAt, new Date())));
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
      <div className="mt-6"><Panel title="Season pass">
        <p className="text-sm text-black/65">{ctx.club.videoPassPriceMinor === null ? "No season pass on sale. A pass lets a fan watch all your pay-to-watch videos, including new ones, for a set time." : `On sale: ${formatMoney(ctx.club.videoPassPriceMinor, ctx.club.currency)} for ${passLabel(ctx.club.videoPassDays ?? 0)}. ${active} fan${active === 1 ? " has" : "s have"} a running pass.`}</p>
        <WsForm action={setVideoPass} submit="Save season pass" saved="Season pass saved." className="mt-3 grid max-w-md gap-3 sm:grid-cols-2">
          <label className="grid gap-1.5 text-[13px] font-semibold text-black/75">Price ({ctx.club.currency})
            <input name="price" inputMode="decimal" defaultValue={ctx.club.videoPassPriceMinor === null ? "" : (ctx.club.videoPassPriceMinor / 100).toFixed(2)} placeholder="Empty: not on sale" className="h-10 rounded-md border border-black/15 px-3 font-normal" /></label>
          <label className="grid gap-1.5 text-[13px] font-semibold text-black/75">Lasts
            <select name="days" defaultValue={String(ctx.club.videoPassDays ?? 365)} className="h-10 rounded-md border border-black/15 px-3 font-normal">{PASS_DAYS.map((d) => <option key={d} value={d}>{passLabel(d)}</option>)}</select></label>
          <p className="text-xs text-black/55 sm:col-span-2">{formatMoney(PPV_MIN_MINOR, ctx.club.currency)} to {formatMoney(PASS_MAX_MINOR, ctx.club.currency)}. Changes apply to new passes only. Leave the price empty to stop selling passes. Free videos stay free.</p>
        </WsForm>
      </Panel></div>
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
                <details className="w-full text-sm">
                  <summary className="cursor-pointer text-xs font-semibold text-black/70">{v.priceMinor === null ? "Free to watch · Set a price" : `Pay to watch: ${formatMoney(v.priceMinor, ctx.club.currency)} · ${v.sales} sold`}</summary>
                  <WsForm action={setVideoPrice.bind(null, v.id)} submit="Save price" saved="Price saved." className="mt-3 grid max-w-sm gap-3">
                    <label className="grid gap-1.5 text-[13px] font-semibold text-black/75">Price ({ctx.club.currency})
                      <input name="price" inputMode="decimal" defaultValue={v.priceMinor === null ? "" : (v.priceMinor / 100).toFixed(2)} placeholder="Leave empty to keep it free" className="h-10 rounded-md border border-black/15 px-3 font-normal" /></label>
                    <p className="text-xs text-black/55">{formatMoney(PPV_MIN_MINOR, ctx.club.currency)} to {formatMoney(PPV_MAX_MINOR, ctx.club.currency)}. Fans pay once to watch; you get it less the media fee and the provider&apos;s fee. Leave empty to make it free.</p>
                  </WsForm>
                </details>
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
