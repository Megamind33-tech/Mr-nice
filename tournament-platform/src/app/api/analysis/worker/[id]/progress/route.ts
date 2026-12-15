import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { workerAuthorised } from "@/lib/analysis-data";

export async function POST(request: Request, ctx: RouteContext<"/api/analysis/worker/[id]/progress">) {
  if (!workerAuthorised(request)) return new Response("Unauthorised", { status: 401 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const b = (await request.json().catch(() => null)) as { progress?: number; message?: string } | null;
  const progress = typeof b?.progress === "number" ? Math.min(1, Math.max(0, b.progress)) : 0;
  const J = schema.analysisJobs;
  await (await getDb()).update(J).set({ progress, message: (b?.message ?? "").slice(0, 120) || null, updatedAt: new Date() }).where(and(eq(J.id, id), inArray(J.status, ["tracking", "projecting"])));
  return Response.json({ ok: true });
}
