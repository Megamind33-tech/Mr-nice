"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { requireClub } from "@/lib/guard";
import { notifyFollowers } from "@/lib/notify";
import { FORMATS, defaultSpec, formatById, normalizeSpec, specProblem, templateById } from "@/lib/graphics/spec";
import { renderPng, storeImage } from "@/lib/graphics/server";

/**
 * The graphics studio: start a graphic from a template, save it, publish it to the club's news with its picture.
 * Every action needs the media area (owner, admin or secretary).
 */

const UUID = /^[0-9a-f-]{36}$/i;
export type GraphicResult = { ok: true; postId?: string } | { ok?: false; error: string };

const touch = (id?: string) => { revalidatePath("/dashboard/graphics"); if (id) revalidatePath(`/dashboard/graphics/${id}`); };

/** A new graphic from a template, in the club's colours; then into the studio. */
export async function createGraphic(fd: FormData): Promise<void> {
  const club = await requireClub("media");
  const template = String(fd.get("template") ?? "");
  const format = FORMATS.find((f) => f.id === fd.get("format"))?.id ?? "post";
  if (!templateById(template)) redirect("/dashboard/graphics");
  const user = await getUser();
  const spec = defaultSpec(template, format, { name: club.name, accent: club.accent });
  const [row] = await (await getDb()).insert(S.graphics).values({ clubId: club.id, name: `${templateById(template)!.name} · ${formatById(format).label}`, spec, createdBy: user?.id ?? null }).returning({ id: S.graphics.id });
  touch();
  redirect(`/dashboard/graphics/${row.id}`);
}

export async function saveGraphic(id: string, name: string, raw: unknown): Promise<GraphicResult> {
  const club = await requireClub("media");
  if (!UUID.test(id)) return { error: "Graphic not found." };
  const problem = specProblem(raw);
  if (problem) return { error: problem };
  const nm = z.string().trim().min(1, "Name your graphic.").max(80).safeParse(name);
  if (!nm.success) return { error: nm.error.issues[0].message };
  const res = await (await getDb()).update(S.graphics).set({ name: nm.data, spec: normalizeSpec(raw), updatedAt: new Date() }).where(and(eq(S.graphics.id, id), eq(S.graphics.clubId, club.id))).returning({ id: S.graphics.id });
  if (!res.length) return { error: "Graphic not found." };
  touch(id);
  return { ok: true };
}

export async function deleteGraphic(id: string): Promise<void> {
  const club = await requireClub("media");
  if (UUID.test(id)) await (await getDb()).delete(S.graphics).where(and(eq(S.graphics.id, id), eq(S.graphics.clubId, club.id)));
  touch();
  redirect("/dashboard/graphics");
}

const publish = z.object({ title: z.string().trim().min(4, "Add a headline.").max(140), body: z.string().trim().min(10, "Write a sentence or two to go with the picture.").max(8000) });

/** Renders the graphic at full size and publishes it as a news post on the club's website, with the picture as the cover. */
export async function postGraphic(id: string, name: string, raw: unknown, input: { title: string; body: string }): Promise<GraphicResult> {
  const club = await requireClub("media");
  if (!UUID.test(id)) return { error: "Graphic not found." };
  const p = publish.safeParse(input);
  if (!p.success) return { error: p.error.issues[0].message };
  const saved = await saveGraphic(id, name, raw);
  if (!saved.ok) return saved;
  const db = await getDb();
  const [g] = await db.select().from(S.graphics).where(and(eq(S.graphics.id, id), eq(S.graphics.clubId, club.id)));
  if (!g) return { error: "Graphic not found." };
  const spec = normalizeSpec(g.spec);
  const imageKey = await storeImage(await renderPng(spec, formatById(spec.format).w), "png");
  const [post] = await db.insert(S.posts).values({ clubId: club.id, title: p.data.title, category: "News", body: p.data.body, imageKey }).returning({ id: S.posts.id });
  await db.update(S.graphics).set({ postId: post.id }).where(eq(S.graphics.id, id));
  after(() => notifyFollowers(club.id, { kind: "post", title: `${club.name}: ${p.data.title}`, body: p.data.body.slice(0, 160), href: `/clubs/${club.slug}/news/${post.id}` }));
  revalidatePath(`/clubs/${club.slug}`); revalidatePath(`/clubs/${club.slug}/news`); touch(id);
  return { ok: true, postId: post.id };
}
