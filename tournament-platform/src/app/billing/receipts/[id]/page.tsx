import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { PageHead } from "@/components/workspace/ui";
import { PrintButton } from "@/components/workspace/print-button";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { formatMoney } from "@/lib/billing/rules";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Receipt | ${BRAND.name}` };

export default async function Receipt({ params }: PageProps<"/billing/receipts/[id]">) {
  await connection();
  const user = await getUser();
  const { id } = await params;
  if (!user) redirect(`/login?next=/billing/receipts/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await getDb();
  const [p] = await db.select().from(S.billingPayments).where(and(eq(S.billingPayments.id, id), eq(S.billingPayments.userId, user.id), inArray(S.billingPayments.status, ["succeeded", "refunded", "partially_refunded"])));
  if (!p?.receiptNo) notFound();
  const refunds = await db.select().from(S.billingRefunds).where(and(eq(S.billingRefunds.paymentId, p.id), eq(S.billingRefunds.status, "completed")));
  const gross = p.amountMinor + p.discountMinor;
  return (
    <>
      <PageHead title={`Receipt ${p.receiptNo}`} crumbs={[["Plans and billing", "/billing"], ["Receipt"]]} actions={<PrintButton />} />
      <article className="max-w-xl rounded-lg border border-black/10 bg-white p-6 text-sm print:border-0">
        <div className="flex justify-between gap-4"><div><p className="text-lg font-semibold">{BRAND.name}</p><p className="text-black/55">Receipt</p></div>
          <div className="text-right"><p className="font-mono">{p.receiptNo}</p><p className="text-black/55">{p.confirmedAt?.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</p></div></div>
        <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5">
          <dt className="text-black/55">Billed to</dt><dd>{user.email}</dd>
          <dt className="text-black/55">Paid with</dt><dd>{p.provider === "test" ? "Test payment (no money moved)" : p.provider === "voucher" ? "Discount code" : p.provider}{p.providerRef ? ` · ${p.providerRef}` : ""}</dd>
        </dl>
        <table className="mt-6 w-full"><tbody className="divide-y divide-black/10">
          <tr><td className="py-2">{p.description}</td><td className="py-2 text-right tabular-nums">{formatMoney(gross, p.currency)}</td></tr>
          {p.discountMinor > 0 && <tr><td className="py-2">Discount</td><td className="py-2 text-right tabular-nums">-{formatMoney(p.discountMinor, p.currency)}</td></tr>}
          <tr className="font-semibold"><td className="py-2">Total paid</td><td className="py-2 text-right tabular-nums">{formatMoney(p.amountMinor, p.currency)}</td></tr>
          {refunds.map((r) => <tr key={r.id}><td className="py-2">Refunded {r.decidedAt?.toISOString().slice(0, 10)}</td><td className="py-2 text-right tabular-nums">-{formatMoney(r.amountMinor, p.currency)}</td></tr>)}
        </tbody></table>
      </article>
    </>
  );
}
