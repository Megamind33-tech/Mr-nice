import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/workspace/ui";
import { StoryEditor, type StoryValues } from "@/components/story-editor";
import { requireSeat } from "@/lib/guard";
import { getPost } from "@/lib/site-data";
import { storyBlocks } from "@/lib/site/story";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Story | ${BRAND.name}` };

export default async function StoryPage({ params }: PageProps<"/dashboard/site/news/[id]">) {
  await connection();
  const { id } = await params;
  const { club } = await requireSeat("media");
  let v: StoryValues = { id: "", title: "", category: "News", imageKey: "", excerpt: "", status: "draft", publishAt: "", blocks: [] };
  if (id !== "new") {
    const p = await getPost(club.id, id, { all: true });
    if (!p) notFound();
    const status = p.status === "scheduled" ? "scheduled" : p.status === "draft" ? "draft" : "published";
    v = { id: p.id, title: p.title, category: p.category, imageKey: p.imageKey ?? "", excerpt: p.excerpt ?? "", status, publishAt: status === "scheduled" && p.publishAt ? p.publishAt.toISOString().slice(0, 16) : "", blocks: storyBlocks(p) };
  }
  return (
    <>
      <PageHead title={id === "new" ? "Write a story" : "Edit story"} crumbs={[["News", "/dashboard/site/news"], [id === "new" ? "New" : "Edit"]]} />
      <StoryEditor key={v.id || "new"} v={v} clubSlug={club.slug} />
    </>
  );
}
