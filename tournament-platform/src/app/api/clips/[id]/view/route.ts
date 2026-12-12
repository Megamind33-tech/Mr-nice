import { eq, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { clientIp, tooMany } from "@/lib/rate";

/**
 * Body { ms, completed }. Counts a view at most once per visitor per clip every 30 minutes, and adds
 * watch time (capped at the clip's length times 3, so a looping tab cannot inflate it).
 */
export async function POST(req: Request, ctx: RouteContext<"/api/clips/[id]/view">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ ok: false }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { ms?: unknown; completed?: unknown };
  const db = await getDb();
  const [c] = await db.select({ len: sql<number>`${S.clips.endSec} - ${S.clips.startSec}` }).from(S.clips).where(eq(S.clips.id, id));
  if (!c) return Response.json({ ok: false }, { status: 404 });
  if (await tooMany(`clipview:${await clientIp()}:${id}`, 1, 30 * 60 * 1000)) return Response.json({ ok: true, counted: false });
  const ms = Math.max(0, Math.min(Number(body.ms) || 0, c.len * 3000));
  await db.update(S.clips).set({
    views: sql`${S.clips.views} + 1`, watchMs: sql`${S.clips.watchMs} + ${Math.round(ms)}`,
    completions: sql`${S.clips.completions} + ${body.completed === true ? 1 : 0}`,
  }).where(eq(S.clips.id, id));
  // per-day plays, for players' audience growth charts
  await db.insert(S.clipViewDays).values({ clipId: id, day: new Date().toISOString().slice(0, 10), views: 1 })
    .onConflictDoUpdate({ target: [S.clipViewDays.clipId, S.clipViewDays.day], set: { views: sql`${S.clipViewDays.views} + 1` } });
  return Response.json({ ok: true, counted: true });
}
