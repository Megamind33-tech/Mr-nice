import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { totalsBy } from "@/lib/media-earnings";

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
