"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireClub } from "@/lib/guard";
import { rawValues } from "@/lib/form";
import { toEmbed } from "@/lib/live";
import { notifyUser } from "@/lib/notify";
import type { FormState } from "./auth";

const S = schema;
const link = (label: string) => z.string().trim().max(300).refine((v) => v === "" || toEmbed(v) !== null, `${label} must be a https link from ${label.toLowerCase()}.com.`);

async function mine(id: string) {
  const club = await requireClub();
  const db = await getDb();
  const [m] = await db.select().from(S.liveMatches).where(and(eq(S.liveMatches.id, id), eq(S.liveMatches.clubId, club.id)));
  return { club, db, m: m ?? null };
}
const done = (id: string) => { revalidatePath("/dashboard/site"); revalidatePath(`/live/${id}`); revalidatePath("/live"); };

export async function createLive(_p: FormState, fd: FormData): Promise<FormState> {
  const club = await requireClub();
  const parsed = z.object({ title: z.string().trim().min(3, "Name the match.").max(120), opponent: z.string().trim().min(2, "Enter the opponent.").max(80), venue: z.string().trim().max(120), startsAt: z.string().min(8, "Choose the kick-off time."), youtubeUrl: link("YouTube"), facebookUrl: link("Facebook"), fixtureId: z.string().optional() }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  const d = parsed.data; const when = new Date(d.startsAt);
  if (Number.isNaN(when.getTime())) return { error: "Invalid kick-off time.", values: rawValues(fd) };
  const db = await getDb();
  let fixtureId: string | null = null;
  if (d.fixtureId) {
    // Only a fixture this club plays in, and only before its result is official.
    const [f] = await db.select({ id: S.fixtures.id }).from(S.fixtures)
      .where(and(eq(S.fixtures.id, d.fixtureId), sql`${S.fixtures.confirmedAt} is null`, sql`exists (select 1 from teams t where t.club_id = ${club.id} and t.id in (${S.fixtures.homeTeamId}, ${S.fixtures.awayTeamId}))`));
    if (!f) return { error: "Choose one of your own fixtures that has not been played.", values: rawValues(fd) };
    fixtureId = f.id;
  }
  await db.insert(S.liveMatches).values({ clubId: club.id, title: d.title, opponent: d.opponent, venue: d.venue || null, startsAt: when, youtubeUrl: d.youtubeUrl || null, facebookUrl: d.facebookUrl || null, fixtureId });
  done("");
  return { values: { saved: String(Date.now()) } };
}

export async function updateStreams(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { db, m } = await mine(id);
  if (!m) return { error: "Match not found." };
  const parsed = z.object({ youtubeUrl: link("YouTube"), facebookUrl: link("Facebook") }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  await db.update(S.liveMatches).set({ youtubeUrl: parsed.data.youtubeUrl || null, facebookUrl: parsed.data.facebookUrl || null }).where(eq(S.liveMatches.id, id));
  done(id);
  return { values: { saved: String(Date.now()) } };
}

export async function setLiveStatus(id: string, status: "scheduled" | "live" | "ended") {
  const { db, m } = await mine(id);
  if (!m) return;
  await db.update(S.liveMatches).set({ status, ...(status === "live" && !m.minute ? { minute: "1'" } : {}), ...(status === "ended" ? { minute: "FT" } : {}) }).where(eq(S.liveMatches.id, id));
  if (status !== m.status) await db.insert(S.liveEvents).values({ liveId: id, kind: "note", minute: status === "ended" ? "FT" : null, text: status === "live" ? "Kick-off" : status === "ended" ? "Full time" : "Match reset" });
  if (status === "ended" && m.status !== "ended" && m.fixtureId) await tellOrganiser(m.fixtureId, m.clubId, m.scoreFor, m.scoreAgainst);
  done(id);
}

export async function bumpScore(id: string, side: "for" | "against", delta: 1 | -1) {
  const { db, m, club } = await mine(id);
  if (!m) return;
  const col = side === "for" ? S.liveMatches.scoreFor : S.liveMatches.scoreAgainst;
  await db.update(S.liveMatches).set(side === "for" ? { scoreFor: sql`greatest(0, ${col} + ${delta})` } : { scoreAgainst: sql`greatest(0, ${col} + ${delta})` }).where(eq(S.liveMatches.id, id));
  if (delta === 1) await db.insert(S.liveEvents).values({ liveId: id, kind: "goal", minute: m.minute, text: side === "for" ? `GOAL for ${club.name}!` : `Goal for ${m.opponent}` });
  done(id);
}

export async function addLiveEvent(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  const { db, m } = await mine(id);
  if (!m) return { error: "Match not found." };
  const parsed = z.object({ minute: z.string().trim().max(8), kind: z.enum(["goal", "card", "sub", "note"]), text: z.string().trim().min(2, "Write what happened.").max(200) }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  await db.insert(S.liveEvents).values({ liveId: id, minute: parsed.data.minute || null, kind: parsed.data.kind, text: parsed.data.text });
  if (parsed.data.minute) await db.update(S.liveMatches).set({ minute: parsed.data.minute }).where(eq(S.liveMatches.id, id));
  done(id);
  return { values: { saved: String(Date.now()) } };
}

export async function removeLive(id: string) {
  const { db, m } = await mine(id);
  if (!m) return;
  await db.delete(S.liveMatches).where(eq(S.liveMatches.id, id));
  done(id);
}

/**
 * Full time on a live match linked to a fixture: the organiser's results team is told the club's score. The live
 * score is the club's own count, so it never becomes the official result by itself; the organiser records it.
 */
async function tellOrganiser(fixtureId: string, clubId: string, ours: number, theirs: number) {
  const db = await getDb();
  const [f] = await db.select({ f: S.fixtures, org: S.organizations.id, slug: S.organizations.slug, seasonId: S.competitionSeasons.seasonId, edition: S.competitionSeasons.id })
    .from(S.fixtures).innerJoin(S.competitionSeasons, eq(S.competitionSeasons.id, S.fixtures.competitionSeasonId))
    .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId)).innerJoin(S.organizations, eq(S.organizations.id, S.competitions.organizationId))
    .where(eq(S.fixtures.id, fixtureId));
  if (!f || f.f.confirmedAt) return;
  const names = await db.select({ id: S.teams.id, clubId: S.teams.clubId, name: S.clubs.name }).from(S.teams).innerJoin(S.clubs, eq(S.clubs.id, S.teams.clubId))
    .where(sql`${S.teams.id} in (${f.f.homeTeamId}, ${f.f.awayTeamId})`);
  const home = names.find((n) => n.id === f.f.homeTeamId), away = names.find((n) => n.id === f.f.awayTeamId);
  if (!home || !away) return;
  const [h, a] = home.clubId === clubId ? [ours, theirs] : [theirs, ours];
  const staff = await db.selectDistinct({ userId: S.organizationMembers.userId }).from(S.organizationMembers)
    .where(and(eq(S.organizationMembers.organizationId, f.org), sql`${S.organizationMembers.role} in ('admin','competitions')`));
  for (const u of staff) await notifyUser(u.userId, { kind: "competition", title: `Full time: ${home.name} ${h} – ${a} ${away.name}`, body: "Live score from the club. Check it and record the official result.", href: `/competitions/${f.edition}` });
}
