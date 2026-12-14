import { elementDef } from "@/lib/graphics/spec";
import { renderElementPreview } from "@/lib/graphics/compose";
import { pngResponse } from "@/lib/graphics/server";

/** Thumbnail of an element for the studio's library: /graphic-art/element/<kind>?c=ff6e1e */
const cache = new Map<string, Buffer>();

export async function GET(req: Request, { params }: RouteContext<"/graphic-art/element/[kind]">) {
  const { kind } = await params;
  if (!elementDef(kind)) return new Response("Not found", { status: 404 });
  const q = new URL(req.url).searchParams.get("c") ?? "";
  const color = /^[0-9a-f]{6}$/i.test(q) ? `#${q}` : "#ffffff";
  const key = `${kind}|${color}`;
  let buf = cache.get(key);
  if (!buf) { buf = await renderElementPreview(kind, color); if (cache.size > 200) cache.delete(cache.keys().next().value!); cache.set(key, buf); }
  return pngResponse(buf, "public, max-age=3600, stale-while-revalidate=86400");
}
