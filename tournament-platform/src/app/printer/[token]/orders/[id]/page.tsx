import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Panel } from "@/components/workspace/ui";
import { WsArea, WsField, WsForm } from "@/components/workspace/forms";
import { OrderSheet, Timeline } from "@/components/kit/order-sheet";
import { KitStatus } from "@/components/kit/status";
import { PrintButton } from "@/components/workspace/print-button";
import { printerMove } from "@/app/actions/kit";
import { crestUrl, orderFull, printerByToken } from "@/lib/kit/server";
import { formatMoney } from "@/lib/billing/rules";

export default async function PrinterOrder({ params }: PageProps<"/printer/[token]/orders/[id]">) {
  await connection();
  const { token, id } = await params;
  const p = await printerByToken(token);
  const f = p && await orderFull(id);
  if (!p || !f || f.o.printerId !== p.id || f.o.status === "draft") notFound();
  const o = f.o;
  const act = (to: Parameters<typeof printerMove>[2]) => printerMove.bind(null, token, o.id, to);
  return (
    <>
      <p className="text-sm print:hidden"><Link href={`/printer/${token}`} className="underline">All orders</Link></p>
      <div className="mt-1 flex flex-wrap items-center gap-3"><h1 className="text-2xl font-semibold tracking-tight">{f.club.name}: {f.designName}</h1><KitStatus status={o.status} /><span className="ml-auto print:hidden"><PrintButton /></span></div>
      <p className="mt-1 text-sm text-black/60">{[f.club.phone && `Phone ${f.club.phone}`, f.club.email && `Email ${f.club.email}`, o.neededBy && `Needed by ${o.neededBy}`].filter(Boolean).join(" · ") || "Contact the club through the platform."}</p>
      {o.note && <p className="mt-3 rounded-md border border-black/10 bg-white p-3 text-sm"><b>Club note:</b> {o.note}</p>}
      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel title="Order sheet" className="min-w-0"><OrderSheet f={f} files={`/api/kit/${o.id}`} q={`?t=${encodeURIComponent(token)}`} crest={crestUrl(f.club.logoKey)} /></Panel>
        <div className="grid content-start gap-6 print:hidden">
          <Panel title="Your answer">
            {(o.status === "submitted" || o.status === "quoted") && <>
              <WsForm action={act("quoted")} submit={o.status === "quoted" ? "Change price" : "Send price"} saved="Price sent to the club.">
                <WsField label={`Total price for the order (${o.currency})`} name="quote" inputMode="decimal" required defaultValue={o.quoteMinor ? String(o.quoteMinor / 100) : ""} />
                <WsArea label="Note (optional)" name="note" rows={2} maxLength={500} hint="Ready in how many days, deposit, fabric." />
              </WsForm>
              <details className="mt-4 text-sm"><summary className="cursor-pointer underline">We cannot do this order</summary>
                <div className="mt-2"><WsForm action={act("declined")} submit="Decline order"><WsArea label="Why? (the club sees this)" name="note" rows={2} required /></WsForm></div></details>
            </>}
            {o.status === "accepted" && <WsForm action={act("printing")} submit="Start printing" saved="Club told."><WsArea label="Note (optional)" name="note" rows={2} /></WsForm>}
            {o.status === "printing" && <WsForm action={act("ready")} submit="Mark ready to collect" saved="Club told."><WsArea label="Where and when to collect" name="note" rows={2} /></WsForm>}
            {["ready", "collected", "cancelled", "declined"].includes(o.status) && <p className="text-sm text-black/60">Nothing to do on this order.</p>}
            {o.quoteMinor && <p className="mt-3 text-sm">Your price: <b>{formatMoney(o.quoteMinor, o.currency)}</b>{o.status === "quoted" ? ", waiting for the club." : "."}</p>}
            <p className="mt-3 text-xs text-black/50">The club pays you directly. The platform does not handle this payment.</p>
          </Panel>
          <Panel title="History"><Timeline events={f.events} /></Panel>
        </div>
      </div>
    </>
  );
}
