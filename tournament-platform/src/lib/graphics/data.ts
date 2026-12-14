import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { getPublicSquad } from "@/lib/data";

/** The club's saved graphics, most recently changed first. */
export async function clubGraphics(clubId: string) {
  return (await getDb()).select({ id: S.graphics.id, name: S.graphics.name, spec: S.graphics.spec, postId: S.graphics.postId, updatedAt: S.graphics.updatedAt })
    .from(S.graphics).where(eq(S.graphics.clubId, clubId)).orderBy(desc(S.graphics.updatedAt)).limit(60);
}
export async function clubGraphic(clubId: string, id: string) {
  const [g] = await (await getDb()).select().from(S.graphics).where(and(eq(S.graphics.id, id), eq(S.graphics.clubId, clubId)));
  return g ?? null;
}

/**
 * What the studio can fill in for the club: the squad (with photo and shirt number) and the latest result.
 * A player under 18 is offered only with guardian consent, because a graphic is made to be published.
 */
export async function studioData(clubId: string) {
  const players = (await getPublicSquad(clubId))
    .map((p) => ({ id: p.id, name: p.name, position: p.position ?? "", number: p.shirtNumber ?? null, photoKey: p.photoKey ?? null }));
  const [last] = await (await getDb()).select({ opponent: S.matches.opponentName, us: S.matches.goalsFor, them: S.matches.goalsAgainst, venue: S.matches.venue, competition: S.matches.competition })
    .from(S.matches).where(eq(S.matches.clubId, clubId)).orderBy(desc(S.matches.playedOn)).limit(1);
  return { players, last: last ?? null };
}
