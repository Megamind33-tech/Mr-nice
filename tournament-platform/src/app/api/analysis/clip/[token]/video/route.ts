import { getSharedClip, getSharedPlaylist, streamStored } from "@/lib/analysis-data";

/** The match video behind a shared clip link. Anyone holding the unguessable token can watch; nothing else is exposed. */
export async function GET(request: Request, ctx: RouteContext<"/api/analysis/clip/[token]/video">) {
  const token = (await ctx.params).token;
  const job = (await getSharedClip(token))?.job ?? (await getSharedPlaylist(token))?.job;
  if (!job) return new Response("Not found", { status: 404 });
  return streamStored(request, job.videoKey, job.videoMime, "private, max-age=120");
}
