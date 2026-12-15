import "server-only";
import { timingSafeEqual } from "node:crypto";
import { Readable } from "node:stream";
import { and, asc, desc, eq, lt, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { storage } from "@/lib/storage";
import { mayShow, publicOk, type TrainingAccess } from "@/lib/analysis-publish";

const J = schema.analysisJobs;

export async function listJobs(clubId: string) {
  const db = await getDb();
  return db.select().from(J).where(eq(J.clubId, clubId)).orderBy(desc(J.createdAt));
}

/** A job, only if it belongs to this club (the id alone never grants access). */
export async function getJob(clubId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const db = await getDb();
  const [row] = await db.select().from(J).where(and(eq(J.id, id), eq(J.clubId, clubId)));
  return row ?? null;
}

/**
 * The job a signed-in person may work on: a club job for someone with a squad seat at that club, or their own footage for a player.
 * `club` is set for a club job and `player` for a player's own footage. Never grants access by id alone.
 */
export async function jobForUser(userId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { clubForArea } = await import("@/lib/club-studio");
  const club = await clubForArea(userId, "squad");
  if (club) { const job = await getJob(club.id, id); if (job) return { job, club, player: null }; }
  const db = await getDb();
  const [pl] = await db.select().from(schema.players).where(eq(schema.players.userId, userId));
  if (!pl) return null;
  const [job] = await db.select().from(J).where(and(eq(J.id, id), eq(J.ownerPlayerId, pl.id)));
  return job ? { job, club: null, player: pl } : null;
}

export async function listOwnJobs(playerId: string) {
  const db = await getDb();
  return db.select().from(J).where(eq(J.ownerPlayerId, playerId)).orderBy(desc(J.createdAt));
}

/** The people a figure can be linked to: a club's squad, or just the player who owns the footage. */
export async function squadFor(job: { clubId: string | null; ownerPlayerId: string | null }) {
  if (job.clubId) { const { getSquad } = await import("@/lib/data"); return getSquad(job.clubId); }
  if (!job.ownerPlayerId) return [];
  return (await getDb()).select().from(schema.players).where(eq(schema.players.id, job.ownerPlayerId));
}

export async function getTags(jobId: string) {
  const db = await getDb();
  return db.select().from(schema.analysisTags).where(eq(schema.analysisTags.jobId, jobId)).orderBy(asc(schema.analysisTags.startSec));
}

/** The worker proves itself with a shared secret. Unset means the feature is off: never open by default. */
export function workerAuthorised(request: Request): boolean {
  const secret = process.env.ANALYSIS_WORKER_TOKEN;
  if (!secret || secret.length < 16) return false;
  const given = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
  const a = Buffer.from(given), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

const STALE_MINUTES = 30;

/** Hands the oldest waiting job to a worker, or null. A job whose worker went silent is put back in the queue first. */
export async function claimJob() {
  const db = await getDb();
  const stale = new Date(Date.now() - STALE_MINUTES * 60_000);
  await db.update(J).set({ status: "queued", message: "Restarted after the worker stopped", updatedAt: new Date() }).where(and(eq(J.status, "tracking"), lt(J.updatedAt, stale)));
  await db.update(J).set({ status: "project_queued", updatedAt: new Date() }).where(and(eq(J.status, "projecting"), lt(J.updatedAt, stale)));
  for (const [from, to] of [["project_queued", "projecting"], ["queued", "tracking"]] as const) {
    for (let tries = 0; tries < 3; tries++) {
      const [next] = await db.select().from(J).where(eq(J.status, from)).orderBy(asc(J.createdAt)).limit(1);
      if (!next) break;
      // The status guard makes two workers racing for one job safe: only one update matches.
      const [got] = await db.update(J).set({ status: to, progress: 0, error: null, stageStartedAt: new Date(), updatedAt: new Date() }).where(and(eq(J.id, next.id), eq(J.status, from))).returning();
      if (got) return { job: got, stage: from === "queued" ? ("track" as const) : ("project" as const) };
    }
  }
  return null;
}

/** Streams a stored file with HTTP Range support, so the player can seek. */
export async function streamStored(request: Request, key: string, mime: string, cache: string) {
  let range: { start: number; end?: number } | undefined;
  const header = request.headers.get("range");
  if (header) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(header);
    if (!m || (m[1] === "" && m[2] === "")) return new Response("Bad range", { status: 416 });
    if (m[1] === "") {
      const probe = await storage.open(key, { start: 0, end: 0 });
      if (!probe) return new Response("Not found", { status: 404 });
      probe.stream.destroy();
      range = { start: Math.max(0, probe.size - Number(m[2])) };
    } else range = { start: Number(m[1]), end: m[2] ? Number(m[2]) : undefined };
  }
  const opened = await storage.open(key, range);
  if (!opened) return new Response(range ? "Range not satisfiable" : "Not found", { status: range ? 416 : 404 });
  const headers: Record<string, string> = {
    "Content-Type": mime, "Accept-Ranges": "bytes", "Content-Length": String(opened.end - opened.start + 1),
    "X-Content-Type-Options": "nosniff", "Cache-Control": cache,
  };
  if (range) headers["Content-Range"] = `bytes ${opened.start}-${opened.end}/${opened.size}`;
  return new Response(Readable.toWeb(opened.stream) as ReadableStream, { status: range ? 206 : 200, headers });
}

export async function removeJobFiles(job: typeof J.$inferSelect) {
  for (const k of [job.videoKey, job.trackingKey, job.analysisKey]) if (k) await storage.remove(k).catch(() => {});
}

export { inArray, sql };

/** A clip reached through its public token. Returns only what a player link may show. */
export async function getSharedClip(token: string) {
  if (!/^[\w-]{20,40}$/.test(token)) return null;
  const db = await getDb();
  const [row] = await db.select({ tag: schema.analysisTags, job: J }).from(schema.analysisTags).innerJoin(J, eq(J.id, schema.analysisTags.jobId)).where(eq(schema.analysisTags.shareToken, token));
  return row ?? null;
}

/** The clips behind a playlist token, in match order, with their video. Null for an unknown token. */
export async function getSharedPlaylist(token: string) {
  if (!/^[\w-]{20,40}$/.test(token)) return null;
  const db = await getDb();
  const rows = await db.select({ tag: schema.analysisTags, job: J }).from(schema.analysisTags).innerJoin(J, eq(J.id, schema.analysisTags.jobId)).where(eq(schema.analysisTags.playlistToken, token)).orderBy(schema.analysisTags.startSec);
  return rows.length ? { job: rows[0].job, tags: rows.map((r) => r.tag) } : null;
}

/** The video behind a public report token. Null for an unknown token. */
export async function getSharedReport(token: string) {
  if (!/^[\w-]{20,40}$/.test(token)) return null;
  const [job] = await (await getDb()).select().from(J).where(eq(J.reportToken, token));
  return job ?? null;
}

/** The worker's result for a job, read from storage. Null when there is none or it cannot be read. */
export async function readAnalysisDoc(job: typeof J.$inferSelect): Promise<unknown | null> {
  const key = job.analysisKey ?? job.trackingKey;
  if (!key) return null;
  const opened = await storage.open(key);
  if (!opened) return null;
  const chunks: Buffer[] = [];
  for await (const c of opened.stream) chunks.push(Buffer.from(c));
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { return null; }
}

/**
 * Names for a public page. A tracked figure gets the linked squad player's name only when that player may appear
 * publicly: not hidden, and 18 or over or with guardian consent. Everyone else is just their shirt number or "A player".
 */
export async function publicNames(job: typeof J.$inferSelect): Promise<(trackId: number) => string> {
  const { ageOn } = await import("@/lib/slug");
  const squad = await squadFor(job);
  const mapping = (job.mapping as Record<string, string> | null) ?? {};
  return (trackId) => {
    const p = squad.find((s) => s.id === mapping[String(trackId)]);
    if (!p) return "A player";
    if (!p.hidden && (ageOn(p.dateOfBirth) >= 18 || p.guardianConsent)) return p.name;
    return p.shirtNumber ? `Player ${p.shirtNumber}` : "A player";
  };
}

export type TeamNumbers = { possession: number | null; goals: number; shots: number; keyPasses: number; won: number; passes: number; distanceKm: number; sprints: number };
export type MatchSummary = { clubId: string; us: TeamNumbers; them: TeamNumbers };

/**
 * What the video analysis found for a match card: the team numbers and each linked player's numbers and data rating.
 * Players who may not appear publicly (hidden, or under 18 without guardian consent) are left out here, once, for every page.
 */
export async function getMatchAnalysis(matchId: string) {
  const db = await getDb(), P = schema.analysisPlayerStats, pl = schema.players;
  const jobs = await db.select({ id: J.id, summary: J.summary, publishedAt: J.publishedAt }).from(J).where(and(eq(J.matchId, matchId), sql`${J.publishedAt} is not null`)).orderBy(desc(J.publishedAt)).limit(1);
  const job = jobs[0];
  if (!job?.summary) return null;
  const rows = await db.select({ stat: P, name: pl.name, position: pl.position, shirt: pl.shirtNumber, dob: pl.dateOfBirth, consent: pl.guardianConsent, hidden: pl.hidden, open: pl.analysisPublic })
    .from(P).innerJoin(pl, eq(pl.id, P.playerId)).where(eq(P.jobId, job.id));
  const players = rows.filter((r) => !r.stat.needsReview && publicOk({ hidden: r.hidden, analysisPublic: r.open, dateOfBirth: r.dob, guardianConsent: r.consent })).map((r) => ({ playerId: r.stat.playerId, name: r.name, position: r.position, shirt: r.shirt, metrics: r.stat.metrics as import("@/lib/player-rating").Metrics, rating: r.stat.rating, parts: (r.stat.ratingParts as import("@/lib/player-rating").Part[] | null) ?? [], reason: r.stat.ratingReason }))
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  return { summary: job.summary as MatchSummary, publishedAt: job.publishedAt, players };
}

/**
 * A player's measured matches, oldest first, with how the club's tracked players average for comparison. Disputed results
 * are left out. Training is included only with `includePrivate`, which only the player's own club may pass: training
 * numbers are for the team and are never shown on a public page.
 */
export async function getPlayerAnalysis(playerId: string, training: TrainingAccess = "none") {
  const db = await getDb(), P = schema.analysisPlayerStats, M = schema.matches;
  const rows = await db.select({ stat: P, playedOn: M.playedOn, opponent: M.opponentName, status: M.status, jobClub: schema.analysisJobs.clubId })
    .from(P).innerJoin(schema.analysisJobs, eq(schema.analysisJobs.id, P.jobId)).leftJoin(M, eq(M.id, P.matchId)).where(eq(P.playerId, playerId));
  const lines = rows
    .filter((r) => mayShow({ matchId: r.stat.matchId, matchStatus: r.status, jobClub: r.jobClub, needsReview: r.stat.needsReview }, training))
    .map((r) => ({
      statId: r.stat.id, matchId: r.stat.matchId, training: !r.stat.matchId, needsReview: r.stat.needsReview, reviewNote: r.stat.reviewNote, playedOn: r.playedOn ?? r.stat.playedOn ?? "", opponent: r.opponent ?? r.stat.label ?? "Training",
      metrics: r.stat.metrics as import("@/lib/player-rating").Metrics, rating: r.stat.rating, parts: (r.stat.ratingParts as import("@/lib/player-rating").Part[] | null) ?? [], reason: r.stat.ratingReason,
    }))
    .sort((a, b) => a.playedOn.localeCompare(b.playedOn));
  if (!lines.length) return null;
  const [mate] = await db.select({ clubId: schema.players.clubId }).from(schema.players).where(eq(schema.players.id, playerId));
  let squadMPerMin: number | null = null;
  if (mate?.clubId) {
    // The comparison is made from matches only, so a public sentence never leans on training numbers.
    const all = await db.select({ m: P.metrics }).from(P).innerJoin(schema.players, eq(schema.players.id, P.playerId)).where(and(eq(schema.players.clubId, mate.clubId), sql`${P.matchId} is not null`));
    const vals = all.map((a) => a.m as import("@/lib/player-rating").Metrics).filter((m) => m.seconds >= 300).map((m) => m.distanceM / (m.seconds / 60));
    if (vals.length >= 5) squadMPerMin = vals.reduce((a, b) => a + b, 0) / vals.length;
  }
  return { lines, squadMPerMin };
}

/** Whether this signed-in user is the account that runs this player's profile. */
export async function isAnalysisPublic(playerId: string): Promise<boolean> {
  const [r] = await (await getDb()).select({ v: schema.players.analysisPublic }).from(schema.players).where(eq(schema.players.id, playerId));
  return r?.v ?? true;
}

export async function isPlayerAccount(playerId: string, userId: string): Promise<boolean> {
  const db = await getDb();
  const [r] = await db.select({ id: schema.players.id }).from(schema.players).where(and(eq(schema.players.id, playerId), eq(schema.players.userId, userId))).limit(1);
  return !!r;
}

export type SquadRatingRow = {
  playerId: string; name: string; position: string; shirt: number | null;
  matches: number; sessions: number; needCheck: number;
  /** Average data rating in tenths, over matches and over training, or null when none was rated. */
  matchRating: number | null; trainingRating: number | null;
  /** Why there is no match rating (for example a goalkeeper in a video where the ball was not tracked), or null. */
  noRatingWhy: string | null;
  kmh: number | null; distanceKm: number | null; topKmh: number | null; sprints: number | null;
};

/**
 * One row per player with video numbers, for the club's own staff. Training is included here (the club sees it),
 * and kept apart from matches so the two are never blended into one number. `teamIds` null means the whole club.
 */
export async function getSquadRatings(clubId: string, teamIds: string[] | null): Promise<SquadRatingRow[]> {
  const db = await getDb(), P = schema.analysisPlayerStats, M = schema.matches, PL = schema.players;
  const rows = await db.select({ stat: P, status: M.status, name: PL.name, position: PL.position, shirt: PL.shirtNumber, jobClub: schema.analysisJobs.clubId })
    .from(P).innerJoin(PL, eq(PL.id, P.playerId)).innerJoin(schema.analysisJobs, eq(schema.analysisJobs.id, P.jobId)).leftJoin(M, eq(M.id, P.matchId)).where(eq(PL.clubId, clubId))
    .orderBy(desc(P.createdAt)).limit(3000); // newest first: a federation-sized club reads a bounded page, not every row ever stored
  let allowed: Set<string> | null = null;
  if (teamIds) {
    const regs = teamIds.length ? await db.select({ id: schema.playerRegistrations.playerId }).from(schema.playerRegistrations)
      .where(and(inArray(schema.playerRegistrations.teamId, teamIds), inArray(schema.playerRegistrations.status, ["pending", "approved"]))) : [];
    allowed = new Set(regs.map((r) => r.id));
  }
  type Met = import("@/lib/player-rating").Metrics;
  const by = new Map<string, typeof rows>(), flagged = new Map<string, number>();
  const names = new Map<string, { name: string; position: string; shirt: number | null }>();
  for (const r of rows) {
    if (allowed && !allowed.has(r.stat.playerId)) continue;
    if (r.stat.matchId && r.status === "disputed") continue;
    if (!r.stat.matchId && r.jobClub !== clubId) continue; // training a player did at an earlier club is not this club's to see
    names.set(r.stat.playerId, { name: r.name, position: r.position, shirt: r.shirt });
    if (r.stat.needsReview) { flagged.set(r.stat.playerId, (flagged.get(r.stat.playerId) ?? 0) + 1); continue; } // counted, never averaged in
    by.set(r.stat.playerId, [...(by.get(r.stat.playerId) ?? []), r]);
  }
  for (const id of flagged.keys()) if (!by.has(id)) by.set(id, []);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const r1 = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);
  const out: SquadRatingRow[] = [];
  for (const [playerId, rs] of by) {
    const seen = rs.filter((r) => (r.stat.metrics as Met).seconds >= 300);
    const m = rs.filter((r) => r.stat.matchId), t = rs.filter((r) => !r.stat.matchId);
    const rated = (xs: typeof rs) => avg(xs.filter((r) => r.stat.rating !== null).map((r) => r.stat.rating as number));
    const mm = (f: (x: Met) => number) => r1(avg(seen.map((r) => f(r.stat.metrics as Met))));
    const mr = rated(m), tr = rated(t);
    out.push({
      playerId, name: names.get(playerId)!.name, position: names.get(playerId)!.position, shirt: names.get(playerId)!.shirt, matches: m.length, sessions: t.length, needCheck: flagged.get(playerId) ?? 0,
      matchRating: mr === null ? null : Math.round(mr), trainingRating: tr === null ? null : Math.round(tr),
      noRatingWhy: mr === null ? ([...m].reverse().find((r) => r.stat.rating === null && r.stat.ratingReason)?.stat.ratingReason ?? null) : null,
      kmh: mm((x) => x.avgKmh), distanceKm: r1(avg(seen.map((r) => (r.stat.metrics as Met).distanceM / 1000))), topKmh: mm((x) => x.topKmh), sprints: mm((x) => x.sprints),
    });
  }
  return out.sort((a, b) => (b.matchRating ?? b.trainingRating ?? 0) - (a.matchRating ?? a.trainingRating ?? 0));
}

