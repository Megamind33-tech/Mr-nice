import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { ChannelForm } from "@/components/workspace/channel-form";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { hasFeature } from "@/lib/billing/server";
import { BRAND } from "@/lib/brand";
import { parsePlayerSocial, SOCIAL_SITES, type SocialSite } from "@/lib/player-rules";
import { teamAccess } from "@/lib/player-team-data";
import { myClips } from "@/lib/player-studio";

export const metadata: Metadata = { title: `Edit a player's channel | ${BRAND.name}`, robots: { index: false } };

/** A social media manager edits the channel of a player who gave them that access. */
export default async function EditFor({ params }: PageProps<"/me/work/[playerId]">) {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/me/work");
  const { playerId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(playerId) || !(await teamAccess(user.id, playerId)).channel) notFound();
  const [p] = await (await getDb()).select().from(S.players).where(eq(S.players.id, playerId));
  if (!p?.userId) notFound();
  const [all, plus] = await Promise.all([myClips(p.id), hasFeature("user", p.userId, "player.profile_plus")]);
  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <p className="text-sm"><Link href="/me/work" className="underline">Work for players</Link></p>
      <h1 className="mk-h mt-2 text-5xl">{p.name}&apos;s channel</h1>
      <p className="mt-2 text-black/65">You edit this as {p.name}&apos;s social media manager. They can remove your access at any time.</p>
      <div className="mt-6 rounded-lg bg-white p-5 ring-1 ring-black/10">
        <ChannelForm forPlayer={p.id}
          v={{ headline: p.headline ?? "", bio: p.bio ?? "", photoKey: p.photoKey, pinnedClipId: p.pinnedClipId ?? "", social: parsePlayerSocial(p.social) as Record<string, string> }}
          clips={all.filter((c) => !c.hidden).map((c) => [c.id, `${c.caption} (${c.views} views)`])} plus={plus}
          sites={(Object.keys(SOCIAL_SITES) as SocialSite[]).map((k) => [k, SOCIAL_SITES[k][0], `https://${k}.com/name`])} />
      </div>
    </main>
  );
}
