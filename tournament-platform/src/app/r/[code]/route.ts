import { NextResponse, type NextRequest } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { isRefCode, REF_COOKIE } from "@/lib/shop-checkout";

/** A player's shop link: remembers the referral for 30 days, counts the click, and opens the club shop. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase();
  if (!isRefCode(code)) return NextResponse.redirect(new URL("/", req.url));
  const db = await getDb();
  const [l] = await db.select({ id: S.referralLinks.id, slug: S.clubs.slug }).from(S.referralLinks).innerJoin(S.clubs, eq(S.clubs.id, S.referralLinks.clubId))
    .where(and(eq(S.referralLinks.code, code), eq(S.referralLinks.active, true)));
  if (!l) return NextResponse.redirect(new URL("/", req.url));
  await db.update(S.referralLinks).set({ clicks: sql`${S.referralLinks.clicks} + 1` }).where(eq(S.referralLinks.id, l.id));
  const res = NextResponse.redirect(new URL(`/clubs/${l.slug}/shop`, req.url));
  res.cookies.set(REF_COOKIE, code, { maxAge: 30 * 86400, httpOnly: true, sameSite: "lax", path: "/" });
  return res;
}
