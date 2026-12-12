"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { rawValues } from "@/lib/form";
import { orgFor } from "@/lib/org-data";
import { AI_KINDS, CAMERA_KINDS, STREAM_PATH_RE, canMoveSession } from "@/lib/production";
import { hashSecret, newDeviceSecret } from "@/lib/production-data";
import type { FormState } from "./auth";

const ok = (extra: Record<string, string> = {}): FormState => ({ values: { saved: String(Date.now()), ...extra } });
const UUID = /^[0-9a-f-]{36}$/i;
const page = (slug: string) => revalidatePath(`/org/${slug}/production`);

/** The venue, if it belongs to this organisation. */
async function ownVenue(orgId: string, venueId: string) {
  if (!UUID.test(venueId)) return null;
  const [v] = await (await getDb()).select().from(S.venues).where(and(eq(S.venues.id, venueId), eq(S.venues.organizationId, orgId)));
  return v ?? null;
}

const venueSchema = z.object({
  name: z.string().trim().min(2, "Give the venue a name.").max(80),
  city: z.string().trim().max(60).optional(),
});
export async function createVenue(slug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await orgFor(slug, "run_production");
  if (!ctx) return { error: "You cannot manage recording for this organisation." };
  const p = venueSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message, values: rawValues(fd) };
  await (await getDb()).insert(S.venues).values({ organizationId: ctx.org.id, name: p.data.name, city: p.data.city || null });
  page(slug);
  return ok();
}

const cameraSchema = z.object({
  venueId: z.string().regex(UUID, "Choose a venue."),
  name: z.string().trim().min(2, "Give the camera a name.").max(60),
  kind: z.enum(CAMERA_KINDS, { message: "Choose how the camera connects." }),
  streamPath: z.string().trim().toLowerCase().regex(STREAM_PATH_RE, "Stream name: lower-case letters, numbers, - and _, up to 40 characters."),
  position: z.string().trim().max(80).optional(),
});
export async function addCamera(slug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await orgFor(slug, "run_production");
  if (!ctx) return { error: "You cannot manage recording for this organisation." };
  const p = cameraSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message, values: rawValues(fd) };
  if (!(await ownVenue(ctx.org.id, p.data.venueId))) return { error: "Venue not found.", values: rawValues(fd) };
  try {
    await (await getDb()).insert(S.cameras).values({ ...p.data, position: p.data.position || null });
  } catch { return { error: `This venue already has a camera with stream name "${p.data.streamPath}".`, values: rawValues(fd) }; }
  page(slug);
  return ok();
}

/** Registers a venue box. Its secret is returned once, in values.secret, and never stored. */
export async function createDevice(slug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await orgFor(slug, "run_production");
  if (!ctx) return { error: "You cannot manage recording for this organisation." };
  const name = String(fd.get("name") ?? "").trim();
  const venue = await ownVenue(ctx.org.id, String(fd.get("venueId") ?? ""));
  if (!venue) return { error: "Choose a venue.", values: rawValues(fd) };
  if (name.length < 2 || name.length > 60) return { error: "Give the box a name, like \"Main stand box\".", values: rawValues(fd) };
  const secret = newDeviceSecret();
  await (await getDb()).insert(S.productionDevices).values({ venueId: venue.id, name, secretHash: hashSecret(secret), createdBy: ctx.user.id });
  page(slug);
  return ok({ secret });
}

export async function revokeDevice(slug: string, deviceId: string): Promise<{ error?: string }> {
  const ctx = await orgFor(slug, "run_production");
  if (!ctx || !UUID.test(deviceId)) return { error: "Not allowed." };
  const db = await getDb();
  const [d] = await db.select({ id: S.productionDevices.id }).from(S.productionDevices).innerJoin(S.venues, eq(S.venues.id, S.productionDevices.venueId))
    .where(and(eq(S.productionDevices.id, deviceId), eq(S.venues.organizationId, ctx.org.id)));
  if (d) await db.update(S.productionDevices).set({ revokedAt: new Date() }).where(and(eq(S.productionDevices.id, d.id), isNull(S.productionDevices.revokedAt)));
  page(slug);
  return {};
}

const sessionSchema = z.object({
  venueId: z.string().regex(UUID, "Choose a venue."),
  fixtureId: z.string().regex(UUID).optional().or(z.literal("")),
  title: z.string().trim().max(120).optional(),
  startsAt: z.string().min(1, "Choose the kick-off time.").transform((s) => new Date(s)).refine((d) => !Number.isNaN(d.getTime()), "Choose the kick-off time."),
});
export async function createSession(slug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await orgFor(slug, "run_production");
  if (!ctx) return { error: "You cannot manage recording for this organisation." };
  const p = sessionSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message, values: rawValues(fd) };
  if (!(await ownVenue(ctx.org.id, p.data.venueId))) return { error: "Venue not found.", values: rawValues(fd) };
  const db = await getDb();
  let title = p.data.title ?? "";
  let fixtureId: string | null = null;
  if (p.data.fixtureId) {
    const [f] = await db.select({ id: S.fixtures.id, stage: S.fixtures.stage, round: S.fixtures.round, comp: S.competitions.name, home: S.teams.name })
      .from(S.fixtures).innerJoin(S.competitionSeasons, eq(S.competitionSeasons.id, S.fixtures.competitionSeasonId))
      .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId)).leftJoin(S.teams, eq(S.teams.id, S.fixtures.homeTeamId))
      .where(and(eq(S.fixtures.id, p.data.fixtureId), eq(S.competitions.organizationId, ctx.org.id)));
    if (!f) return { error: "That fixture is not in this organisation's competitions.", values: rawValues(fd) };
    fixtureId = f.id;
    title ||= `${f.comp}, ${f.stage ?? `round ${f.round}`}`;
  }
  if (title.length < 3) return { error: "Give the recording a title or choose a fixture.", values: rawValues(fd) };
  await db.insert(S.productionSessions).values({ venueId: p.data.venueId, fixtureId, title, startsAt: p.data.startsAt, createdBy: ctx.user.id });
  page(slug);
  return ok();
}

