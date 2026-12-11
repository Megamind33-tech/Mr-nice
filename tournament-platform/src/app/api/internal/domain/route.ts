import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";

/** Maps a verified custom domain to its club slug. Used only by the host-routing proxy. The mapping is public by nature (DNS). */
export async function GET(request: Request) {
  const host = (new URL(request.url).searchParams.get("host") ?? "").toLowerCase();
  if (!/^[a-z0-9.-]{3,253}$/.test(host)) return Response.json({ slug: null });
  const db = await getDb();
  const [c] = await db.select({ slug: schema.clubs.slug }).from(schema.clubs)
    .where(and(eq(schema.clubs.customDomain, host), eq(schema.clubs.domainVerified, true), eq(schema.clubs.plan, "premium"), eq(schema.clubs.suspended, false)));
  return Response.json({ slug: c?.slug ?? null }, { headers: { "Cache-Control": "no-store" } });
}
