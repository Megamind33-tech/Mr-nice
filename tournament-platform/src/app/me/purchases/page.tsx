import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { desc, eq, or } from "drizzle-orm";
import { moveMarketOrder } from "@/app/actions/market-buy";
import { ActButton } from "@/components/workspace/forms";
import { btnLime, Empty, PageHead } from "@/components/workspace/ui";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { formatMoney } from "@/lib/billing/rules";
import { MARKET_ORDER_STATUS, type MarketOrderStatus } from "@/lib/procurement";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Marketplace orders | ${BRAND.name}` };

export default async function Purchases() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/me/purchases");
  const rows = (await (await getDb()).select().from(S.marketOrders).where(or(eq(S.marketOrders.buyerId, user.id), eq(S.marketOrders.sellerId, user.id))).orderBy(desc(S.marketOrders.createdAt)))
    .filter((o) => o.status !== "pending" && o.status !== "cancelled");
  return (
    <>
      <PageHead title="Marketplace orders" sub="Gear you bought or sold through GSN. An order counts as paid only once the payment provider confirms it. Sellers are paid out by GSN after the payment clears." />
      {!rows.length ? <Empty title="No marketplace orders yet" body="Fixed-price gear can be bought through GSN from its listing page." action={<Link href="/market?tab=gear" className="text-sm underline">Browse gear</Link>} /> : (
        <ul className="grid gap-3">{rows.map((o) => {
          const selling = o.sellerId === user.id;
          return (
            <li key={o.id} className="rounded-lg border border-black/10 bg-white p-4 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2"><span><b>{o.title}</b> <span className="text-black/55">· {selling ? "you sold" : "you bought"}</span></span>
                <span className="tabular-nums">{formatMoney(o.amountMinor, o.currency)} · {MARKET_ORDER_STATUS[o.status as MarketOrderStatus]}</span></div>
              {selling && <p className="mt-1 whitespace-pre-line text-black/70">Send to: {o.delivery}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                {selling && o.status === "paid" && <ActButton act={moveMarketOrder.bind(null, o.id, "shipped")} className={btnLime} confirm="Mark this as sent or handed over?">Mark sent</ActButton>}
                {!selling && o.status === "shipped" && <ActButton act={moveMarketOrder.bind(null, o.id, "received")} className={btnLime} confirm="Confirm you received it as described?">Confirm received</ActButton>}
                {!selling && (o.status === "paid" || o.status === "shipped") && <Link href="/billing" className="text-sm underline">Problem? Ask for a refund</Link>}
              </div>
            </li>);
        })}</ul>)}
    </>
  );
}
