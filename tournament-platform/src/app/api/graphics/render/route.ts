import { getUser } from "@/lib/auth";
import { clubForArea } from "@/lib/club-studio";
import { specProblem } from "@/lib/graphics/spec";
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
  const w = Math.min(2400, Math.max(120, Number(new URL(request.url).searchParams.get("w")) || 640));
  return pngResponse(await renderPng(body, w), "private, no-store");
}
