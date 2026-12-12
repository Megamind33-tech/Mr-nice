import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { FlaskConical } from "lucide-react";
import { getDb, schema as S } from "@/db";
import { formatMoney } from "@/lib/billing/rules";
import { testProviderDecide } from "@/app/actions/billing";

export const metadata: Metadata = { title: "Test payment", robots: { index: false } };

/** Stands in for a payment provider's hosted checkout page. Only exists while test mode is on. */
export default function TestPay({ params }: PageProps<"/pay/test/[ref]">) {
  return <div className="min-h-screen bg-[#f5f6f1] px-4 py-10 text-black"><Suspense><Body params={params} /></Suspense></div>;
}

async function Body({ params }: { params: Promise<{ ref: string }> }) {
  await connection();
  if (process.env.NODE_ENV === "production" && process.env.PAYMENTS_TEST_MODE !== "1") notFound();
  const { ref } = await params;
  const db = await getDb();
  const [t] = await db.select({ t: S.billingTestTransactions, description: S.billingPayments.description }).from(S.billingTestTransactions)
    .innerJoin(S.billingPayments, eq(S.billingPayments.id, S.billingTestTransactions.paymentId)).where(eq(S.billingTestTransactions.ref, ref));
  if (!t) notFound();
  const done = t.t.status !== "pending";
  return (
    <main className="mx-auto max-w-md">
      <div role="note" className="mb-4 flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"><FlaskConical className="mt-0.5 size-4 shrink-0" />
        <p><b>Test mode.</b> This page stands in for a payment provider. No money moves. Real payments start once a provider is connected.</p></div>
      <div className="rounded-lg border border-black/10 bg-white p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-black/50">Test payments</p>
        <h1 className="mt-1 text-xl font-semibold">{formatMoney(t.t.amountMinor, t.t.currency)}</h1>
        <p className="mt-1 text-sm text-black/60">{t.description}</p>
        {done ? <p className="mt-6 text-sm">This payment is already {t.t.status}.</p> : (
          <div className="mt-6 grid gap-3">
            <form action={testProviderDecide.bind(null, ref, "succeeded", "mobile_money")}><button className="h-11 w-full rounded-md bg-[#14160f] font-semibold text-white hover:bg-black">Approve with mobile money</button></form>
            <form action={testProviderDecide.bind(null, ref, "succeeded", "card")}><button className="h-11 w-full rounded-md border border-black/20 font-semibold hover:border-black">Approve with card</button></form>
            <form action={testProviderDecide.bind(null, ref, "failed", "mobile_money")}><button className="h-11 w-full rounded-md text-sm text-red-700 underline">Decline the payment</button></form>
          </div>)}
      </div>
    </main>
  );
}
