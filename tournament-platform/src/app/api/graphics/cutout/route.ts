import sharp from "sharp";
import { getUser } from "@/lib/auth";
import { clubForArea } from "@/lib/club-studio";
import { OutOfMemory, cutOut } from "@/lib/graphics/cutout";
import { readMedia, storeImage } from "@/lib/graphics/server";

export const maxDuration = 120;
const MAX = 12 * 1024 * 1024;

/**
 * Cuts the person out of a photo and stores the transparent PNG.
 *   POST /api/graphics/cutout            body: the photo's bytes (JPG, PNG or WebP, up to 12 MB)
 *   POST /api/graphics/cutout?from=<key> cuts out a photo the club already uploaded (a player's picture, for example)
 *   ?quality=fast   a quicker, rougher cut-out (about 3 seconds) instead of the best one (10 to 20 seconds)
 *   ?keep=1         no cut-out: just store the picture (resized) so it can be placed as a picture layer
 * Returns { key, src, engine }: `src` is the stored original so the cut-out can be redone. Club media staff only.
 */
export async function POST(request: Request) {
  const user = await getUser();
  const club = user ? await clubForArea(user.id, "media") : null;
  if (!club) return Response.json({ error: "Sign in with your club account." }, { status: 401 });
  const from = new URL(request.url).searchParams.get("from");
  let bytes: Buffer | null;
  if (from) {
    if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(from)) return Response.json({ error: "That photo could not be found." }, { status: 404 });
    bytes = await readMedia(from);
    if (!bytes) return Response.json({ error: "That photo could not be found." }, { status: 404 });
  } else {
    if (Number(request.headers.get("content-length") ?? 0) > MAX) return Response.json({ error: "The photo is larger than 12 MB." }, { status: 413 });
    bytes = Buffer.from(await request.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX) return Response.json({ error: "The photo must be under 12 MB." }, { status: 413 });
  }
  const meta = await sharp(bytes, { failOn: "none" }).metadata().catch(() => null);
  if (!meta || !["jpeg", "png", "webp"].includes(meta.format ?? "")) return Response.json({ error: "Use a JPG, PNG or WebP photo." }, { status: 415 });
  if ((meta.width ?? 0) < 200 || (meta.height ?? 0) < 200) return Response.json({ error: "That photo is too small. Use one at least 200 pixels wide." }, { status: 422 });
  const q = new URL(request.url).searchParams;
  try {
    if (q.get("keep")) {
      const png = await sharp(bytes, { failOn: "none" }).rotate().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true }).ensureAlpha().png().toBuffer();
      return Response.json({ key: await storeImage(png, "png"), src: "", engine: "none" });
    }
    const quality = q.get("quality") === "fast" ? "fast" : "best";
    const { png, engine } = await cutOut(bytes, quality);
    // Keep the (resized) original beside the cut-out, so the studio can show before and after and redo it with the other engine.
    const src = from ?? (await storeImage(await sharp(bytes, { failOn: "none" }).rotate().resize({ width: 1800, height: 1800, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer(), "jpg"));
    return Response.json({ key: await storeImage(png, "png"), src, engine });
  } catch (err) {
    if (err instanceof OutOfMemory) return Response.json({ error: err.message }, { status: 503 });
    return Response.json({ error: err instanceof Error && err.message.startsWith("No person") ? err.message : "The cut-out failed. Try another photo." }, { status: 422 });
  }
}
