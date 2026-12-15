import { and, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { jerseyOf } from "@/lib/kit/server";
import { json, saveJersey, saver } from "@/lib/kit/jersey-save";

/** Open one of the club's Jersey Studio designs. */
export async function GET(_req: Request, { params }: RouteContext<"/api/kit/jersey/[id]">) {
  const { id } = await params;
  const club = await saver();
  if (!club || !/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Not found." }, 404);
  const [d] = await (await getDb()).select().from(S.kitDesigns).where(and(eq(S.kitDesigns.id, id), eq(S.kitDesigns.clubId, club.id)));
  const j = d && jerseyOf(d);
  return j ? json({ id: d.id, name: d.name, doc: j.doc }) : json({ error: "Not found." }, 404);
}
/** Save over one of the club's designs. */
export async function PUT(req: Request, { params }: RouteContext<"/api/kit/jersey/[id]">) {
  return saveJersey(req, (await params).id);
}
