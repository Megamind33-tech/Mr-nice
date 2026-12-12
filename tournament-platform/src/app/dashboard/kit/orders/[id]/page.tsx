import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { PageHead, Panel, btnLime, btnPrimary } from "@/components/workspace/ui";
import { ActButton, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { OrderSheet, Timeline } from "@/components/kit/order-sheet";
import { KitStatus } from "@/components/kit/status";
import { addLine, addSquad, clubMove, removeLine } from "@/app/actions/kit";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { crestUrl, orderFull } from "@/lib/kit/server";
import { editable, SIZES } from "@/lib/kit/rules";
import { formatMoney } from "@/lib/billing/rules";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Print order | ${BRAND.name}` };

export default async function Order({ params }: PageProps<"/dashboard/kit/orders/[id]">) {
  await connection();
  const user = await getUser();
  const { id } = await params;
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect(`/login?next=/dashboard/kit/orders/${id}`);
  const f = await orderFull(id);
  if (!f || f.o.clubId !== ctx.club.id) notFound();
  const o = f.o, draft = editable(o.status);
  return (
    <>
      <PageHead title={`${f.designName}: print order`} sub={`${f.printer.name}. Created ${o.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}.`}
        crumbs={[["Jerseys", "/dashboard/kit"], ["Print order"]]} actions={<KitStatus status={o.status} />} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 grid-cols-1 content-start gap-6">
          {draft && <Panel title="Add shirts">
            <WsForm action={addLine.bind(null, o.id)} submit="Add shirt" saved="Added." className="grid items-end gap-3 sm:grid-cols-[5rem_minmax(0,1fr)_7rem_5rem_auto]">
              <WsField label="Number" name="number" inputMode="numeric" maxLength={2} />
              <WsField label="Name on back" name="name" maxLength={20} placeholder="DAKA" />
              <WsSelect label="Size" name="size" defaultValue="M" options={SIZES.map((s) => [s, s])} />
              <WsField label="Qty" name="quantity" type="number" min={1} max={500} defaultValue="1" />
            </WsForm>
            <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-black/10 pt-3 text-sm"><ActButton act={addSquad.bind(null, o.id)}>Add my first-team squad</ActButton><span className="text-black/55">Adds surname and number for each player, size M. Change sizes after.</span></div>
          </Panel>}
          <Panel title="Order sheet"><OrderSheet f={f} files={`/api/kit/${o.id}`} crest={crestUrl(f.club.logoKey)}
            actions={draft ? (lineId) => <ActButton act={removeLine.bind(null, o.id, lineId)}>Remove</ActButton> : undefined} /></Panel>
        </div>
        <div className="grid content-start gap-6">
          <Panel title="Status">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-black/55">Printer</dt><dd>{f.printer.name}{f.printer.city ? `, ${f.printer.city}` : ""}</dd>
              {f.printer.phone && <><dt className="text-black/55">Phone</dt><dd><a href={`tel:${f.printer.phone}`} className="underline">{f.printer.phone}</a></dd></>}
              {o.neededBy && <><dt className="text-black/55">Needed by</dt><dd>{o.neededBy}</dd></>}
              <dt className="text-black/55">Price</dt><dd className="font-semibold">{o.quoteMinor ? formatMoney(o.quoteMinor, o.currency) : "Waiting for the printer"}</dd>
              {o.printerNote && <><dt className="text-black/55">Printer says</dt><dd>&ldquo;{o.printerNote}&rdquo;</dd></>}
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              {o.status === "draft" && <ActButton act={clubMove.bind(null, o.id, "submitted")} className={btnPrimary} confirm="Send this order to the printer? Its shirts and design are fixed once sent.">Send to printer</ActButton>}
              {o.status === "quoted" && <ActButton act={clubMove.bind(null, o.id, "accepted")} className={btnLime} confirm={`Accept ${formatMoney(o.quoteMinor ?? 0, o.currency)}? You pay the printer directly, as you agree with them.`}>Accept price</ActButton>}
              {o.status === "ready" && <ActButton act={clubMove.bind(null, o.id, "collected")} className={btnPrimary}>We have collected them</ActButton>}
              {["draft", "submitted", "quoted"].includes(o.status) && <ActButton act={clubMove.bind(null, o.id, "cancelled")} confirm="Cancel this order?">Cancel order</ActButton>}
            </div>
            <p className="mt-3 text-xs text-black/50">Payment for printing is between you and the printer. The platform does not take it.</p>
          </Panel>
          <Panel title="History"><Timeline events={f.events} /></Panel>
        </div>
      </div>
    </>
  );
}
