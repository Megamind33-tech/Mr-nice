import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Radio } from "lucide-react";
import { Avatar, btnGhost, btnLime, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { ClipRow, FollowToggle } from "@/components/workspace/fan-bits";
import { getUser } from "@/lib/auth";
import { fanFixtures, fanLive, fanResults, followedClubs, followedPlayers, suggestions } from "@/lib/fan";
import { getFollowingClips } from "@/lib/feed";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `My home | ${BRAND.name}` };
const n = (k: number, w: string) => `${k} ${w}${k === 1 ? "" : "s"}`;
const when = (d: Date) => d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function FanHome() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/me");
  const [clubs, players] = await Promise.all([followedClubs(user.id), followedPlayers(user.id)]);
  const ids = clubs.map((c) => c.id);
  const [live, fixtures, results, clips, sugg] = await Promise.all([fanLive(ids), fanFixtures(ids), fanResults(ids), getFollowingClips(user.id, 12), suggestions(user.id, ids, players.map((p) => p.id))]);
  const nothing = !clubs.length && !players.length;
  const onAir = live.filter((l) => l.status === "live");

  return (
    <>
      <PageHead title="My home" sub={nothing ? "Follow clubs and players to fill this page with their matches and clips." : `${clubs.length} club${clubs.length === 1 ? "" : "s"} and ${players.length} player${players.length === 1 ? "" : "s"} you follow.`}
        actions={<Link href="/feed" className={btnLime}>Watch clips</Link>} />
      {onAir.length > 0 && <div className="mb-6 grid gap-3 sm:grid-cols-2">{onAir.map((l) => (
        <Link key={l.id} href={`/live/${l.id}`} className="flex items-center gap-4 rounded-lg bg-[#14160f] p-4 text-white hover:bg-black">
          <span className="flex items-center gap-1.5 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold uppercase"><Radio className="size-3" />Live</span>
          <span className="min-w-0 flex-1 truncate font-semibold">{l.club} v {l.opponent}</span><span className="text-lg font-bold tabular-nums">{l.scoreFor} - {l.scoreAgainst}</span>{l.minute && <span className="text-xs text-white/60">{l.minute}&apos;</span>}</Link>))}</div>}

      {nothing ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Clubs to follow" pad={false} className="min-w-0"><Suggest items={sugg.clubs.map((c) => ({ id: c.id, name: c.name, sub: `${c.city ?? "Club"} · ${n(c.followers, "follower")}`, href: `/clubs/${c.slug}`, img: c.logoKey }))} kind="club" /></Panel>
          <Panel title="Players to follow" pad={false} className="min-w-0"><Suggest items={sugg.players.map((p) => ({ id: p.id, name: p.name, sub: `${p.club} · ${n(p.followers, "follower")}`, href: `/players/${p.id}`, img: p.photoKey }))} kind="player" /></Panel>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
          <div className="grid min-w-0 content-start gap-6">
            <Panel title="New clips from who you follow" action={<Link href="/feed" className="text-sm text-black/60 hover:text-black hover:underline">Open feed</Link>}>
              {clips.length ? <ClipRow clips={clips} /> : <p className="py-4 text-center text-sm text-black/55">No clips yet. They appear here as soon as your clubs post them.</p>}
            </Panel>
            <Panel title="Players you follow" pad={false} action={<Link href="/me/following" className="text-sm text-black/60 hover:text-black hover:underline">Manage</Link>}>
              {players.length ? <ul className="grid sm:grid-cols-2">{players.slice(0, 8).map((p) => (
                <li key={p.id} className="border-b border-black/5"><Link href={`/players/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-black/[0.02]">
                  <Avatar name={p.name} src={p.photoKey ? `/media/${p.photoKey}` : null} round />
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{p.name}</span><span className="block truncate text-xs text-black/55">{p.headline ?? `${p.position} · ${p.club}`}</span></span>
                  {p.newClips > 0 && <span className="rounded-full bg-[#c9f53b] px-2 py-0.5 text-[11px] font-semibold">{p.newClips} new</span>}</Link></li>))}</ul>
                : <div className="p-4"><Empty title="No players yet" body="Follow a player from their channel or the clips feed." /></div>}
            </Panel>
          </div>
          <div className="grid min-w-0 content-start gap-6">
            <Panel title="Coming up" pad={false}>
              {fixtures.length || live.some((l) => l.status === "scheduled") ? <ul className="divide-y divide-black/5">
                {live.filter((l) => l.status === "scheduled").map((l) => (
                  <li key={l.id}><Link href={`/live/${l.id}`} className="block px-4 py-2.5 text-sm hover:bg-black/[0.02]"><span className="block text-xs text-black/55">{when(l.startsAt)} · streamed live</span><span className="font-medium">{l.club} v {l.opponent}</span></Link></li>))}
                {fixtures.map((f) => (
                  <li key={f.id}><Link href={`/competitions/${f.editionId}`} className="block px-4 py-2.5 text-sm hover:bg-black/[0.02]"><span className="block text-xs text-black/55">{f.kickoffAt && when(f.kickoffAt)} · {f.competition}</span><span className="font-medium">{f.home} v {f.away}</span></Link></li>))}
              </ul> : <p className="px-4 py-6 text-center text-sm text-black/55">No dated matches ahead for your clubs.</p>}
            </Panel>
            <Panel title="Latest results" pad={false}>
              {results.length ? <ul className="divide-y divide-black/5">{results.map((r) => (
                <li key={r.id}><Link href={`/matches/${r.id}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-black/[0.02]">
                  <span className="min-w-0 flex-1 truncate">{r.club} v {r.opponent}</span><b className="tabular-nums">{r.goalsFor} - {r.goalsAgainst}</b><span className="w-20 text-right text-xs text-black/50">{r.playedOn}</span></Link></li>))}</ul>
                : <p className="px-4 py-6 text-center text-sm text-black/55">No confirmed results from your clubs yet.</p>}
            </Panel>
            {clubs.length < 3 && sugg.clubs.length > 0 && <Panel title="More clubs to follow" pad={false}><Suggest items={sugg.clubs.slice(0, 3).map((c) => ({ id: c.id, name: c.name, sub: n(c.followers, "follower"), href: `/clubs/${c.slug}`, img: c.logoKey }))} kind="club" /></Panel>}
          </div>
        </div>
      )}
      {nothing && <p className="mt-6 text-sm text-black/55">Or just start watching: <Link href="/feed" className="font-semibold text-black underline">the clips feed</Link> learns what you like. <Link href="/live" className={`${btnGhost} ml-2`}>Live matches</Link></p>}
    </>
  );
}

function Suggest({ items, kind }: { items: { id: string; name: string; sub: string; href: string; img: string | null }[]; kind: "club" | "player" }) {
  if (!items.length) return <p className="px-4 py-6 text-center text-sm text-black/55">Nothing to suggest yet.</p>;
  return (
    <ul className="divide-y divide-black/5">{items.map((i) => (
      <li key={i.id} className="flex items-center gap-3 px-4 py-2.5">
        <Avatar name={i.name} src={i.img ? `/media/${i.img}` : null} round={kind === "player"} />
        <Link href={i.href} className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold hover:underline">{i.name}</span><span className="block truncate text-xs text-black/55">{i.sub}</span></Link>
        <FollowToggle kind={kind} id={i.id} name={i.name} following={false} />
      </li>))}</ul>
  );
}
