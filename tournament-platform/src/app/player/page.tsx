import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Check, Circle, Eye, Goal, Heart, Timer } from "lucide-react";
import { Bars, btnGhost, btnLime, Empty, PageHead, Panel, Stat } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { followerWeeks, myClips, myMatches, myPlayer, playerStats } from "@/lib/player-studio";
import { parsePlayerSocial, watchThrough } from "@/lib/player-rules";
import { compact } from "@/lib/sponsor";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Player studio | ${BRAND.name}` };
const wk = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function PlayerOverview() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/me");
  const { p } = me;
  const [s, weeks, clips, matches] = await Promise.all([playerStats(p.id), followerWeeks(p.id), myClips(p.id), myMatches(p.id, 5)]);
  const wt = watchThrough(s.views, s.completions);
  const social = parsePlayerSocial(p.social);
  const steps: [boolean, string][] = [
    [Boolean(p.photoKey), "Add a profile photo"], [Boolean(p.headline), "Write a one-line headline"], [Boolean(p.bio), "Tell fans about yourself"],
    [Object.keys(social).length > 0, "Link your social accounts"], [Boolean(p.pinnedClipId), "Pin your best clip"],
  ];
  const done = steps.filter(([d]) => d).length;
  const top = [...clips].filter((c) => !c.hidden).sort((a, b) => b.views - a.views).slice(0, 5);
  return (
    <>
      <PageHead title={`Hi, ${p.name.split(" ")[0]}`} sub={`${me.club} · ${p.position}${p.shirtNumber != null ? ` · #${p.shirtNumber}` : ""}`}
        actions={<><Link href={`/players/${p.id}`} target="_blank" className={btnGhost}>View my channel</Link><Link href="/player/channel" className={btnLime}>Edit channel</Link></>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Followers" value={compact(s.followers)} icon={Heart} hint={`+${s.new7} this week · +${s.new30} in 30 days`} />
        <Stat label="Clip views" value={compact(s.views)} icon={Eye} hint={`${s.clips} clip${s.clips === 1 ? "" : "s"} · ${compact(s.likes)} likes`} />
        <Stat label="Watched to the end" value={wt === null ? "-" : `${wt}%`} icon={Timer} hint={`${s.watchHours.toFixed(1)} hours watched`} />
        <Stat label="Goals" value={s.goals} icon={Goal} hint={`${s.assists} assists in ${s.matches} confirmed match${s.matches === 1 ? "" : "es"}`} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <div className="grid min-w-0 content-start gap-6">
          <Panel title="New followers per week">
            <Bars label="New followers per week" data={weeks.map((w) => ({ label: wk(w.week), value: w.n, title: `Week of ${wk(w.week)}` }))} />
          </Panel>
          <Panel title="Your best clips" pad={false} action={<Link href="/player/clips" className="text-sm text-black/60 hover:text-black hover:underline">All clips</Link>}>
            {top.length ? <ol className="divide-y divide-black/5">{top.map((c, i) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-2.5 text-sm"><span className="w-4 text-xs tabular-nums text-black/40">{i + 1}</span>
                <Link href={`/watch/${c.videoId}?t=${c.startSec}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{c.caption}</Link>
                <span className="tabular-nums text-black/70">{compact(c.views)} views</span>{c.id === p.pinnedClipId && <span className="rounded-full bg-[#c9f53b] px-2 py-0.5 text-[11px] font-semibold">Pinned</span>}</li>))}</ol>
              : <div className="p-4"><Empty title="No clips of you yet" body="Your club cuts clips from match videos and tags the players in them. Ask them to tag you." /></div>}
          </Panel>
        </div>
        <div className="grid min-w-0 content-start gap-6">
          {done < steps.length && <Panel title={`Finish your channel (${done}/${steps.length})`}>
            <div className="mb-3 h-1.5 rounded-full bg-black/5"><div className="h-full rounded-full bg-[#c9f53b]" style={{ width: `${(done / steps.length) * 100}%` }} /></div>
            <ul className="grid gap-1.5 text-sm">{steps.map(([d, t]) => <li key={t} className={`flex items-center gap-2 ${d ? "text-black/45 line-through" : ""}`}>{d ? <Check className="size-4 text-emerald-700" /> : <Circle className="size-4 text-black/30" />}{d ? t : <Link href="/player/channel" className="hover:underline">{t}</Link>}</li>)}</ul>
          </Panel>}
          <Panel title="Recent matches" pad={false}>
            {matches.length ? <ul className="divide-y divide-black/5">{matches.map((m) => (
              <li key={m.id}><Link href={`/matches/${m.id}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-black/[0.02]">
                <span className="w-20 text-xs text-black/50">{m.playedOn}</span><span className="min-w-0 flex-1 truncate">vs {m.opponent} <b className="tabular-nums">{m.goalsFor}-{m.goalsAgainst}</b></span>
                {m.goals > 0 && <span className="text-xs font-semibold">{m.goals} goal{m.goals > 1 ? "s" : ""}</span>}{m.assists > 0 && <span className="text-xs text-black/60">{m.assists} ast</span>}</Link></li>))}</ul>
              : <p className="px-4 py-6 text-center text-sm text-black/55">Matches appear when your club posts a result with you in the line-up.</p>}
          </Panel>
        </div>
      </div>
    </>
  );
}
