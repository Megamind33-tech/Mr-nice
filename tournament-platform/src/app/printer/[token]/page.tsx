import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Panel } from "@/components/workspace/ui";
import { KitStatus } from "@/components/kit/status";
import { printerByToken, printerOrders } from "@/lib/kit/server";
import { formatMoney } from "@/lib/billing/rules";

export default async function PrinterHome({ params }: PageProps<"/printer/[token]">) {
  await connection();
  const { token } = await params;
  const p = await printerByToken(token);
  if (!p) notFound();
  const orders = await printerOrders(p.id);
  const open = orders.filter((r) => ["submitted", "quoted", "accepted", "printing", "ready"].includes(r.o.status));
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{p.name}</h1>
      <p className="mt-1 text-sm text-black/60">Jersey orders from clubs. Keep this link private: anyone with it can see and update your orders.</p>
      <Panel title={`Open orders (${open.length})`} pad={false} className="mt-6">
        {orders.length ? <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
          <thead className="border-b border-black/10 text-left text-xs text-black/50"><tr><th scope="col" className="px-4 py-2 font-medium">Club</th><th scope="col" className="px-3 py-2 text-right font-medium">Shirts</th><th scope="col" className="px-3 py-2 font-medium">Needed by</th><th scope="col" className="px-3 py-2 text-right font-medium">Your price</th><th scope="col" className="px-4 py-2 font-medium">Status</th></tr></thead>
          <tbody className="divide-y divide-black/5">{orders.map(({ o, club, shirts }) => (
            <tr key={o.id}><td className="px-4 py-2.5"><Link href={`/printer/${token}/orders/${o.id}`} className="font-semibold underline-offset-2 hover:underline">{club}</Link></td><td className="px-3 py-2.5 text-right tabular-nums">{shirts}</td>
              <td className="px-3 py-2.5">{o.neededBy ?? "-"}</td><td className="px-3 py-2.5 text-right tabular-nums">{o.quoteMinor ? formatMoney(o.quoteMinor, o.currency) : "-"}</td><td className="px-4 py-2.5"><KitStatus status={o.status} /></td></tr>))}</tbody></table></div>
          : <p className="px-4 py-6 text-center text-sm text-black/55">No orders yet. Clubs will appear here when they send you one.</p>}
      </Panel>
    </>
  );
}
