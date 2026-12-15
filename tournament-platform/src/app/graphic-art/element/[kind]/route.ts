import { ELEMENTS } from "@/lib/graphics/spec";
import { renderElementPreview } from "@/lib/graphics/compose";
import { pngResponse } from "@/lib/graphics/server";

/** Thumbnail of a library element: /graphic-art/element/<index>?c=ff6e1e&d=2d8cff (index into the ELEMENTS list). */
const cache = new Map<string, Buffer>();
const hex = (v: string | null, d: string) => (/^[0-9a-f]{6}$/i.test(v ?? "") ? `#${v}` : d);

export async function GET(req: Request, { params }: RouteContext<"/graphic-art/element/[kind]">) {
  const { kind } = await params;
  const i = Number(kind);
  if (!Number.isInteger(i) || i < 0 || i >= ELEMENTS.length) return new Response("Not found", { status: 404 });
  const q = new URL(req.url).searchParams, c = hex(q.get("c"), "#ffffff"), d = hex(q.get("d"), "#2d8cff");
  const key = `${i}|${c}|${d}`;
  let buf = cache.get(key);
  if (!buf) { buf = await renderElementPreview(i, c, d); if (cache.size > 400) cache.delete(cache.keys().next().value!); cache.set(key, buf); }
  return pngResponse(buf, "public, max-age=3600, stale-while-revalidate=86400");
}
