import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { cleanJersey, cleanName, cleanPreview } from "./jersey";

/** Same-origin only: the studio runs in a frame on this site, so a form on another site cannot save into a club. */
export function sameOrigin(req: Request) {
  const o = req.headers.get("origin");
  return !o || o === new URL(req.url).origin;
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json", "cache-control": "private, no-store" } });
export { json };

/** Who is saving: the signed-in club's owner or admin. */
export async function saver() {
  const u = await getUser(); const c = u && await clubForUser(u.id);
  return c ? c.club : null;
}

/** Make or update a club's Jersey Studio design, and (optionally) attach it to one of the club's draft orders. */
export async function saveJersey(req: Request, id: string | null) {
  if (!sameOrigin(req)) return json({ error: "Not allowed from here." }, 403);
  const club = await saver();
  if (!club) return json({ error: "Sign in to your club to save designs." }, 401);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "That did not look like a design." }, 400); }
  const c = cleanJersey(body.doc);
  if (!c.ok) return json({ error: c.error }, 400);
  const name = cleanName(body.name) || "Untitled kit";
  const d = c.value.KIT, row = {
    name, engine: "jersey", garment: c.value.cloth, studio: { doc: c.value, preview: cleanPreview(body.preview) },
    primary: d.primary, secondary: c.value.DS.c2, trim: d.trim, textColor: c.value.DS.c2, updatedAt: new Date(),
  };
  const db = await getDb();
  let designId = id;
  if (id) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Not found." }, 404);
    const [r] = await db.update(S.kitDesigns).set(row).where(and(eq(S.kitDesigns.id, id), eq(S.kitDesigns.clubId, club.id), eq(S.kitDesigns.engine, "jersey"))).returning({ id: S.kitDesigns.id });
    if (!r) return json({ error: "Not found." }, 404);
  } else {
    const [r] = await db.insert(S.kitDesigns).values({ ...row, clubId: club.id }).returning({ id: S.kitDesigns.id });
    designId = r.id;
  }
  // Attach to the order: only the club's own order, and only while it is still a draft (a sent order keeps its frozen design).
  let attached: string | null = null;
  const order = typeof body.order === "string" && /^[0-9a-f-]{36}$/i.test(body.order) ? body.order : null;
  if (order && designId) {
    const [o] = await db.update(S.kitOrders).set({ designId, updatedAt: new Date() })
      .where(and(eq(S.kitOrders.id, order), eq(S.kitOrders.clubId, club.id), eq(S.kitOrders.status, "draft"))).returning({ id: S.kitOrders.id });
    attached = o?.id ?? null;
  }
  return json({ id: designId, name, attached });
}
