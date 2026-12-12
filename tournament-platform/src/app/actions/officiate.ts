"use server";

import { and, asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema as S } from "@/db";
import { rawValues } from "@/lib/form";
import { nextKnockoutSlot } from "@/lib/edition-fixtures";
import { notifyUser } from "@/lib/notify";
import { orgFor } from "@/lib/org-data";
import { officialsOf, officiating } from "@/lib/officiate-data";
import { writeOfficialResult } from "@/lib/official-result";
import { cleanMinute, clockMinute, scoreFrom, scorersFrom, type EventKind, type MatchEvent } from "@/lib/officiating";
import type { FormState } from "./auth";

const ok = (): FormState => ({ values: { saved: String(Date.now()) } });

function refresh(fixtureId: string, editionId: string) {
  revalidatePath(`/officiate/${fixtureId}`); revalidatePath("/officiate"); revalidatePath(`/competitions/${editionId}`); revalidatePath("/live");
}

/* ----------------------------------------------------------------------------- Appointments */

/** A referee coordinator (or admin) appoints a match official to a fixture, or clears the appointment. */
export async function appointOfficial(slug: string, fixtureId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await orgFor(slug, "assign_officials");
  if (!ctx) return { error: "You cannot appoint officials here." };
  const db = await getDb();
  const [f] = await db.select({ f: S.fixtures, edition: S.competitionSeasons.id }).from(S.fixtures)
    .innerJoin(S.competitionSeasons, eq(S.competitionSeasons.id, S.fixtures.competitionSeasonId))
    .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
    .where(and(eq(S.fixtures.id, fixtureId), eq(S.competitions.organizationId, ctx.org.id)));
  if (!f) return { error: "Fixture not found." };
  if (f.f.confirmedAt) return { error: "This game already has its official result." };
  const userId = String(fd.get("officialUserId") ?? "");
  if (userId && !(await officialsOf(ctx.org.id)).some((o) => o.id === userId)) return { error: "Choose someone who holds the match official role here.", values: rawValues(fd) };
  await db.update(S.fixtures).set({ officialUserId: userId || null }).where(eq(S.fixtures.id, fixtureId));
  if (userId && userId !== f.f.officialUserId) {
    await notifyUser(userId, { kind: "competition", title: "You are the match official for a game", body: `${ctx.org.name} appointed you. Run the live score from the match console.`, href: `/officiate/${fixtureId}` });
  }
  revalidatePath(`/org/${slug}/officials`); refresh(fixtureId, f.edition);
  return ok();
}

/* ----------------------------------------------------------------------------- Live console */

async function log(fixtureId: string) {
  const db = await getDb();
  return db.select().from(S.fixtureEvents).where(eq(S.fixtureEvents.fixtureId, fixtureId)).orderBy(asc(S.fixtureEvents.createdAt));
}
const asEvents = (rows: (typeof S.fixtureEvents.$inferSelect)[]): MatchEvent[] =>
  rows.map((r) => ({ kind: r.kind as EventKind, side: (r.side as MatchEvent["side"]) ?? null, playerId: r.playerId, assistPlayerId: r.assistPlayerId }));
const phaseOf = (rows: { kind: string }[]) => {
  const last = [...rows].reverse().find((r) => r.kind === "half_time" || r.kind === "second_half");
  return last?.kind === "half_time" ? "half_time" as const : last?.kind === "second_half" ? "second" as const : "first" as const;
};

/** Brings the running score and clock on the fixture in line with the official's log, so every page shows the same thing. */
async function sync(fixtureId: string) {
  const db = await getDb();
  const rows = await log(fixtureId);
  const s = scoreFrom(asEvents(rows));
  const [f] = await db.select({ kickedOffAt: S.fixtures.kickedOffAt }).from(S.fixtures).where(eq(S.fixtures.id, fixtureId));
  await db.update(S.fixtures).set({ homeScore: s.home, awayScore: s.away, minute: clockMinute(f?.kickedOffAt ?? null, new Date(), phaseOf(rows)) }).where(eq(S.fixtures.id, fixtureId));
}

function openForPlay(x: NonNullable<Awaited<ReturnType<typeof officiating>>>) {
  if (x.f.confirmedAt) return "The result is already official. Ask the organiser to correct it.";
  if (x.e.status !== "scheduled" && x.e.status !== "in_progress") return "This competition is not being played.";
  if (!x.f.homeTeamId || !x.f.awayTeamId) return "Both teams must be known first.";
  return null;
}

export async function kickOff(fixtureId: string): Promise<FormState> {
  const x = await officiating(fixtureId);
  if (!x) return { error: "Only this game's match official can run its score." };
  const shut = openForPlay(x); if (shut) return { error: shut };
  if (x.f.status === "live") return ok();
  await x.db.transaction(async (tx) => {
    await tx.update(S.fixtures).set({ status: "live", kickedOffAt: new Date(), minute: "1'", homeScore: 0, awayScore: 0 }).where(eq(S.fixtures.id, fixtureId));
    await tx.insert(S.fixtureEvents).values({ fixtureId, kind: "kickoff", minute: "1'", byUserId: x.user.id });
  });
  if (x.e.status === "scheduled") await x.db.update(S.competitionSeasons).set({ status: "in_progress" }).where(eq(S.competitionSeasons.id, x.e.id));
  refresh(fixtureId, x.e.id);
  return ok();
}

