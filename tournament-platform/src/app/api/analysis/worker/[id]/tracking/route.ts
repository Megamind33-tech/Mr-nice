import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { streamStored, workerAuthorised } from "@/lib/analysis-data";

export async function GET(request: Request, ctx: RouteContext<"/api/analysis/worker/[id]/tracking">) {
  if (!workerAuthorised(request)) return new Response("Unauthorised", { status: 401 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const [job] = await (await getDb()).select().from(schema.analysisJobs).where(eq(schema.analysisJobs.id, id));
  return job?.trackingKey ? streamStored(request, job.trackingKey, "application/json", "private, no-store") : new Response("Not found", { status: 404 });
}
