import { connection } from "next/server";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { D, Wrap, href } from "@/components/club-site/blocks";
import { STOCK, img, longDate } from "@/components/club-site/types";
import { StoryBlocks } from "@/components/club-site/story-blocks";
import { appUrl } from "@/lib/email";
import { excerptOf, readMinutes, storyBlocks } from "@/lib/site/story";
import { getPost } from "@/lib/site-data";
import { loadSiteClub } from "@/lib/site-club";

export default async function Story({ params }: PageProps<"/clubs/[slug]/news/[id]">) {
  await connection(); // per-request data
  const { slug, id } = await params;
  const club = await loadSiteClub(slug);
  if (!club) notFound();
  const post = await getPost(club.id, id);
  if (!post) notFound();
  const summary = excerptOf(post.excerpt, post.body), share = post.imageKey ? `${appUrl()}/media/${post.imageKey}` : null;
  return <article><title>{`${post.title} | ${club.name}`}</title>
    <meta name="description" content={summary} /><meta property="og:title" content={post.title} /><meta property="og:description" content={summary} /><meta property="og:type" content="article" />{share && <meta property="og:image" content={share} />}<meta name="twitter:card" content={share ? "summary_large_image" : "summary"} />
    <div className="aspect-[21/9] max-h-[520px] w-full overflow-hidden"><img src={img(post.imageKey, STOCK.pitch)} alt="" className="h-full w-full object-cover" /></div>
    <Wrap className="max-w-3xl py-12">
      <span className="px-3 py-1 text-xs font-bold uppercase tracking-widest" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>{post.category}</span>
      <h1 style={D(club.skinId)} className="mt-4 text-4xl leading-tight md:text-6xl">{post.title}</h1>
      <p className="mt-3 text-sm" style={{ color: "var(--muted)" }}><time>{longDate(post.publishAt ?? post.createdAt)}</time> · {readMinutes(post.body)} min read</p>
      <StoryBlocks blocks={storyBlocks(post)} skin={club.skinId} />
      <Link href={href(club, "/news")} className="mt-10 inline-block border-b-2 pb-0.5 text-sm font-bold uppercase tracking-wider" style={{ borderColor: "var(--hi)" }}>All news</Link>
    </Wrap></article>;
}
