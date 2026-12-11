import { Readable } from "node:stream";
import { eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { orgFor } from "@/lib/org-data";
import { storage } from "@/lib/storage";

/** GET /api/production/replays/{id} — the replay MP4, with Range support, for members of the organisation. Never public. */
export async function GET(request: Request, ctx: RouteContext<"/api/production/replays/[id]">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const db = await getDb();
  const [r] = await db.select({ key: S.replays.storageKey, size: S.replays.sizeBytes, slug: S.organizations.slug }).from(S.replays)
    .innerJoin(S.productionSessions, eq(S.productionSessions.id, S.replays.sessionId)).innerJoin(S.venues, eq(S.venues.id, S.productionSessions.venueId))
    .innerJoin(S.organizations, eq(S.organizations.id, S.venues.organizationId)).where(eq(S.replays.id, id));
  if (!r || !(await orgFor(r.slug, "view"))) return new Response("Not found", { status: 404 });

  let range: { start: number; end?: number } | undefined;
  const header = request.headers.get("range");
  if (header) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(header);
    if (!m || (m[1] === "" && m[2] === "")) return new Response("Bad range", { status: 416 });
    range = m[1] === "" ? { start: Math.max(0, r.size - Number(m[2])) } : { start: Number(m[1]), end: m[2] ? Number(m[2]) : undefined };
  }
  const opened = await storage.open(r.key, range);
  if (!opened) return new Response("Range not satisfiable", { status: 416, headers: { "Content-Range": `bytes */${r.size}` } });
  const headers: Record<string, string> = {
    "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Content-Length": String(opened.end - opened.start + 1),
    "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store",
  };
  if (range) headers["Content-Range"] = `bytes ${opened.start}-${opened.end}/${opened.size}`;
  return new Response(Readable.toWeb(opened.stream) as ReadableStream, { status: range ? 206 : 200, headers });
}
