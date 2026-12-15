import { getUser } from "@/lib/auth";
import { clubForArea } from "@/lib/club-studio";
import { getJob, streamStored } from "@/lib/analysis-data";

/** The club's own footage, never public. Range requests so the viewer can seek. */
export async function GET(request: Request, ctx: RouteContext<"/api/analysis/[id]/video">) {
  const { id } = await ctx.params;
  const user = await getUser();
  const club = user ? await clubForArea(user.id, "squad") : null;
  const job = club ? await getJob(club.id, id) : null;
  if (!job) return new Response("Not found", { status: 404 });
  return streamStored(request, job.videoKey, job.videoMime, "private, no-store");
}
