import { and, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { clubForArea } from "@/lib/club-studio";
import { formatById, normalizeSpec } from "@/lib/graphics/spec";
import { pngResponse, renderPng } from "@/lib/graphics/server";

export const maxDuration = 60;

/** A saved graphic as a PNG: full size for download, or ?w= for thumbnails. Only the club's own media staff. */
export async function GET(req: Request, { params }: RouteContext<"/dashboard/graphics/[id]/download">) {
  const { id } = await params;
  const user = await getUser();
  const club = user ? await clubForArea(user.id, "media") : null;
  if (!club || !/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const [g] = await (await getDb()).select().from(S.graphics).where(and(eq(S.graphics.id, id), eq(S.graphics.clubId, club.id)));
  if (!g) return new Response("Not found", { status: 404 });
  const spec = normalizeSpec(g.spec), asked = Number(new URL(req.url).searchParams.get("w"));
  const full = !asked;
  const name = `${g.name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "graphic"}.png`;
  return pngResponse(await renderPng(spec, full ? formatById(spec.format).w : Math.min(2400, Math.max(120, asked))), full ? "private, no-store" : "private, max-age=60", full ? name : undefined);
}
