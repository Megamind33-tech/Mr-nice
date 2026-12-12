import { getUser } from "@/lib/auth";
import { getFeed } from "@/lib/feed";

/** POST { seen: string[] } → the next clips for this viewer. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { seen?: unknown };
  const seen = Array.isArray(body.seen) ? body.seen.map(String) : [];
  const user = await getUser();
  return Response.json({ clips: await getFeed({ userId: user?.id ?? null, seen, limit: 6 }) });
}