export type PlayerMoment = { id: string; label: string; note: string; startSec: number; endSec: number; jobTitle: string; training: boolean; playedOn: string; opponent: string | null; source: "auto" | "coach" };

/**
 * Every moment about this player, newest video first: the ones the system found (goals, shots, assists, key passes,
 * stored when the video's numbers are) and any the coach marked on this player's figure. Private to the player: they are
 * played through the player's own signed-in pages, never a public link, so training moments stay inside the club and
 * the player. Videos whose numbers are held back for a check have none, because the link between figure and player is in doubt.
 */
export async function getPlayerMoments(playerId: string, limit = 80): Promise<PlayerMoment[]> {
  const db = await getDb(), P = schema.analysisPlayerStats, T = schema.analysisTags, M = schema.matches, A = schema.analysisMoments;
  const rows = await db.select({ job: J, matchDate: M.playedOn, opponent: M.opponentName }).from(P)
    .innerJoin(J, eq(J.id, P.jobId)).leftJoin(M, eq(M.id, J.matchId)).where(and(eq(P.playerId, playerId), eq(P.needsReview, false)));
  const mine = new Map(rows.map((r) => [r.job.id, r]));
  if (!mine.size) return [];
  const ids = [...mine.keys()];
  const [auto, tags] = await Promise.all([
    db.select().from(A).where(and(eq(A.playerId, playerId), inArray(A.jobId, ids))),
    db.select().from(T).where(and(inArray(T.jobId, ids), sql`${T.trackId} is not null`)),
  ]);
  const out: PlayerMoment[] = [];
  const push = (id: string, jobId: string, label: string, note: string, startSec: number, endSec: number, source: "auto" | "coach") => {
    const r = mine.get(jobId)!;
    out.push({ id, label, note, startSec, endSec, source, jobTitle: r.job.title, training: !r.job.matchId, playedOn: r.matchDate ?? r.job.createdAt.toISOString().slice(0, 10), opponent: r.opponent });
  };
  for (const m of auto) push(m.id, m.jobId, m.label, m.note, m.startSec, m.endSec, "auto");
  for (const t of tags) if (((mine.get(t.jobId)!.job.mapping as Record<string, string> | null) ?? {})[String(t.trackId)] === playerId) push(t.id, t.jobId, t.label, t.note, t.startSec, t.endSec, "coach");
  return out.sort((a, b) => b.playedOn.localeCompare(a.playedOn) || a.startSec - b.startSec).slice(0, limit);
}

