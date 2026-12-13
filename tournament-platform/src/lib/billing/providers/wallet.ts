import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, gte, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { limitProblem, pickLots, refundToWallet, walletDiscount, WALLET_EXCLUDED, WALLET_PROVIDER, formatGrands } from "@/lib/wallet";
import type { PaymentProvider } from "./types";

/** A refusal the customer should read as it is (not enough Grands, a limit), rather than a generic failure. */
export class WalletRefusal extends Error { userMessage: string; constructor(m: string) { super(m); this.userMessage = m; } }

/**
 * GSN Grands as a way to pay. Nothing leaves GSN: the Grands are taken from the fan's lots in the same step, so the
 * payment is confirmed by GSN's own records, through the same verify → applySuccess path as every provider.
 * The money behind the Grands stays in the provider balance they were topped up through (funding_provider), which
 * is where the club's or player's share is later paid out from.
 */
export function walletProvider(currencies: string[]): PaymentProvider {
  return {
    id: WALLET_PROVIDER, name: "GSN Grands", testMode: false, methods: [], countries: "*", currencies,
    async startCheckout(p) {
      const db = await getDb();
      const [pay] = await db.select().from(S.billingPayments).where(eq(S.billingPayments.id, p.paymentId));
      if (!pay || pay.status !== "initiated") throw new WalletRefusal("This payment can't be paid with Grands.");
      if (WALLET_EXCLUDED.has(pay.purpose)) throw new WalletRefusal("Grands can't be used for this payment. Choose another way to pay.");
      const [rate] = await db.select().from(S.walletRates).where(eq(S.walletRates.currency, pay.currency));
      if (!rate) throw new WalletRefusal(`Grands aren't available in ${pay.currency} yet.`);
      const show = (m: number) => formatGrands(m, rate.minorPerGrand);
      const discount = walletDiscount({ grossMinor: pay.amountMinor, commissionBp: pay.commissionBp, toGsn: pay.beneficiaryType === "gsn" });
      const due = pay.amountMinor - discount;
      const ref = `wal_${pay.id}`;
      await db.transaction(async (tx) => {
        const [lim] = await tx.select().from(S.walletSettings).where(eq(S.walletSettings.userId, pay.userId));
        const month = new Date(); month.setUTCDate(1); month.setUTCHours(0, 0, 0, 0);
        const [spent] = await tx.select({ n: sql<number>`coalesce(-sum(${S.walletEntries.amountMinor}),0)::bigint` }).from(S.walletEntries)
          .where(and(eq(S.walletEntries.userId, pay.userId), eq(S.walletEntries.kind, "spend"), eq(S.walletEntries.currency, pay.currency), gte(S.walletEntries.createdAt, month)));
        const over = limitProblem({ limitMinor: lim && lim.currency === pay.currency ? lim.monthlyLimitMinor : null, spentThisMonthMinor: Number(spent?.n ?? 0), amountMinor: due, show });
        if (over) throw new WalletRefusal(over);
        const lots = await tx.select().from(S.walletLots).where(and(eq(S.walletLots.userId, pay.userId), eq(S.walletLots.currency, pay.currency))).for("update");
        const pick = pickLots(lots, pay.currency, due);
        if (!pick) {
          const have = lots.reduce((a, l) => a + l.remainingMinor, 0);
          throw new WalletRefusal(have >= due ? "Your Grands are split across top-ups from different payment providers, and none covers this alone. Top up or pay another way."
            : `You need ${show(due)} and have ${show(have)}. Top up your wallet or pay another way.`);
        }
        for (const t of pick.take) {
          const done = await tx.update(S.walletLots).set({ remainingMinor: sql`${S.walletLots.remainingMinor} - ${t.amount}` })
            .where(and(eq(S.walletLots.id, t.lot.id), gte(S.walletLots.remainingMinor, t.amount))).returning({ id: S.walletLots.id });
          if (!done.length) throw new WalletRefusal("Your balance changed just now. Try again.");
          await tx.insert(S.walletEntries).values({ userId: pay.userId, lotId: t.lot.id, paymentId: pay.id, kind: "spend", amountMinor: -t.amount, currency: pay.currency, memo: pay.description });
        }
        await tx.update(S.billingPayments).set({ fundingProvider: pick.provider, fundingMode: pick.providerMode, walletDiscountMinor: discount, method: "grands" }).where(eq(S.billingPayments.id, pay.id));
      });
      return { redirectUrl: p.returnUrl, providerRef: ref };
    },
    async parseWebhook() { return null; },
    async verify(ref) {
      const db = await getDb();
      const [pay] = await db.select().from(S.billingPayments).where(eq(S.billingPayments.providerRef, ref));
      if (!pay) return { status: "failed", amountMinor: 0, currency: "", failureReason: "Unknown payment." };
      const [paid] = await db.select({ n: sql<number>`coalesce(-sum(${S.walletEntries.amountMinor}),0)::bigint` }).from(S.walletEntries)
        .where(and(eq(S.walletEntries.paymentId, pay.id), eq(S.walletEntries.kind, "spend")));
      const ok = Number(paid?.n ?? 0) === pay.amountMinor - (pay.walletDiscountMinor ?? 0) && Number(paid?.n ?? 0) > 0;
      return ok ? { status: "succeeded", amountMinor: pay.amountMinor, currency: pay.currency, providerFeeMinor: 0, method: "grands" }
        : { status: "failed", amountMinor: pay.amountMinor, currency: pay.currency, failureReason: "No Grands were taken for this payment." };
    },
    /** A refund of something paid with Grands goes back into the wallet, as a new lot behind the same provider balance. */
    async refund(ref, amountMinor) {
      const db = await getDb();
      const [pay] = await db.select().from(S.billingPayments).where(eq(S.billingPayments.providerRef, ref));
      if (!pay || !pay.fundingProvider) throw new Error("Unknown Grands payment.");
      const back = refundToWallet({ grossMinor: pay.amountMinor, paidMinor: pay.amountMinor - (pay.walletDiscountMinor ?? 0), refundMinor: amountMinor });
      await db.transaction(async (tx) => {
        if (back > 0) {
          const [lot] = await tx.insert(S.walletLots).values({ userId: pay.userId, currency: pay.currency, provider: pay.fundingProvider!, providerMode: pay.fundingMode, valueMinor: back, remainingMinor: back, origin: "refund", paymentId: pay.id }).returning();
          await tx.insert(S.walletEntries).values({ userId: pay.userId, lotId: lot.id, paymentId: pay.id, kind: "refund", amountMinor: back, currency: pay.currency, memo: `Refund: ${pay.description}` });
        }
        // The refund lines decideRefund writes take the money from provider_clearing; for Grands it goes back to the
        // wallet instead, and the share of the discount comes back to GSN.
        const entryId = randomUUID();
        await tx.insert(S.billingLedger).values([
          { entryId, paymentId: pay.id, account: "provider_clearing", amountMinor, currency: pay.currency, memo: "Refund to GSN Wallet" },
          { entryId, paymentId: pay.id, account: "wallet_liability", amountMinor: -back, currency: pay.currency, memo: "Refund to GSN Wallet" },
          { entryId, paymentId: pay.id, account: "wallet_discounts", amountMinor: -(amountMinor - back), currency: pay.currency, memo: "Refund to GSN Wallet" },
        ].filter((l) => l.amountMinor !== 0));
      });
    },
  };
}
