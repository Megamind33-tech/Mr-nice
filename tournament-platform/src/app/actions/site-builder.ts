"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { requireClub } from "@/lib/guard";
import { docProblem, normalizeDoc, type SiteDoc } from "@/lib/site/spec";
import { STARTERS, starterDoc, type StarterId } from "@/lib/site/designs";

/** The website builder. Seat: media (owner, admin, secretary, media). The draft is private to the club; publishing copies it to what fans see. */
export type BuilderResult = { ok: true; at: number } | { ok?: false; error: string };

const touch = (slug: string) => { revalidatePath("/dashboard/site/builder"); revalidatePath(`/clubs/${slug}`, "layout"); };

export async function startSite(starter: string): Promise<BuilderResult> {
  const club = await requireClub("media");
  const kind = (STARTERS.find((s) => s.id === starter)?.id ?? "stadium") as StarterId;
  const doc = starterDoc(kind, { name: club.name, accent: club.accent ?? "#c9f53b", tagline: club.tagline });
  await (await getDb()).insert(S.clubSites).values({ clubId: club.id, draft: doc }).onConflictDoNothing();
  touch(club.slug);
  return { ok: true, at: Date.now() };
}

export async function saveDraft(raw: unknown): Promise<BuilderResult> {
  const club = await requireClub("media");
  const problem = docProblem(raw);
  if (problem) return { error: problem };
  const doc = normalizeDoc(raw);
  const db = await getDb();
  const done = await db.update(S.clubSites).set({ draft: doc, updatedAt: new Date() }).where(eq(S.clubSites.clubId, club.id)).returning({ id: S.clubSites.clubId });
  if (!done.length) return { error: "Start your site first." };
  return { ok: true, at: Date.now() };
}

export async function publishSite(raw: unknown): Promise<BuilderResult> {
  const club = await requireClub("media");
  const problem = docProblem(raw);
  if (problem) return { error: problem };
  const doc: SiteDoc = normalizeDoc(raw);
  const done = await (await getDb()).update(S.clubSites).set({ draft: doc, published: doc, publishedAt: new Date(), updatedAt: new Date() }).where(eq(S.clubSites.clubId, club.id)).returning({ id: S.clubSites.clubId });
  if (!done.length) return { error: "Start your site first." };
  touch(club.slug);
  return { ok: true, at: Date.now() };
}

/** Go back to the club's classic look. The draft is kept so publishing again brings it back. */
export async function unpublishSite(): Promise<BuilderResult> {
  const club = await requireClub("media");
  await (await getDb()).update(S.clubSites).set({ published: null, publishedAt: null }).where(eq(S.clubSites.clubId, club.id));
  touch(club.slug);
  return { ok: true, at: Date.now() };
}
