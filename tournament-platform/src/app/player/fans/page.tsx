import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Heart, TrendingUp, Users } from "lucide-react";
import { Bars, PageHead, Panel, Stat } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { hasFeature } from "@/lib/billing/server";
import { ProLock } from "@/components/workspace/pro-lock";
import { followerWeeks, myPlayer, playerStats } from "@/lib/player-studio";
import { compact } from "@/lib/sponsor";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `My fans | ${BRAND.name}` };
const wk = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function FansPage() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/me");
  const [s, weeks, pro] = await Promise.all([playerStats(me.p.id), followerWeeks(me.p.id), hasFeature("user", user.id, "player.analytics")]);
  const twelve = weeks.reduce((n, w) => n + w.n, 0);
  return (
    <>
      <PageHead title="My fans" sub="People who follow your channel get your new clips first in their feed." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Followers" value={compact(s.followers)} icon={Users} />
        <Stat label="New in 30 days" value={`+${s.new30}`} icon={TrendingUp} hint={`+${s.new7} this week`} />
        <Stat label="Likes on your clips" value={compact(s.likes)} icon={Heart} />
      </div>
      <Panel title={`New followers per week (${twelve} in 12 weeks)`} className="mt-6">
        {pro ? <Bars height={160} label="New followers per week" data={weeks.map((w) => ({ label: wk(w.week), value: w.n, title: `Week of ${wk(w.week)}` }))} /> : <ProLock what="Weekly follower growth" />}
      </Panel>
      <p className="mt-4 text-xs text-black/50">Follower names are private. You see totals only.</p>
    </>
  );
}