/** One moment, only if it is about this player (see getPlayerMoments). Returns the same shape for both kinds. */
export async function getPlayerMoment(id: string, playerId: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const db = await getDb();
  const ok = async (jobId: string) => {
    const [stat] = await db.select({ bad: schema.analysisPlayerStats.needsReview }).from(schema.analysisPlayerStats).where(and(eq(schema.analysisPlayerStats.jobId, jobId), eq(schema.analysisPlayerStats.playerId, playerId)));
    return !!stat && !stat.bad;
  };
  const [a] = await db.select({ m: schema.analysisMoments, job: J }).from(schema.analysisMoments).innerJoin(J, eq(J.id, schema.analysisMoments.jobId))
    .where(and(eq(schema.analysisMoments.id, id), eq(schema.analysisMoments.playerId, playerId)));
  if (a) return (await ok(a.job.id)) ? { tag: { id: a.m.id, label: a.m.label, note: a.m.note, startSec: a.m.startSec, endSec: a.m.endSec }, job: a.job } : null;
  const [row] = await db.select({ tag: schema.analysisTags, job: J }).from(schema.analysisTags).innerJoin(J, eq(J.id, schema.analysisTags.jobId)).where(eq(schema.analysisTags.id, id));
  if (!row || row.tag.trackId === null) return null;
  if (((row.job.mapping as Record<string, string> | null) ?? {})[String(row.tag.trackId)] !== playerId) return null;
  return (await ok(row.job.id)) ? { tag: { id: row.tag.id, label: row.tag.label, note: row.tag.note, startSec: row.tag.startSec, endSec: row.tag.endSec }, job: row.job } : null;
}

