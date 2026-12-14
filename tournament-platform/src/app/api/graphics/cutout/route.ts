import sharp from "sharp";
import { getUser } from "@/lib/auth";
import { clubForArea } from "@/lib/club-studio";
import { cutOut } from "@/lib/graphics/cutout";
import { readMedia, storeImage } from "@/lib/graphics/server";

export const maxDuration = 120;
const MAX = 12 * 1024 * 1024;

/**
 * Cuts the person out of a photo and stores the transparent PNG.
 *   POST /api/graphics/cutout            body: the photo's bytes (JPG, PNG or WebP, up to 12 MB)
 *   POST /api/graphics/cutout?from=<key> cuts out a photo the club already uploaded (a player's picture, for example)
 * Returns { key, engine }. Club media staff only.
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
  try {
    const { png, engine } = await cutOut(bytes);
    return Response.json({ key: await storeImage(png, "png"), engine });
  } catch (err) {
    return Response.json({ error: err instanceof Error && err.message.startsWith("No person") ? err.message : "The cut-out failed. Try another photo." }, { status: 422 });
  }
}
