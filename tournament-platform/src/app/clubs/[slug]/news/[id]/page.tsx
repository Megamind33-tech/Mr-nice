import { connection } from "next/server";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { D, Wrap, href } from "@/components/club-site/blocks";
import { STOCK, img, longDate } from "@/components/club-site/types";
import { getPost } from "@/lib/site-data";
import { loadSiteClub } from "@/lib/site-club";

export default async function Story({ params }: PageProps<"/clubs/[slug]/news/[id]">) {
  await connection(); // per-request data
  const { slug, id } = await params;
  const club = await loadSiteClub(slug);
  if (!club) notFound();
  const post = await getPost(club.id, id);
  if (!post) notFound();
  return <article><title>{`${post.title} | ${club.name}`}</title>
    <div className="aspect-[21/9] max-h-[520px] w-full overflow-hidden"><img src={img(post.imageKey, STOCK.pitch)} alt="" className="h-full w-full object-cover" /></div>
    <Wrap className="max-w-3xl py-12">
      <span className="px-3 py-1 text-xs font-bold uppercase tracking-widest" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>{post.category}</span>
      <h1 style={D(club.skinId)} className="mt-4 text-4xl leading-tight md:text-6xl">{post.title}</h1>
      <time className="mt-3 block text-sm" style={{ color: "var(--muted)" }}>{longDate(post.createdAt)}</time>
      <div className="mt-8 space-y-5 text-lg leading-relaxed">{post.body.split(/\n{2,}/).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}</div>
      <Link href={href(club, "/news")} className="mt-10 inline-block border-b-2 pb-0.5 text-sm font-bold uppercase tracking-wider" style={{ borderColor: "var(--hi)" }}>All news</Link>
    </Wrap></article>;
}