/** Logs a goal, own goal, card or note. Players must belong to the side's club (own goals: to the other side's club). */
export async function logEvent(fixtureId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const x = await officiating(fixtureId);
  if (!x) return { error: "Only this game's match official can run its score." };
  const shut = openForPlay(x); if (shut) return { error: shut };
  if (x.f.status !== "live") return { error: "Start the game first." };
  const kind = String(fd.get("kind") ?? "") as EventKind;
  if (!["goal", "own_goal", "yellow", "red", "note"].includes(kind)) return { error: "Choose what happened." };
  const side = fd.get("side") === "away" ? "away" : fd.get("side") === "home" ? "home" : null;
  if (kind !== "note" && !side) return { error: "Choose the team." };
  const rows = await log(fixtureId);
  const typed = String(fd.get("minute") ?? "").trim();
  const minute = typed ? cleanMinute(typed) : clockMinute(x.f.kickedOffAt, new Date(), phaseOf(rows));
  if (typed && !minute) return { error: "Write the minute like 34 or 45+2.", values: rawValues(fd) };
  const teamOf = async (s: "home" | "away") => (await x.db.select({ clubId: S.teams.clubId }).from(S.teams).where(eq(S.teams.id, (s === "home" ? x.f.homeTeamId : x.f.awayTeamId)!)))[0]?.clubId;
  const playerClub = side ? await teamOf(kind === "own_goal" ? (side === "home" ? "away" : "home") : side) : null;
  const pick = async (key: string) => {
    const id = String(fd.get(key) ?? "");
    if (!id) return null;
    const [p] = await x.db.select({ id: S.players.id }).from(S.players).where(and(eq(S.players.id, id), eq(S.players.clubId, playerClub!)));
    return p?.id ?? undefined;
  };
  const playerId = side ? await pick("playerId") : null, assistPlayerId = kind === "goal" ? await pick("assistPlayerId") : null;
  if (playerId === undefined || assistPlayerId === undefined) return { error: "That player is not in this team's squad.", values: rawValues(fd) };
  const text = String(fd.get("text") ?? "").trim().slice(0, 200) || null;
  if (kind === "note" && !text) return { error: "Write the note.", values: rawValues(fd) };
  await x.db.insert(S.fixtureEvents).values({ fixtureId, kind, side, playerId, assistPlayerId, minute, text, byUserId: x.user.id });
  await sync(fixtureId);
  refresh(fixtureId, x.e.id);
  return ok();
}

/** Takes back a logged event (a goal given in error, a card to the wrong player). */
export async function undoEvent(fixtureId: string, eventId: string) {
  const x = await officiating(fixtureId);
  if (!x || openForPlay(x)) return;
  await x.db.delete(S.fixtureEvents).where(and(eq(S.fixtureEvents.id, eventId), eq(S.fixtureEvents.fixtureId, fixtureId)));
  await sync(fixtureId);
  refresh(fixtureId, x.e.id);
}

export async function setPhase(fixtureId: string, phase: "half_time" | "second_half") {
  const x = await officiating(fixtureId);
  if (!x || openForPlay(x) || x.f.status !== "live") return;
  if (phase !== "half_time" && phase !== "second_half") return;
  await x.db.insert(S.fixtureEvents).values({ fixtureId, kind: phase, minute: phase === "half_time" ? "HT" : "46'", byUserId: x.user.id });
  await sync(fixtureId);
  refresh(fixtureId, x.e.id);
}

/**
 * Full time: the score in the official's log becomes the official result, the goal log becomes the scorers, and a
 * knockout winner moves on. In a level knockout game the official says who went through (penalties).
 */
export async function fullTime(fixtureId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const x = await officiating(fixtureId);
  if (!x) return { error: "Only this game's match official can run its score." };
  const shut = openForPlay(x); if (shut) return { error: shut };
  if (x.f.status !== "live") return { error: "Start the game first." };
  const rows = await log(fixtureId), events = asEvents(rows), s = scoreFrom(events);
  const knockout = x.c.format === "knockout";
  let winner: string | null = s.home > s.away ? x.f.homeTeamId : s.away > s.home ? x.f.awayTeamId : null;
  if (knockout && !winner) {
    const w = String(fd.get("winner") ?? "");
    winner = w === x.f.homeTeamId || w === x.f.awayTeamId ? w : null;
    if (!winner) return { error: "A cup game cannot end level: choose who went through.", values: rawValues(fd) };
  }
  if (knockout) {
    const n = nextKnockoutSlot(x.f.round, x.f.slot);
    const [next] = await x.db.select({ confirmedAt: S.fixtures.confirmedAt }).from(S.fixtures).where(and(eq(S.fixtures.competitionSeasonId, x.f.competitionSeasonId), eq(S.fixtures.round, n.round), eq(S.fixtures.slot, n.slot)));
    if (next?.confirmedAt) return { error: "The next round is already played." };
  }
  await x.db.insert(S.fixtureEvents).values({ fixtureId, kind: "full_time", minute: "FT", byUserId: x.user.id });
  await writeOfficialResult(x.f, x.e, x.c, s.home, s.away, knockout ? winner : null, scorersFrom(events));
  revalidatePath(`/org/${x.org.slug}`, "layout");
  refresh(fixtureId, x.e.id);
  return ok();
}
