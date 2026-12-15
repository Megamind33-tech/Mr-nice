import { getSharedClip, streamStored } from "@/lib/analysis-data";

/** The match video behind a shared clip link. Anyone holding the unguessable token can watch; nothing else is exposed. */
export async function GET(request: Request, ctx: RouteContext<"/api/analysis/clip/[token]/video">) {
  const row = await getSharedClip((await ctx.params).token);
  if (!row) return new Response("Not found", { status: 404 });
  return streamStored(request, row.job.videoKey, row.job.videoMime, "private, max-age=120");
}
