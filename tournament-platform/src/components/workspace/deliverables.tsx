import { addDeliverable, markDelivered, reviewDeliverable } from "@/app/actions/sponsorship";
import type { OfferSide } from "@/lib/sponsor";
import { ActButton, WsArea, WsField, WsForm } from "./forms";
import { btnGhost, btnLime, Panel } from "./ui";

type Item = { id: string; title: string; dueOn: string | null; status: string; proofUrl: string | null; proofNote: string | null; deliveredAt: Date | null; confirmedAt: Date | null };
const PILL: Record<string, [string, string]> = { due: ["To do", "bg-amber-100 text-amber-900"], delivered: ["Waiting for the brand", "bg-sky-100 text-sky-900"], confirmed: ["Confirmed", "bg-[#e6f6b8] text-[#3c5200]"] };
const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** What the deal must deliver: either side adds items, the club or player shows proof, the brand confirms. */
export function Deliverables({ offerId, side, live, items }: { offerId: string; side: OfferSide; live: boolean; items: Item[] }) {
  const confirmed = items.filter((i) => i.status === "confirmed").length;
  return (
    <Panel id="deliverables" title={`Deliverables${items.length ? ` (${confirmed} of ${items.length} confirmed)` : ""}`}>
      {items.length ? <ul className="mb-4 grid gap-3">{items.map((i) => (
        <li key={i.id} className="rounded-lg border border-black/10 p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0"><p className="font-medium">{i.title}</p>{i.dueOn && <p className="text-xs text-black/55">Due {i.dueOn}</p>}</div>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${PILL[i.status][1]}`}>{PILL[i.status][0]}</span>
          </div>
          {(i.proofUrl || i.proofNote) && <div className="mt-2 rounded-md bg-[#f5f6f1] px-3 py-2 text-sm">
            {i.proofUrl && <a href={i.proofUrl} target="_blank" rel="noopener noreferrer nofollow" className="block truncate underline">{i.proofUrl}</a>}
            {i.proofNote && <p className="whitespace-pre-line text-black/75">{i.proofNote}</p>}
            {i.deliveredAt && <p className="mt-1 text-xs text-black/50">Delivered {day(i.deliveredAt)}{i.confirmedAt ? ` · confirmed ${day(i.confirmedAt)}` : ""}</p>}
          </div>}
          {live && side === "recipient" && i.status === "due" && <details className="mt-2"><summary className="cursor-pointer text-sm font-medium underline">Mark as delivered</summary>
            <div className="mt-2"><WsForm action={markDelivered.bind(null, offerId, i.id)} submit="Mark as delivered" saved="Marked. The brand is asked to confirm.">
              <WsField label="Link to the proof" name="proofUrl" type="url" placeholder="https://" hint="A post, a clip on GSN, a photo of the board." />
              <WsArea label="Note" name="proofNote" rows={2} maxLength={600} />
            </WsForm></div></details>}
          {live && side === "brand" && i.status === "delivered" && <div className="mt-2 flex flex-wrap gap-2">
            <ActButton act={reviewDeliverable.bind(null, offerId, i.id, true)} className={btnLime}>Confirm received</ActButton>
            <ActButton act={reviewDeliverable.bind(null, offerId, i.id, false)} confirm="Send this back as not done? Say why in the messages." className={btnGhost}>Send back</ActButton>
          </div>}
        </li>))}</ul> : <p className="mb-4 text-sm text-black/55">List what this deal must deliver, such as a shirt launch post or boards at home games, so both sides can track it.</p>}
      {live && <WsForm action={addDeliverable.bind(null, offerId)} submit="Add deliverable" saved="Added.">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_11rem]">
          <WsField label="What must be delivered" name="title" required maxLength={140} placeholder="e.g. Logo on home shirt at the season opener" />
          <WsField label="Due (optional)" name="dueOn" type="date" />
        </div>
      </WsForm>}
    </Panel>
  );
}
