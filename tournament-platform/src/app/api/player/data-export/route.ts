import { eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { myPlayer } from "@/lib/player-studio";

/** Everything measured from video about the signed-in player, as one JSON file. Only their own. */
export async function GET() {
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) return new Response("Not found", { status: 404 });
  const db = await getDb(), P = S.analysisPlayerStats;
  const stats = await db.select({ s: P, opponent: S.matches.opponentName, playedOn: S.matches.playedOn, title: S.analysisJobs.title })
    .from(P).innerJoin(S.analysisJobs, eq(S.analysisJobs.id, P.jobId)).leftJoin(S.matches, eq(S.matches.id, P.matchId)).where(eq(P.playerId, me.p.id));
  const moments = await db.select().from(S.analysisMoments).where(eq(S.analysisMoments.playerId, me.p.id));
  const questions = await db.select().from(S.analysisChallenges).where(eq(S.analysisChallenges.playerId, me.p.id));
  const body = {
    exportedAt: new Date().toISOString(), player: { id: me.p.id, name: me.p.name },
    appearances: stats.map((r) => ({ kind: r.s.matchId ? "match" : "training", opponent: r.opponent, title: r.title, playedOn: r.playedOn ?? r.s.playedOn, metrics: r.s.metrics, rating: r.s.rating == null ? null : r.s.rating / 10, ratingParts: r.s.ratingParts, ratingReason: r.s.ratingReason, heldBackForCheck: r.s.needsReview, reviewNote: r.s.reviewNote })),
    moments: moments.map((m) => ({ kind: m.kind, label: m.label, startSec: m.startSec, endSec: m.endSec })),
    questions: questions.map((q) => ({ note: q.note, status: q.status, reply: q.reply, asked: q.createdAt })),
  };
  return new Response(JSON.stringify(body, null, 2), { headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="my-game-data.json"', "cache-control": "private, no-store" } });
}