/** Start, end or cancel a recording. Only one recording runs per venue at a time. */
export async function setSessionStatus(slug: string, sessionId: string, to: string): Promise<{ error?: string }> {
  const ctx = await orgFor(slug, "run_production");
  if (!ctx || !UUID.test(sessionId)) return { error: "Not allowed." };
  const db = await getDb();
  const [s] = await db.select({ s: S.productionSessions }).from(S.productionSessions).innerJoin(S.venues, eq(S.venues.id, S.productionSessions.venueId))
    .where(and(eq(S.productionSessions.id, sessionId), eq(S.venues.organizationId, ctx.org.id)));
  if (!s || !canMoveSession(s.s.status, to)) return { error: "This recording cannot change to that." };
  const at = new Date();
  try {
    await db.update(S.productionSessions).set(to === "recording" ? { status: to, startedAt: at } : to === "ended" ? { status: to, endedAt: at } : { status: to })
      .where(and(eq(S.productionSessions.id, s.s.id), eq(S.productionSessions.status, s.s.status)));
  } catch { return { error: "Another recording is already running at this venue. End it first." }; }
  page(slug);
  return {};
}

/** Removes a replay from the platform (the box keeps its own copy). */
export async function deleteReplay(slug: string, replayId: string): Promise<{ error?: string }> {
  const ctx = await orgFor(slug, "run_production");
  if (!ctx || !UUID.test(replayId)) return { error: "Not allowed." };
  const db = await getDb();
  const [r] = await db.select({ id: S.replays.id, key: S.replays.storageKey, sessionId: S.replays.sessionId }).from(S.replays)
    .innerJoin(S.productionSessions, eq(S.productionSessions.id, S.replays.sessionId)).innerJoin(S.venues, eq(S.venues.id, S.productionSessions.venueId))
    .where(and(eq(S.replays.id, replayId), eq(S.venues.organizationId, ctx.org.id)));
  if (!r) return { error: "Replay not found." };
  await db.delete(S.replays).where(eq(S.replays.id, r.id));
  const { storage } = await import("@/lib/storage");
  await storage.remove(r.key);
  revalidatePath(`/org/${slug}/production/${r.sessionId}`);
  return {};
}

/** An organiser accepts or rejects an AI suggestion. The box learns of it on its next heartbeat and, if accepted, cuts the replay. */
export async function decideSuggestion(slug: string, id: string, accept: boolean): Promise<{ error?: string }> {
  const ctx = await orgFor(slug, "run_production");
  if (!ctx || !UUID.test(id)) return { error: "Not allowed." };
  const db = await getDb();
  const [e] = await db.select({ id: S.aiEvents.id, status: S.aiEvents.status, sessionId: S.aiEvents.sessionId }).from(S.aiEvents)
    .innerJoin(S.productionSessions, eq(S.productionSessions.id, S.aiEvents.sessionId)).innerJoin(S.venues, eq(S.venues.id, S.productionSessions.venueId))
    .where(and(eq(S.aiEvents.id, id), eq(S.venues.organizationId, ctx.org.id)));
  if (!e) return { error: "Suggestion not found." };
  if (e.status !== "pending") return { error: "This suggestion was already decided." };
  await db.update(S.aiEvents).set({ status: accept ? "accepted" : "rejected", decidedAt: new Date(), decidedVia: "platform", decidedBy: ctx.user.id, sentToBox: false })
    .where(and(eq(S.aiEvents.id, e.id), eq(S.aiEvents.status, "pending")));
  revalidatePath(`/org/${slug}/production/${e.sessionId}`);
  return {};
}

/** Confidence thresholds for AI suggestions at a venue (0-100 % per kind). Sent to the box on its next heartbeat. */
export async function saveThresholds(slug: string, venueId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await orgFor(slug, "run_production");
  if (!ctx) return { error: "You cannot manage recording for this organisation." };
  if (!(await ownVenue(ctx.org.id, venueId))) return { error: "Venue not found." };
  const t: Record<string, number> = {};
  for (const k of AI_KINDS) {
    const v = Number(fd.get(k));
    if (!Number.isFinite(v) || v < 0 || v > 100) return { error: "Each threshold is a percentage from 0 to 100.", values: rawValues(fd) };
    t[k] = Math.round(v) / 100;
  }
  await (await getDb()).update(S.venues).set({ detectorThresholds: t }).where(eq(S.venues.id, venueId));
  page(slug);
  return ok();
}
