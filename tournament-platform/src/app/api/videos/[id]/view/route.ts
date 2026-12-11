import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { clientIp, tooMany } from "@/lib/rate";
import { getMatch, videoIsPublic } from "@/lib/data";

/** Counts one view per visitor per video every 30 minutes. Only public, visible videos count. */
export async function POST(_req: Request, ctx: RouteContext<"/api/videos/[id]/view">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json({ ok: false }, { status: 404 });
  const db = await getDb();
  const [v] = await db.select().from(schema.matchVideos).where(eq(schema.matchVideos.id, id));
  const m = v ? await getMatch(v.matchId) : null;
  if (!v || !m || v.hidden || !videoIsPublic(m)) return Response.json({ ok: false }, { status: 404 });
  if (await tooMany(`view:${await clientIp()}:${id}`, 1, 30 * 60 * 1000)) return Response.json({ ok: true, counted: false });
  await db.update(schema.matchVideos).set({ views: sql`${schema.matchVideos.views} + 1` }).where(eq(schema.matchVideos.id, id));
  return Response.json({ ok: true, counted: true });
}
