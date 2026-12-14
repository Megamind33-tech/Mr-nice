"use server";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { requireClub } from "@/lib/guard";
import { notifyFollowers } from "@/lib/notify";
import { blocksToText, excerptOf, normalizeBlocks } from "@/lib/site/story";

/** The story editor. Seat: media. A story is a draft (only the club sees it), scheduled (goes live at a time), or published. */
export type StoryResult = { ok: true; id: string; status: string } | { ok?: false; error: string };
const UUID = /^[0-9a-f-]{36}$/i;
const key = z.string().regex(/^([A-Za-z0-9][A-Za-z0-9._\/-]{2,199})?$/).refine((k) => !k.includes(".."), "Bad photo.");
const Story = z.object({
  title: z.string().trim().min(3, "Add a headline.").max(140), category: z.string().trim().min(2, "Add a tag, like News.").max(24), imageKey: key, excerpt: z.string().trim().max(240),
  status: z.enum(["draft", "published", "scheduled"]), publishAt: z.string().max(40).optional(), blocks: z.unknown(),
});

export async function saveStory(id: string, raw: unknown): Promise<StoryResult> {
  const club = await requireClub("media");
  const p = Story.safeParse(raw);
  if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data, blocks = normalizeBlocks(d.blocks), text = blocksToText(blocks);
  if (d.status !== "draft" && text.replace(/\s/g, "").length < 20) return { error: "Write a few sentences before publishing." };
  let when: Date | null = null;
  if (d.status === "scheduled") {
    when = new Date(`${d.publishAt ?? ""}${d.publishAt && d.publishAt.length === 16 ? ":00Z" : ""}`);
    if (Number.isNaN(when.getTime())) return { error: "Choose when it should go live." };
    if (when.getTime() < Date.now() + 30_000) return { error: "Pick a time in the future, or publish now." };
  }
  const db = await getDb();
  let prev: { status: string } | undefined;
  if (id) {
    if (!UUID.test(id)) return { error: "Story not found." };
    [prev] = await db.select({ status: S.posts.status }).from(S.posts).where(and(eq(S.posts.id, id), eq(S.posts.clubId, club.id)));
    if (!prev) return { error: "Story not found." };
  }
  const vals = { title: d.title, category: d.category, imageKey: d.imageKey || null, excerpt: d.excerpt || null, blocks, body: text || d.title, status: d.status === "scheduled" ? "scheduled" : d.status, publishAt: when ?? (d.status === "published" ? new Date() : null) };
  let pid = id;
  if (id) await db.update(S.posts).set(vals).where(and(eq(S.posts.id, id), eq(S.posts.clubId, club.id)));
  else [{ id: pid }] = await db.insert(S.posts).values({ clubId: club.id, ...vals }).returning({ id: S.posts.id });
  // Followers hear about a story once, when it first goes live. A scheduled one is announced when its time comes.
  if (d.status === "published" && prev?.status !== "published") after(() => notifyFollowers(club.id, { kind: "post", title: `${club.name}: ${d.title}`, body: excerptOf(d.excerpt, text), href: `/clubs/${club.slug}/news/${pid}` }));
  revalidatePath(`/clubs/${club.slug}`, "layout"); revalidatePath("/dashboard/site/news");
  return { ok: true, id: pid, status: d.status };
}
