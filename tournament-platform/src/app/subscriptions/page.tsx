import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { Avatar, VideoGrid } from "@/components/video-bits";
import { getUser } from "@/lib/auth";
import { listSubscribedVideos, listSubscriptions } from "@/lib/library";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Subscriptions | ${BRAND.name}` };

export default function Page() {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <main className="mx-auto max-w-[96rem] px-5 py-10">
        <h1 className="mk-h text-5xl">Subscriptions</h1>
        <p className="mt-2 text-black/60">The latest videos from the channels you follow.</p>
        <Suspense fallback={<p className="mt-10 text-black/60">Loading...</p>}><Feed /></Suspense>
      </main>
    </div>
  );
}

async function Feed() {
  const user = await getUser();
  if (!user) redirect("/login");
  const [subs, videos] = await Promise.all([listSubscriptions(user.id), listSubscribedVideos(user.id)]);
  if (subs.length === 0) return (
    <div className="mt-10 rounded-2xl border border-dashed border-black/25 p-14 text-center"><p className="mk-h text-3xl">You are not following any channels yet</p><p className="mt-2 text-black/60">Open a video and press Subscribe on a club you like.</p><Link href="/videos" className="mt-6 inline-block rounded-xl bg-[#c9f53b] px-6 py-3 font-medium">Browse videos</Link></div>
  );
  return (
    <>
      <ul className="mt-8 flex gap-5 overflow-x-auto pb-2">{subs.map((s) => <li key={s.id}><Link href={`/channel/${s.slug}`} className="flex w-24 flex-col items-center gap-2 text-center text-xs font-semibold"><Avatar name={s.name} logo={s.logoKey} accent={s.accent} size={64} /><span className="line-clamp-2">{s.name}</span></Link></li>)}</ul>
      <div className="mt-8">{videos.length ? <VideoGrid videos={videos} /> : <p className="rounded-2xl border border-dashed border-black/25 p-12 text-center text-black/60">None of these channels has published a video yet.</p>}</div>
    </>
  );
}
