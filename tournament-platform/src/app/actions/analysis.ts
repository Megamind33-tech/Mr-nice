"use server";
import { randomBytes } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { checkCalibration, tagSchema } from "@/lib/analysis";
import { z } from "zod";
import { drawingsSchema } from "@/lib/analysis-draw";
import { jobForUser, publicNames, removeJobFiles } from "@/lib/analysis-data";
import { syncAnalysis } from "@/lib/analysis-sync";

const J = schema.analysisJobs;
type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });

/** The job this person may change: their club's video, or a player's own footage. `club` is null for a player's own footage. */
async function mine(id: string) {
  const user = await getUser();
  if (!user) return null;
  const r = await jobForUser(user.id, id);
  return r ? { club: r.club, player: r.player, job: r.job } : null;
}

/** Saves the pitch landmarks and queues the metre projection. Allowed once tracking exists. */
export async function saveCalibration(jobId: string, calibration: unknown): Promise<Result> {
  const own = await mine(jobId);
  if (!own) return fail("Video not found.");
  if (!own.job.trackingKey) return fail("Wait until the video has been analysed.");
  if (["projecting"].includes(own.job.status)) return fail("Already measuring. Try again in a minute.");
  const checked = checkCalibration(calibration);
  if (!checked.ok) return fail(checked.error);
  await (await getDb()).update(J).set({ calibration: checked.value, status: "project_queued", progress: 0, error: null, updatedAt: new Date() }).where(eq(J.id, jobId));
  revalidatePath(`/dashboard/analysis/${jobId}`); revalidatePath(`/player/footage/${jobId}`);
  return { ok: true };
}

export async function addTag(jobId: string, input: unknown): Promise<Result & { id?: string }> {
  const own = await mine(jobId);
  if (!own) return fail("Video not found.");
  const t = tagSchema.safeParse(input);
  if (!t.success) return fail(t.error.issues[0].message);
  const [row] = await (await getDb()).insert(schema.analysisTags).values({ jobId, ...t.data }).returning({ id: schema.analysisTags.id });
  revalidatePath(`/dashboard/analysis/${jobId}`); revalidatePath(`/player/footage/${jobId}`);
  return { ok: true, id: row.id };
}

export async function deleteTag(jobId: string, tagId: string): Promise<Result> {
  if (!(await mine(jobId))) return fail("Video not found.");
  await (await getDb()).delete(schema.analysisTags).where(and(eq(schema.analysisTags.id, tagId), eq(schema.analysisTags.jobId, jobId)));
  revalidatePath(`/dashboard/analysis/${jobId}`); revalidatePath(`/player/footage/${jobId}`);
  return { ok: true };
}

/** Links a tracked figure to a squad player (or clears it). Players must belong to this club. */
export async function mapTrack(jobId: string, trackId: number, playerId: string | null): Promise<Result> {
  const own = await mine(jobId);
  if (!own) return fail("Video not found.");
  if (!Number.isInteger(trackId) || trackId < 0) return fail("Unknown figure.");
  const map = { ...((own.job.mapping as Record<string, string> | null) ?? {}) };
  if (playerId) {
    const db = await getDb();
    const [p] = own.club
      ? await db.select({ id: schema.players.id }).from(schema.players).where(and(eq(schema.players.id, playerId), eq(schema.players.clubId, own.club.id)))
      : own.player && own.player.id === playerId ? [{ id: playerId }] : []; // your own footage: the only person you can link is yourself
    if (!p) return fail(own.club ? "That player is not in your squad." : "In your own footage you can only mark yourself.");
    for (const k of Object.keys(map)) if (map[k] === playerId) delete map[k]; // a player is one figure at a time
    map[String(trackId)] = playerId;
  } else delete map[String(trackId)];
  await (await getDb()).update(J).set({ mapping: map, updatedAt: new Date() }).where(eq(J.id, jobId));
  after(() => syncAnalysis(jobId));
  revalidatePath(`/dashboard/analysis/${jobId}`); revalidatePath(`/player/footage/${jobId}`);
  return { ok: true };
}

