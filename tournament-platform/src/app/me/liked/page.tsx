import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { btnLime, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { getLikedClips } from "@/lib/feed";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Liked clips | ${BRAND.name}` };

export default async function Liked() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/me/liked");
  const clips = await getLikedClips(user.id);
  return (
    <>
      <PageHead title="Liked clips" sub="Clips you liked, newest first." />
      {clips.length ? <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">{clips.map((c) => (
        <li key={c.id} className="min-w-0"><Link href={`/feed?c=${c.id}`} className="block overflow-hidden rounded-lg bg-[#14160f] text-white hover:opacity-90">
          <div className="flex aspect-[9/16] items-end bg-cover bg-center p-2.5" style={c.poster ? { backgroundImage: `linear-gradient(to top, rgba(0,0,0,.85), transparent 60%), url(/media/${c.poster})` } : undefined}>
            <span className="line-clamp-3 text-xs font-semibold">{c.caption}</span></div></Link>
          <p className="mt-1 truncate text-xs text-black/55">{c.clubName}</p></li>))}</ul>
        : <Panel><Empty title="No liked clips" body="Tap the heart on a clip in the feed to keep it here." action={<Link href="/feed" className={btnLime}>Watch clips</Link>} /></Panel>}
    </>
  );
}
