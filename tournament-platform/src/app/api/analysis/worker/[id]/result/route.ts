import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { after } from "next/server";
import { workerAuthorised } from "@/lib/analysis-data";
import { syncAnalysis } from "@/lib/analysis-sync";
import { storage } from "@/lib/storage";

const MAX_BYTES = 400 * 1024 * 1024;

/** The worker posts its JSON. ?stage=track saves tracking; ?stage=project saves the metric version and finishes the job. */
export async function POST(request: Request, ctx: RouteContext<"/api/analysis/worker/[id]/result">) {
  if (!workerAuthorised(request)) return new Response("Unauthorised", { status: 401 });
  const { id } = await ctx.params;
  const stage = new URL(request.url).searchParams.get("stage");
  if (!/^[0-9a-f-]{36}$/.test(id) || (stage !== "track" && stage !== "project") || !request.body) return new Response("Bad request", { status: 400 });
  const J = schema.analysisJobs;
  const db = await getDb();
  const [job] = await db.select().from(J).where(eq(J.id, id));
  if (!job || job.status !== (stage === "track" ? "tracking" : "projecting")) return Response.json({ error: "Job is not waiting for this result." }, { status: 409 });

  const key = `${randomUUID()}.json`;
  const out = await storage.create(key);
  let total = 0;
  try {
    const reader = request.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_BYTES) throw new Error("TOO_LARGE");
      await out.write(value);
    }
    await out.end();
  } catch {
    await out.abort();
    return Response.json({ error: "Result too large or interrupted." }, { status: 413 });
  }

  const spent = job.stageStartedAt ? Math.max(0, Date.now() - job.stageStartedAt.getTime()) : 0; // worker time for the cost per match
  const old = stage === "track" ? job.trackingKey : job.analysisKey;
  const patch = stage === "track"
    ? { trackingKey: key, status: job.calibration ? "project_queued" : "tracked", progress: 1, message: null, error: null, computeMs: job.computeMs + spent, stageStartedAt: null, updatedAt: new Date() }
    : { analysisKey: key, status: "ready", progress: 1, message: null, error: null, computeMs: job.computeMs + spent, stageStartedAt: null, updatedAt: new Date() };
  await db.update(J).set(patch).where(and(eq(J.id, id), eq(J.status, job.status)));
  if (stage === "project") after(() => syncAnalysis(id)); // a re-measured video refreshes its numbers by itself
  if (old) await storage.remove(old).catch(() => {});
  return Response.json({ ok: true });
}
