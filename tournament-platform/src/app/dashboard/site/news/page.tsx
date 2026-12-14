import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Plus } from "lucide-react";
import { Empty, PageHead, Panel, btnLime } from "@/components/workspace/ui";
import { removeItem } from "@/app/actions/site";
import { requireSeat } from "@/lib/guard";
import { getPosts } from "@/lib/site-data";
import { longDate } from "@/components/club-site/types";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `News | ${BRAND.name}` };
const BADGE: Record<string, string> = { published: "bg-green-100 text-green-900", scheduled: "bg-blue-100 text-blue-900", draft: "bg-black/10 text-black/70" };

export default async function NewsList() {
  await connection();
  const { club } = await requireSeat("media");
  const posts = await getPosts(club.id, 100, { all: true });
  return (
    <>
      <PageHead title="News" sub="Write stories with photos, quotes and video. Keep them as drafts, publish now, or schedule them. Published stories appear on your website and notify your followers."
        actions={<Link href="/dashboard/site/news/new" className={btnLime}><Plus className="size-4" />Write a story</Link>} />
      <Panel pad={false}>
        {posts.length ? <ul className="divide-y divide-black/5">{posts.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
            <Link href={`/dashboard/site/news/${p.id}`} className="min-w-0 flex-1 hover:underline"><b className="block truncate">{p.title}</b>
              <span className="text-black/55">{p.category} · {longDate(p.publishAt ?? p.createdAt)}</span></Link>
            <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-semibold capitalize ${BADGE[p.status] ?? BADGE.draft}`}>{p.status}</span>
            <form action={removeItem.bind(null, "posts", p.id)}><button className="text-xs text-black/50 underline hover:text-red-700" aria-label={`Remove ${p.title}`}>Remove</button></form>
          </li>))}</ul>
          : <Empty title="No stories yet" body="Your first story is the quickest way to show fans the club is alive." action={<Link href="/dashboard/site/news/new" className={btnLime}>Write a story</Link>} />}
      </Panel>
    </>
  );
}
