import { getUser } from "@/lib/auth";
import { clubForArea } from "@/lib/club-studio";
import { getJob, streamStored } from "@/lib/analysis-data";

/** The worker's result for this job: metres and metrics once calibrated, tracking only before that. */
export async function GET(request: Request, ctx: RouteContext<"/api/analysis/[id]/data">) {
  const { id } = await ctx.params;
  const user = await getUser();
  const club = user ? await clubForArea(user.id, "squad") : null;
  const job = club ? await getJob(club.id, id) : null;
  const key = job?.analysisKey ?? job?.trackingKey;
  if (!job || !key) return new Response("Not ready", { status: 404 });
  return streamStored(request, key, "application/json", "private, no-store");
}
