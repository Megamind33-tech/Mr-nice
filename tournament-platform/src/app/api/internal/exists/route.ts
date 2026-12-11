import { getClubBySlug, getMatch, getPlayerById } from "@/lib/data";
import { getLive, getTournament } from "@/lib/site-data";
import { clubBySlug, getVideo } from "@/lib/library";

/**
 * Existence check used only by the proxy so unknown pages can return a real 404 status (a not-found raised after
 * streaming has begun would still be sent as 200). It answers a yes/no about public pages, nothing more.
 */
export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const kind = sp.get("kind") ?? ""; const key = (sp.get("key") ?? "").slice(0, 200);
  let found = false;
  try {
    if (kind === "watch") found = !!(await getVideo(key));
    else if (kind === "channel") found = !!(await clubBySlug(key));
    else if (kind === "club") { const c = await getClubBySlug(key); found = !!c && !c.suspended; }
    else if (kind === "match") found = !!(await getMatch(key));
    else if (kind === "player") found = !!(await getPlayerById(key));
    else if (kind === "tournament") found = !!(await getTournament(key));
    else if (kind === "live") found = !!(await getLive(key));
    else found = true; // unknown kinds are not ours to judge
  } catch { found = true; } // never turn a lookup failure into a false 404
  return Response.json({ found }, { headers: { "Cache-Control": "no-store" } });
}
