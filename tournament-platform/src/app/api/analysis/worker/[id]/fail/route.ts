import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { workerAuthorised } from "@/lib/analysis-data";

/** A failed tracking run ends the job. A failed projection falls back to "tracked" so the coach can fix the calibration. */
export async function POST(request: Request, ctx: RouteContext<"/api/analysis/worker/[id]/fail">) {
  if (!workerAuthorised(request)) return new Response("Unauthorised", { status: 401 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const b = (await request.json().catch(() => null)) as { error?: string } | null;
  const J = schema.analysisJobs;
  const db = await getDb();
  const error = (b?.error ?? "The worker could not process this video.").slice(0, 300);
  await db.update(J).set({ status: "tracked", error, updatedAt: new Date() }).where(and(eq(J.id, id), eq(J.status, "projecting")));
  await db.update(J).set({ status: "failed", error, updatedAt: new Date() }).where(and(eq(J.id, id), inArray(J.status, ["tracking", "queued"])));
  return Response.json({ ok: true });
}
