import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { AutoRefresh } from "@/components/auto-refresh";
import { btnGhost, btnLime, PageHead, Panel } from "@/components/workspace/ui";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { reconcile } from "@/lib/billing/server";
import { formatMoney } from "@/lib/billing/rules";
import { BRAND } from "@/lib/brand";
import { STATE } from "@/lib/payments/rules";

export const metadata: Metadata = { title: `Payment | ${BRAND.name}` };

/**
 * Where the provider sends the customer back. The page never takes the browser's word for the result: if no
 * webhook has settled the payment yet, it asks the provider directly, and otherwise keeps checking.
 */
export default async function Return({ params }: PageProps<"/billing/return/[id]">) {
  await connection();
  const user = await getUser();
  const { id } = await params;
  if (!user) redirect(`/login?next=/billing/return/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await getDb();
  const load = async () => (await db.select({ p: S.billingPayments, end: S.billingSubscriptions.currentPeriodEnd }).from(S.billingPayments)
    .leftJoin(S.billingSubscriptions, eq(S.billingSubscriptions.id, S.billingPayments.subscriptionId)).where(and(eq(S.billingPayments.id, id), eq(S.billingPayments.userId, user.id))))[0];
  let row = await load();
  if (!row) notFound();
  if (row.p.status === "initiated" && row.p.providerRef) { await reconcile(row.p.provider, row.p.providerRef, user.id); row = (await load())!; }
  const { p } = row;
  const ok = p.status === "succeeded", waiting = p.status === "initiated", refunded = p.status === "refunded" || p.status === "partially_refunded";
  const Icon = ok ? CheckCircle2 : waiting ? Clock : XCircle;
  return (
    <>
      <PageHead title={ok ? "Payment received" : waiting ? "Waiting for your payment" : refunded ? STATE[p.status].label : "Payment not completed"} crumbs={[["Plans and billing", "/billing"], ["Payment"]]} />
      {waiting && <AutoRefresh seconds={4} />}
      <Panel className="max-w-xl">
        <div className="flex gap-3"><Icon className={`size-6 shrink-0 ${ok ? "text-emerald-700" : waiting ? "text-amber-600" : "text-red-700"}`} />
          <div className="min-w-0 text-sm">
            <p className="font-semibold">{p.description}</p>
            <p className="mt-1 text-black/65">{formatMoney(p.amountMinor, p.currency)}{p.discountMinor ? ` after a ${formatMoney(p.discountMinor, p.currency)} discount` : ""}</p>
            {ok && p.purpose === "subscription" && <p className="mt-3">Your plan is on{row.end ? ` until ${row.end.toISOString().slice(0, 10)}` : ""}. Receipt {p.receiptNo}.</p>}
            {waiting && <p className="mt-3 text-black/65">If you are paying with mobile money, approve the prompt on your phone. This page updates by itself. You will not be charged twice if you reload.</p>}
            {refunded && <p className="mt-3 text-black/65">This payment was refunded through the provider. Receipt {p.receiptNo}.</p>}
            {!ok && !waiting && !refunded && <p className="mt-3 text-black/65">{p.failureReason ?? "The payment did not go through."} {p.purpose === "subscription" ? "No plan was started." : ""}</p>}
            {p.reference && <p className="mt-3 text-xs text-black/50">Reference {p.reference}. Quote it if you contact us.</p>}
          </div></div>
        <div className="mt-5 flex flex-wrap gap-2">
          {ok ? <><Link href={`/billing/receipts/${p.id}`} className={btnGhost}>View receipt</Link><Link href="/billing" className={btnLime}>Done</Link></>
            : refunded ? <Link href="/billing" className={btnGhost}>Plans and billing</Link> : !waiting ? <Link href="/pricing" className={btnLime}>Try again</Link> : null}
        </div>
      </Panel>
    </>
  );
}
