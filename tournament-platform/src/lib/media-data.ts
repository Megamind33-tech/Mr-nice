import "server-only";
import { and, desc, eq, gt, inArray } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { canWatch, totalsBy } from "@/lib/media-earnings";
import { isAdminEmail } from "@/lib/admin";

/** Confirmed fan support for a club or player, by currency and (for clubs) by video, with the full split. */
export async function mediaEarnings(type: "club" | "player", id: string) {
  const db = await getDb();
  const rows = await db.select({ id: S.billingPayments.id, sourceId: S.billingPayments.sourceId, currency: S.billingPayments.currency, at: S.billingPayments.confirmedAt,
    gross: S.billingPayments.amountMinor, fee: S.billingPayments.providerFeeMinor, gsn: S.billingPayments.commissionMinor, net: S.billingPayments.beneficiaryMinor,
    status: S.billingPayments.status, title: S.matchVideos.title })
    .from(S.billingPayments).leftJoin(S.matchVideos, eq(S.matchVideos.id, S.billingPayments.sourceId))
    .where(and(eq(S.billingPayments.purpose, "media"), eq(S.billingPayments.beneficiaryType, type), eq(S.billingPayments.beneficiaryId, id), inArray(S.billingPayments.status, ["succeeded", "partially_refunded"])))
    .orderBy(desc(S.billingPayments.confirmedAt));
  const norm = rows.map((r) => ({ ...r, key: `${r.currency}|${r.sourceId ?? ""}`, grossMinor: r.gross, providerFeeMinor: r.fee ?? 0, commissionMinor: r.gsn, beneficiaryMinor: r.net ?? 0 }));
  const byCurrency = totalsBy(norm.map((r) => ({ ...r, key: r.currency })));
  const bySource = totalsBy(norm);
  const titles = new Map(norm.map((r) => [r.key, r.title]));
  return { byCurrency: [...byCurrency].map(([currency, t]) => ({ currency, ...t })), bySource: [...bySource].map(([key, t]) => ({ key, currency: key.split("|")[0], videoId: key.split("|")[1], title: titles.get(key), ...t })) };
}

/** Whether this user may play this match video's file (see canWatch). The posting club is the match's club. */
export async function videoAccess(v: { id: string; priceMinor: number | null; clubId: string }, user: { id: string; email: string } | null) {
  if (v.priceMinor === null) return true;
  if (!user) return false;
  const db = await getDb();
  const [[own], [bought], pass] = await Promise.all([
    db.select({ id: S.clubs.id }).from(S.clubs).where(and(eq(S.clubs.id, v.clubId), eq(S.clubs.ownerId, user.id))),
    db.select({ id: S.videoPurchases.id }).from(S.videoPurchases).where(and(eq(S.videoPurchases.videoId, v.id), eq(S.videoPurchases.userId, user.id), eq(S.videoPurchases.status, "paid"))).limit(1),
    activePass(v.clubId, user.id),
  ]);
  return canWatch(v, { ownsClub: !!own, admin: isAdminEmail(user.email), purchased: !!bought, pass: !!pass });
}

/** The fan's running season pass for this club, if any (the one that ends last). */
export async function activePass(clubId: string, userId: string) {
  const db = await getDb();
  const [p] = await db.select({ endsAt: S.videoPasses.endsAt }).from(S.videoPasses)
    .where(and(eq(S.videoPasses.clubId, clubId), eq(S.videoPasses.userId, userId), eq(S.videoPasses.status, "paid"), gt(S.videoPasses.endsAt, new Date())))
    .orderBy(desc(S.videoPasses.endsAt)).limit(1);
  return p ?? null;
}
