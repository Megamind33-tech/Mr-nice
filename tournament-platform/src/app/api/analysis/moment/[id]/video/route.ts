import { getUser } from "@/lib/auth";
import { myPlayer } from "@/lib/player-studio";
import { getPlayerMoment, streamStored } from "@/lib/analysis-data";

/** The video behind one of a player's own moments. Signed in, and only for the player the moment is about. */
export async function GET(request: Request, ctx: RouteContext<"/api/analysis/moment/[id]/video">) {
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) return new Response("Not found", { status: 404 });
  const row = await getPlayerMoment((await ctx.params).id, me.p.id);
  if (!row) return new Response("Not found", { status: 404 });
  return streamStored(request, row.job.videoKey, row.job.videoMime, "private, max-age=120");
}
