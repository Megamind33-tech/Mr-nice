import { NextResponse, type NextRequest } from "next/server";
import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { isHttpsUrl } from "@/lib/ads";

/** A campaign's tracked link for one club. Counts the visit (measured by GSN) and sends the visitor to the business. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.redirect(new URL("/", req.url));
  const db = await getDb();
  const [r] = await db.select({ url: S.adCampaigns.linkUrl }).from(S.adPlacements).innerJoin(S.adCampaigns, eq(S.adCampaigns.id, S.adPlacements.campaignId))
    .where(and(eq(S.adPlacements.id, id), inArray(S.adPlacements.status, ["approved", "published", "verified", "proof_rejected"])));
  if (!r?.url || !isHttpsUrl(r.url)) return NextResponse.redirect(new URL("/", req.url));
  if (!/bot|crawler|spider|preview/i.test(req.headers.get("user-agent") ?? "")) await db.update(S.adPlacements).set({ clicks: sql`${S.adPlacements.clicks} + 1` }).where(eq(S.adPlacements.id, id));
  return NextResponse.redirect(r.url, 302);
}