/** This player's questions about their numbers, by the row of numbers they are about. */
export async function getPlayerChallenges(playerId: string) {
  const db = await getDb();
  const rows = await db.select().from(schema.analysisChallenges).where(eq(schema.analysisChallenges.playerId, playerId)).orderBy(desc(schema.analysisChallenges.createdAt));
  const out = new Map<string, { status: string; note: string; reply: string | null }>();
  for (const r of rows) if (!out.has(r.statId) || r.status === "open") out.set(r.statId, { status: r.status, note: r.note, reply: r.reply });
  return out;
}

/** Questions waiting for an answer at this club, oldest first. */
export async function getOpenChallenges(clubId: string) {
  const db = await getDb(), C = schema.analysisChallenges;
  return db.select({ id: C.id, note: C.note, createdAt: C.createdAt, player: schema.players.name, jobTitle: J.title, jobId: J.id })
    .from(C).innerJoin(schema.analysisPlayerStats, eq(schema.analysisPlayerStats.id, C.statId)).innerJoin(J, eq(J.id, schema.analysisPlayerStats.jobId))
    .innerJoin(schema.players, eq(schema.players.id, C.playerId)).where(and(eq(J.clubId, clubId), eq(C.status, "open"))).orderBy(asc(C.createdAt));
}

/** A few numbers for the player's overview: latest and average match rating, moments found, questions open. */
export async function getPlayerGameSummary(playerId: string) {
  const a = await getPlayerAnalysis(playerId, { all: true });
  const db = await getDb();
  const [{ n: moments }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.analysisMoments).where(eq(schema.analysisMoments.playerId, playerId));
  const [{ n: open }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.analysisChallenges).where(and(eq(schema.analysisChallenges.playerId, playerId), eq(schema.analysisChallenges.status, "open")));
  const m = (a?.lines ?? []).filter((l) => !l.training && !l.needsReview);
  const rated = m.filter((l) => l.rating !== null);
  const latest = [...rated].pop() ?? null;
  return {
    matches: m.length, sessions: (a?.lines ?? []).filter((l) => l.training && !l.needsReview).length,
    latest: latest ? { rating: latest.rating as number, opponent: latest.opponent, playedOn: latest.playedOn } : null,
    average: rated.length ? Math.round(rated.reduce((s, l) => s + (l.rating as number), 0) / rated.length) : null,
    moments, open,
  };
}

