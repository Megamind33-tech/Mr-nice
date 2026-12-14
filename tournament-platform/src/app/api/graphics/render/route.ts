import { getUser } from "@/lib/auth";
import { clubForArea } from "@/lib/club-studio";
import { specProblem } from "@/lib/graphics/spec";
import sharp from "sharp";
import { pngResponse, renderPng } from "@/lib/graphics/server";

export const maxDuration = 60;

/** Live preview and download for the studio: POST a spec, get the picture. ?w= sets the width (120 to 2400). Club media staff only. */
export async function POST(request: Request) {
  const user = await getUser();
  const club = user ? await clubForArea(user.id, "media") : null;
  if (!club) return Response.json({ error: "Sign in with your club account." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const problem = specProblem(body);
  if (problem) return Response.json({ error: problem }, { status: 400 });
  const q = new URL(request.url).searchParams, w = Math.min(4000, Math.max(120, Number(q.get("w")) || 640)), fmt = q.get("fmt");
  const png = await renderPng(body, w);
  if (fmt === "jpg") return pngResponse(await sharp(png).flatten({ background: "#000" }).jpeg({ quality: 92, mozjpeg: true }).toBuffer(), "private, no-store", undefined, "image/jpeg");
  if (fmt === "webp") return pngResponse(await sharp(png).webp({ quality: 92 }).toBuffer(), "private, no-store", undefined, "image/webp");
  return pngResponse(png, "private, no-store");
}
