import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { myOrders } from "@/lib/fan";
import { money } from "@/lib/site-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Tickets and orders | ${BRAND.name}` };
const STATUS: Record<string, [string, string]> = {
  requested: ["Waiting for payment", "bg-amber-100 text-amber-900"], paid: ["Paid", "bg-emerald-100 text-emerald-900"],
  fulfilled: ["Done", "bg-black/5 text-black/60"], cancelled: ["Cancelled", "bg-red-100 text-red-900"],
};
const KIND: Record<string, string> = { ticket: "Ticket", product: "Shop", donation: "Donation" };

export default async function Orders() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/me/orders");
  const rows = await myOrders(user.id);
  const upcoming = rows.filter((r) => r.o.kind === "ticket" && r.o.status !== "cancelled" && r.startsAt && r.startsAt > new Date());
  return (
    <>
      <PageHead title="Tickets and orders" sub="What you bought or gave while signed in. Clubs contact you about payment." />
      {upcoming.length > 0 && <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{upcoming.map((r) => (
        <Link key={r.o.id} href={`/clubs/${r.clubSlug}/order/${r.o.id}`} className="rounded-lg border-2 border-dashed border-black/20 bg-white p-4 hover:border-black/50">
          <p className="text-xs font-semibold uppercase tracking-wide text-black/50">Ticket · {r.club}</p>
          <p className="mt-1 font-semibold">{r.o.itemName.replace(/ ticket$/, "")}</p>
          <p className="text-sm text-black/60">{r.startsAt!.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}{r.venue ? ` · ${r.venue}` : ""}</p>
          <p className="mt-2 text-xs text-black/55">{r.o.quantity} × · ref {r.o.id.slice(0, 8).toUpperCase()} · {STATUS[r.o.status]?.[0]}</p></Link>))}</div>}
      <Panel pad={false}>
        {rows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
          <thead className="border-b border-black/10 text-left text-xs text-black/50"><tr>
            <th scope="col" className="px-4 py-2 font-medium">Item</th><th scope="col" className="px-3 py-2 font-medium">Club</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Amount</th><th scope="col" className="px-3 py-2 font-medium">Status</th><th scope="col" className="px-4 py-2 text-right font-medium">Date</th></tr></thead>
          <tbody className="divide-y divide-black/5">{rows.map((r) => { const [label, tone] = STATUS[r.o.status] ?? [r.o.status, "bg-black/5"]; return (
            <tr key={r.o.id}>
              <td className="px-4 py-2.5"><Link href={`/clubs/${r.clubSlug}/order/${r.o.id}`} className="font-medium hover:underline">{r.o.itemName}</Link>
                <span className="block text-xs text-black/50">{KIND[r.o.kind] ?? r.o.kind}{r.o.size ? ` · ${r.o.size}` : ""}{r.o.kind !== "donation" ? ` · ${r.o.quantity}×` : ""} · ref {r.o.id.slice(0, 8).toUpperCase()}</span></td>
              <td className="px-3 py-2.5">{r.club}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{money(r.o.amountCents, r.o.currency)}</td>
              <td className="px-3 py-2.5"><span className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold ${tone}`}>{label}</span></td>
              <td className="px-4 py-2.5 text-right text-black/55">{r.o.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</td></tr>); })}</tbody></table></div>
          : <div className="p-4"><Empty title="Nothing yet" body="Tickets, shirts and donations you get from a club's website while signed in show up here." /></div>}
      </Panel>
    </>
  );
}
