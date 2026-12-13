import "server-only";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { scoreFinalists, type Stage } from "@/lib/awards";

export type Edition = typeof S.awardEditions.$inferSelect & { stage: Stage };

/** The edition the public site leads with: the newest one that isn't a draft. */
export async function currentEdition(): Promise<Edition | null> {
  const [e] = await (await getDb()).select().from(S.awardEditions).where(ne(S.awardEditions.stage, "draft")).orderBy(desc(S.awardEditions.createdAt)).limit(1);
  return (e as Edition) ?? null;
}
export async function editionBySlug(slug: string, includeDraft = false): Promise<Edition | null> {
  const [e] = await (await getDb()).select().from(S.awardEditions).where(eq(S.awardEditions.slug, slug));
  return e && (includeDraft || e.stage !== "draft") ? (e as Edition) : null;
}
export async function allEditions() {
  return (await getDb()).select().from(S.awardEditions).orderBy(desc(S.awardEditions.createdAt));
}
export async function pastEditions() {
  return (await getDb()).select().from(S.awardEditions).where(eq(S.awardEditions.stage, "results")).orderBy(desc(S.awardEditions.createdAt));
}

export async function categories(editionId: string) {
  return (await getDb()).select().from(S.awardCategories).where(eq(S.awardCategories.editionId, editionId)).orderBy(asc(S.awardCategories.position), asc(S.awardCategories.name));
}
export async function category(editionId: string, slug: string) {
  const [c] = await (await getDb()).select().from(S.awardCategories).where(and(eq(S.awardCategories.editionId, editionId), eq(S.awardCategories.slug, slug)));
  return c ?? null;
}

export async function finalists(categoryIds: string[]) {
  if (!categoryIds.length) return [];
  return (await getDb()).select().from(S.awardFinalists).where(inArray(S.awardFinalists.categoryId, categoryIds)).orderBy(asc(S.awardFinalists.position), asc(S.awardFinalists.name));
}

export async function myVotes(userId: string, categoryIds: string[]) {
  if (!categoryIds.length) return new Map<string, string>();
  const rows = await (await getDb()).select().from(S.awardVotes).where(and(eq(S.awardVotes.userId, userId), inArray(S.awardVotes.categoryId, categoryIds)));
  return new Map(rows.map((r) => [r.categoryId, r.finalistId]));
}

export async function myNominations(userId: string, categoryIds: string[]) {
  if (!categoryIds.length) return [];
  return (await getDb()).select().from(S.awardNominations).where(and(eq(S.awardNominations.userId, userId), inArray(S.awardNominations.categoryId, categoryIds))).orderBy(desc(S.awardNominations.createdAt));
}

/** Per-category counts that are safe to show at any stage: how many nominations and votes, never who leads. */
export async function participation(categoryIds: string[]) {
  if (!categoryIds.length) return { nominations: {} as Record<string, number>, votes: {} as Record<string, number> };
  const db = await getDb();
  const [n, v] = await Promise.all([
    db.select({ c: S.awardNominations.categoryId, n: sql<number>`count(*)::int` }).from(S.awardNominations).where(inArray(S.awardNominations.categoryId, categoryIds)).groupBy(S.awardNominations.categoryId),
    db.select({ c: S.awardVotes.categoryId, n: sql<number>`count(*)::int` }).from(S.awardVotes).where(inArray(S.awardVotes.categoryId, categoryIds)).groupBy(S.awardVotes.categoryId),
  ]);
  return { nominations: Object.fromEntries(n.map((r) => [r.c, r.n])), votes: Object.fromEntries(v.map((r) => [r.c, r.n])) };
}

/** For the panel: nominees grouped, with how many fans nominated each and a few reasons. */
export async function nominationTally(categoryId: string) {
  const db = await getDb();
  const rows = await db.select().from(S.awardNominations).where(and(eq(S.awardNominations.categoryId, categoryId), eq(S.awardNominations.hidden, false))).orderBy(asc(S.awardNominations.createdAt));
  const by = new Map<string, { key: string; name: string; link: string | null; count: number; reasons: { id: string; text: string }[] }>();
  for (const r of rows) {
    const g = by.get(r.nomineeKey) ?? { key: r.nomineeKey, name: r.nomineeName, link: r.link, count: 0, reasons: [] };
    g.count++; if (g.reasons.length < 3) g.reasons.push({ id: r.id, text: r.reason });
    by.set(r.nomineeKey, g);
  }
  return [...by.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Scores for one edition's categories. Callers show these only when the edition is at "results" (or to admins). */
export async function results(edition: Edition, cats: { id: string }[]) {
  const ids = cats.map((c) => c.id);
  const [fin, counts] = await Promise.all([finalists(ids), ids.length ? (await getDb()).select({ f: S.awardVotes.finalistId, n: sql<number>`count(*)::int` }).from(S.awardVotes).where(inArray(S.awardVotes.categoryId, ids)).groupBy(S.awardVotes.finalistId) : Promise.resolve([])]);
  const votes = Object.fromEntries(counts.map((c) => [c.f, c.n]));
  return new Map(ids.map((id) => [id, scoreFinalists(fin.filter((f) => f.categoryId === id), votes, edition.juryWeightBp)]));
}

/** Photos for finalists linked to a GSN player or club: the player's photo, or the club's crest. */
export async function nomineeImages(links: (string | null)[]) {
  const db = await getDb();
  const players = links.filter((l): l is string => !!l?.startsWith("/players/")).map((l) => l.slice(9)).filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  const clubs = links.filter((l): l is string => !!l?.startsWith("/clubs/")).map((l) => l.slice(7));
  const [p, c] = await Promise.all([
    players.length ? db.select({ id: S.players.id, k: S.players.photoKey }).from(S.players).where(inArray(S.players.id, players)) : Promise.resolve([]),
    clubs.length ? db.select({ slug: S.clubs.slug, k: S.clubs.logoKey }).from(S.clubs).where(inArray(S.clubs.slug, clubs)) : Promise.resolve([]),
  ]);
  const m = new Map<string, string>();
  for (const r of p) if (r.k) m.set(`/players/${r.id}`, `/media/${r.k}`);
  for (const r of c) if (r.k) m.set(`/clubs/${r.slug}`, `/media/${r.k}`);
  return m;
}
