import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Empty, PageHead } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { formatMoney } from "@/lib/billing/rules";
import { PO_STATUS, type PoStatus } from "@/lib/procurement";
import { posForSupplier } from "@/lib/procurement-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Orders to supply | ${BRAND.name}` };

export default async function SupplierPos() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/me/purchase-orders");

  const rows = await posForSupplier(user.id);
  return (
    <>
      <PageHead title="Orders to supply" sub="Orders clubs placed after accepting your price. Mark them on their way and delivered; the club confirms receipt. Payments through GSN show here once the provider confirms them." />
      {!rows.length ? <Empty title="No purchase orders yet" body="When a club accepts one of your prices, the order appears here." action={<Link href="/me/quotes" className="text-sm underline">Quote requests</Link>} /> : (
        <ul className="grid gap-3">{rows.map(({ po, clubName }) => (
          <li key={po.id}><Link href={`/po/${po.id}`} className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-black/10 bg-white p-4 text-sm hover:border-black/40">
            <span><b>{po.title}</b> <span className="text-black/55">· {clubName}</span></span>
            <span className="tabular-nums">{formatMoney(po.totalMinor, po.currency)} · {PO_STATUS[po.status as PoStatus]}{po.paidOutside ? " · paid directly" : ""}</span></Link></li>))}</ul>)}
    </>
  );
}