/** Matches where the club's coaches have rated a player themselves, next to the system rating, for tuning. Also the latest rated appearances still waiting for a coach rating by this user. */
export async function getCalibrationData(clubId: string, userId: string) {
  const db = await getDb(), P = schema.analysisPlayerStats, CR = schema.analysisCoachRatings;
  const rows = await db.select({ id: P.id, rating: P.rating, name: schema.players.name, position: schema.players.position, opponent: schema.matches.opponentName, playedOn: schema.matches.playedOn })
    .from(P).innerJoin(schema.players, eq(schema.players.id, P.playerId)).innerJoin(schema.analysisJobs, eq(schema.analysisJobs.id, P.jobId)).innerJoin(schema.matches, eq(schema.matches.id, P.matchId))
    .where(and(eq(schema.analysisJobs.clubId, clubId), eq(schema.players.clubId, clubId), eq(P.needsReview, false), sql`${P.rating} is not null`)).orderBy(desc(schema.matches.playedOn)).limit(400);
  const mine = new Map<string, number>(), all = new Map<string, number[]>();
  if (rows.length) {
    const given = await db.select({ statId: CR.statId, userId: CR.userId, rating: CR.rating }).from(CR).where(inArray(CR.statId, rows.map((r) => r.id)));
    for (const g of given) { all.set(g.statId, [...(all.get(g.statId) ?? []), g.rating]); if (g.userId === userId) mine.set(g.statId, g.rating); }
  }
  const pairs = rows.filter((r) => all.has(r.id)).map((r) => { const v = all.get(r.id)!; return { system: r.rating!, coach: Math.round(v.reduce((a, b) => a + b, 0) / v.length), position: r.position }; });
  return { pairs, todo: rows.slice(0, 15).map((r) => ({ id: r.id, name: r.name, position: r.position, opponent: r.opponent, playedOn: r.playedOn, system: r.rating!, mine: mine.get(r.id) ?? null })) };
}