export async function setOwnTeam(jobId: string, team: 0 | 1 | null): Promise<Result> {
  if (!(await mine(jobId))) return fail("Video not found.");
  if (team !== null && team !== 0 && team !== 1) return fail("Pick side 0 or 1.");
  await (await getDb()).update(J).set({ ownTeam: team, updatedAt: new Date() }).where(eq(J.id, jobId));
  after(() => syncAnalysis(jobId));
  revalidatePath(`/dashboard/analysis/${jobId}`); revalidatePath(`/player/footage/${jobId}`);
  return { ok: true };
}

export async function renameJob(jobId: string, title: string): Promise<Result> {
  if (!(await mine(jobId))) return fail("Video not found.");
  const t = title.trim().slice(0, 120);
  if (!t) return fail("Give it a name.");
  await (await getDb()).update(J).set({ title: t, updatedAt: new Date() }).where(eq(J.id, jobId));
  revalidatePath("/dashboard/analysis"); revalidatePath("/player/footage");
  return { ok: true };
}

export async function deleteJob(jobId: string): Promise<Result> {
  const own = await mine(jobId);
  if (!own) return fail("Video not found.");
  await (await getDb()).delete(J).where(eq(J.id, jobId));
  await removeJobFiles(own.job);
  revalidatePath("/dashboard/analysis"); revalidatePath("/player/footage");
  return { ok: true };
}

/** Makes (or returns) the public player link for one clip. The link shows that clip only. */
export async function shareTag(jobId: string, tagId: string, forTrack?: number): Promise<Result & { token?: string }> {
  if (!(await mine(jobId))) return fail("Video not found.");
  const db = await getDb(), T = schema.analysisTags;
  const [tag] = await db.select().from(T).where(and(eq(T.id, tagId), eq(T.jobId, jobId)));
  if (!tag) return fail("Clip not found.");
  const name = await playerFor(jobId, forTrack);
  if (tag.shareToken) { if (name) await db.update(T).set({ forPlayer: name }).where(eq(T.id, tagId)); return { ok: true, token: tag.shareToken }; }
  const token = randomBytes(18).toString("base64url");
  await db.update(T).set({ shareToken: token, forPlayer: name }).where(eq(T.id, tagId));
  revalidatePath(`/dashboard/analysis/${jobId}`); revalidatePath(`/player/footage/${jobId}`);
  return { ok: true, token };
}

export async function unshareTag(jobId: string, tagId: string): Promise<Result> {
  if (!(await mine(jobId))) return fail("Video not found.");
  const T = schema.analysisTags;
  await (await getDb()).update(T).set({ shareToken: null }).where(and(eq(T.id, tagId), eq(T.jobId, jobId)));
  revalidatePath(`/dashboard/analysis/${jobId}`); revalidatePath(`/player/footage/${jobId}`);
  return { ok: true };
}

/** Makes one player link that plays several of a video's clips in a row. Returns the token. */
export async function sharePlaylist(jobId: string, tagIds: unknown, forTrack?: number): Promise<Result & { token?: string }> {
  if (!(await mine(jobId))) return fail("Video not found.");
  const ids = z.array(z.string().uuid()).min(1).max(50).safeParse(tagIds);
  if (!ids.success) return fail("Pick between 1 and 50 clips.");
  const db = await getDb(), T = schema.analysisTags;
  const own = await db.select({ id: T.id }).from(T).where(and(eq(T.jobId, jobId), inArray(T.id, ids.data)));
  if (own.length !== new Set(ids.data).size) return fail("Some clips were not found.");
  const token = randomBytes(18).toString("base64url");
  await db.update(T).set({ playlistToken: token, forPlayer: await playerFor(jobId, forTrack) }).where(and(eq(T.jobId, jobId), inArray(T.id, ids.data)));
  revalidatePath(`/dashboard/analysis/${jobId}`); revalidatePath(`/player/footage/${jobId}`);
  return { ok: true, token };
}

