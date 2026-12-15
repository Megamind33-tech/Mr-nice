"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/db";
import { requireSeat } from "@/lib/guard";
import { checkCalibration, tagSchema } from "@/lib/analysis";
import { getJob, removeJobFiles } from "@/lib/analysis-data";

const J = schema.analysisJobs;
type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });

async function mine(id: string) {
  const { club } = await requireSeat("squad");
  const job = await getJob(club.id, id);
  return job ? { club, job } : null;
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
  revalidatePath(`/dashboard/analysis/${jobId}`);
  return { ok: true };
}

export async function addTag(jobId: string, input: unknown): Promise<Result & { id?: string }> {
  const own = await mine(jobId);
  if (!own) return fail("Video not found.");
  const t = tagSchema.safeParse(input);
  if (!t.success) return fail(t.error.issues[0].message);
  const [row] = await (await getDb()).insert(schema.analysisTags).values({ jobId, ...t.data }).returning({ id: schema.analysisTags.id });
  revalidatePath(`/dashboard/analysis/${jobId}`);
  return { ok: true, id: row.id };
}

export async function deleteTag(jobId: string, tagId: string): Promise<Result> {
  if (!(await mine(jobId))) return fail("Video not found.");
  await (await getDb()).delete(schema.analysisTags).where(and(eq(schema.analysisTags.id, tagId), eq(schema.analysisTags.jobId, jobId)));
  revalidatePath(`/dashboard/analysis/${jobId}`);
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
    const [p] = await db.select({ id: schema.players.id }).from(schema.players).where(and(eq(schema.players.id, playerId), eq(schema.players.clubId, own.club.id)));
    if (!p) return fail("That player is not in your squad.");
    for (const k of Object.keys(map)) if (map[k] === playerId) delete map[k]; // a player is one figure at a time
    map[String(trackId)] = playerId;
  } else delete map[String(trackId)];
  await (await getDb()).update(J).set({ mapping: map, updatedAt: new Date() }).where(eq(J.id, jobId));
  revalidatePath(`/dashboard/analysis/${jobId}`);
  return { ok: true };
}

export async function setOwnTeam(jobId: string, team: 0 | 1 | null): Promise<Result> {
  if (!(await mine(jobId))) return fail("Video not found.");
  if (team !== null && team !== 0 && team !== 1) return fail("Pick side 0 or 1.");
  await (await getDb()).update(J).set({ ownTeam: team, updatedAt: new Date() }).where(eq(J.id, jobId));
  revalidatePath(`/dashboard/analysis/${jobId}`);
  return { ok: true };
}

export async function renameJob(jobId: string, title: string): Promise<Result> {
  if (!(await mine(jobId))) return fail("Video not found.");
  const t = title.trim().slice(0, 120);
  if (!t) return fail("Give it a name.");
  await (await getDb()).update(J).set({ title: t, updatedAt: new Date() }).where(eq(J.id, jobId));
  revalidatePath("/dashboard/analysis");
  return { ok: true };
}

export async function deleteJob(jobId: string): Promise<Result> {
  const own = await mine(jobId);
  if (!own) return fail("Video not found.");
  await (await getDb()).delete(J).where(eq(J.id, jobId));
  await removeJobFiles(own.job);
  revalidatePath("/dashboard/analysis");
  return { ok: true };
}
