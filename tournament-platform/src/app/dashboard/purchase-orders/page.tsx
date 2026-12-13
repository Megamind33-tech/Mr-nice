import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Empty, PageHead } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { formatMoney } from "@/lib/billing/rules";
import { clubForUser } from "@/lib/club-studio";
import { PO_STATUS, type PoStatus } from "@/lib/procurement";
import { posForClub } from "@/lib/procurement-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Purchase orders | ${BRAND.name}` };

export default async function ClubPos() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login?next=/dashboard/purchase-orders");
  const rows = await posForClub(ctx.club.id);
  return (
    <>
      <PageHead title="Purchase orders" sub="Prices you accepted become orders. Pay through GSN, track delivery, confirm what arrived and rate the supplier." />
      {!rows.length ? <Empty title="No purchase orders yet" body="Accept a supplier's price on one of your needs and it appears here." action={<Link href="/dashboard/needs" className="text-sm underline">Your needs</Link>} /> : (
        <ul className="grid gap-3">{rows.map(({ po, supplierEmail }) => (
          <li key={po.id}><Link href={`/po/${po.id}`} className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-black/10 bg-white p-4 text-sm hover:border-black/40">
            <span><b>{po.title}</b> <span className="text-black/55">· {supplierEmail}</span></span>
            <span className="tabular-nums">{formatMoney(po.totalMinor, po.currency)} · {PO_STATUS[po.status as PoStatus]}{po.paidOutside ? " · paid directly" : ""}</span></Link></li>))}</ul>)}
    </>
  );
}