/** Stops a playlist link. The clips stay in Clips. */
export async function unsharePlaylist(jobId: string, token: string): Promise<Result> {
  if (!(await mine(jobId))) return fail("Video not found.");
  const T = schema.analysisTags;
  await (await getDb()).update(T).set({ playlistToken: null }).where(and(eq(T.jobId, jobId), eq(T.playlistToken, token)));
  revalidatePath(`/dashboard/analysis/${jobId}`); revalidatePath(`/player/footage/${jobId}`);
  return { ok: true };
}

/** Marks where the second half starts, so the halftime report can compare the halves. Null clears it. */
export async function setHalftime(jobId: string, sec: number | null): Promise<Result> {
  if (!(await mine(jobId))) return fail("Video not found.");
  if (sec !== null && (!Number.isFinite(sec) || sec < 0 || sec > 36000)) return fail("That time is not valid.");
  await (await getDb()).update(J).set({ halftimeSec: sec, updatedAt: new Date() }).where(eq(J.id, jobId));
  after(() => syncAnalysis(jobId));
  revalidatePath(`/dashboard/analysis/${jobId}`); revalidatePath(`/player/footage/${jobId}`);
  return { ok: true };
}

/** The name to show on a public link for a tracked figure, or null. Applies the same rule as every public page: no hidden players, no under-18s without guardian consent. */
async function playerFor(jobId: string, trackId?: number): Promise<string | null> {
  if (trackId === undefined || !Number.isInteger(trackId)) return null;
  const [job] = await (await getDb()).select().from(J).where(eq(J.id, jobId));
  if (!job) return null;
  const name = (await publicNames(job))(trackId);
  return name === "A player" ? null : name;
}
const idsSchema = z.array(z.string().max(40)).max(500);

/** Saves which detected moments the coach removed with "Not right". The whole list is replaced. */
export async function saveDismissedEvents(jobId: string, ids: unknown): Promise<Result> {
  if (!(await mine(jobId))) return fail("Video not found.");
  const d = idsSchema.safeParse(ids);
  if (!d.success) return fail("That could not be saved.");
  await (await getDb()).update(J).set({ dismissedEvents: d.data, updatedAt: new Date() }).where(eq(J.id, jobId));
  after(() => syncAnalysis(jobId));
  return { ok: true };
}

/** Saves the drawings for a video. The whole list is replaced, so undo and delete are just saves. */
export async function saveDrawings(jobId: string, drawings: unknown): Promise<Result> {
  if (!(await mine(jobId))) return fail("Video not found.");
  const d = drawingsSchema.safeParse(drawings);
  if (!d.success) return fail("Those drawings could not be saved.");
  await (await getDb()).update(J).set({ drawings: d.data, updatedAt: new Date() }).where(eq(J.id, jobId));
  return { ok: true };
}

/** Makes (or returns) the public link to the full-time report for this video. */
export async function shareReport(jobId: string): Promise<Result & { token?: string }> {
  if (!(await mine(jobId))) return fail("Video not found.");
  const db = await getDb();
  const [job] = await db.select().from(J).where(eq(J.id, jobId));
  if (!job) return fail("Video not found.");
  if (job.reportToken) return { ok: true, token: job.reportToken };
  const token = randomBytes(18).toString("base64url");
  await db.update(J).set({ reportToken: token }).where(eq(J.id, jobId));
  revalidatePath(`/dashboard/analysis/${jobId}`); revalidatePath(`/player/footage/${jobId}`);
  return { ok: true, token };
}

/** Stops the public report link. */
export async function unshareReport(jobId: string): Promise<Result> {
  if (!(await mine(jobId))) return fail("Video not found.");
  await (await getDb()).update(J).set({ reportToken: null }).where(eq(J.id, jobId));
  revalidatePath(`/dashboard/analysis/${jobId}`); revalidatePath(`/player/footage/${jobId}`);
  return { ok: true };
}
