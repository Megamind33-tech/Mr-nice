import { FORMATS, defaultSpec, normalizeSpec, templateById } from "@/lib/graphics/spec";
import { pngResponse, renderPng } from "@/lib/graphics/server";


/**
 * A built-in template with sample text and the sample players, for the template gallery.
 *   /graphic-art/template/<id>?w=360&format=post&c=ff6e1e   (c: primary colour)
 */
const cache = new Map<string, Buffer>();

export async function GET(req: Request, { params }: RouteContext<"/graphic-art/template/[id]">) {
  const { id } = await params;
  if (!templateById(id)) return new Response("Not found", { status: 404 });
  const url = new URL(req.url);
  const w = Math.min(900, Math.max(160, Number(url.searchParams.get("w")) || 360));
  const format = FORMATS.find((f) => f.id === url.searchParams.get("format"))?.id ?? "post";
  const c = /^[0-9a-f]{6}$/i.test(url.searchParams.get("c") ?? "") ? `#${url.searchParams.get("c")}` : undefined;
  const key = `${id}|${format}|${c ?? ""}|${w}`;
  let buf = cache.get(key);
  if (!buf) {
    const spec = normalizeSpec({ ...defaultSpec(id, format), ...(c ? { colors: { primary: c, secondary: templateById(id)!.colors[1] } } : {}), photo: { key: "sample-1" }, photo2: { key: "sample-2" } });
    buf = await renderPng(spec, w);
    if (cache.size > 120) cache.delete(cache.keys().next().value!);
    cache.set(key, buf);
  }
  return pngResponse(buf, "public, max-age=3600, stale-while-revalidate=86400");
}
