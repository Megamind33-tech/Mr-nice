import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Avatar, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { FollowToggle } from "@/components/workspace/fan-bits";
import { getUser } from "@/lib/auth";
import { followedClubs, followedPlayers } from "@/lib/fan";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Following | ${BRAND.name}` };

export default async function Following() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/me/following");
  const [clubs, players] = await Promise.all([followedClubs(user.id), followedPlayers(user.id)]);
  return (
    <>
      <PageHead title="Following" sub="Their clips come first in your feed, and you hear when they post." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title={`Clubs (${clubs.length})`} pad={false} className="min-w-0 self-start">
          {clubs.length ? <ul className="divide-y divide-black/5">{clubs.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-4 py-2.5"><Avatar name={c.name} src={c.logoKey ? `/media/${c.logoKey}` : null} />
              <Link href={`/clubs/${c.slug}`} className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold hover:underline">{c.name}</span><span className="block text-xs text-black/55">{c.city ?? "Club"}</span></Link>
              <FollowToggle kind="club" id={c.id} name={c.name} following /></li>))}</ul>
            : <div className="p-4"><Empty title="No clubs yet" body="Follow a club from its website, a video or the clips feed." /></div>}
        </Panel>
        <Panel title={`Players (${players.length})`} pad={false} className="min-w-0 self-start">
          {players.length ? <ul className="divide-y divide-black/5">{players.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-4 py-2.5"><Avatar name={p.name} src={p.photoKey ? `/media/${p.photoKey}` : null} round />
              <Link href={`/players/${p.id}`} className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold hover:underline">{p.name}</span><span className="block truncate text-xs text-black/55">{p.position} · {p.club}</span></Link>
              <FollowToggle kind="player" id={p.id} name={p.name} following /></li>))}</ul>
            : <div className="p-4"><Empty title="No players yet" body="Follow a player from their channel or the clips feed." /></div>}
        </Panel>
      </div>
    </>
  );
}
