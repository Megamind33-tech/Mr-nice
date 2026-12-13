import { moveOffer, postOfferMessage } from "@/app/actions/brand";
import { offerMessages, type offerFor } from "@/lib/brand-data";
import { money } from "@/lib/site-data";
import { nextOfferMoves, PLACEMENTS, type OfferOrigin, type OfferStatus, type Placement } from "@/lib/sponsor";
import { deliverablesOf, feeRate } from "@/lib/sponsorship-data";
import { Deliverables } from "./deliverables";
import { OfferMoney } from "./offer-money";
import { CONTRIBUTION_KINDS, type ContributionKind } from "@/lib/sponsorship-money";
import { ActButton, WsArea, WsForm } from "./forms";
import { btnGhost, btnLime, OfferPill, Panel } from "./ui";

type Ctx = NonNullable<Awaited<ReturnType<typeof offerFor>>>;
const LABEL: Record<string, [string, string?]> = {
  accepted: ["Accept offer"], declined: ["Decline", "Decline this? The other side is told and it cannot be undone."],
  withdrawn: ["Withdraw offer", "Withdraw this? It cannot be sent again; you would make a new one."],
  completed: ["Mark completed", "Mark this deal as completed?"], cancelled: ["Cancel deal", "Cancel this live deal? The other side is told."],
};
const fmt = (d: Date) => d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export async function OfferView({ ctx }: { ctx: Ctx }) {
  const { offer, side } = ctx;
  const { o } = offer;
  const msgs = await offerMessages(o.id);
  const origin = o.origin as OfferOrigin;
  const moves = nextOfferMoves(o.status as OfferStatus, side, origin);
  const answering = o.status === "sent" && side !== origin;
  const [items, bp] = await Promise.all([deliverablesOf(o.id), feeRate("sponsorship")]);
  const fromName = origin === "brand" ? offer.brandName : (offer.clubName ?? offer.playerName ?? offer.eventName ?? "");
  const to = offer.clubName ?? offer.eventName ?? `${offer.playerName} (${offer.playerClub})`;
  const days = Math.round((Date.parse(o.endsOn) - Date.parse(o.startsOn)) / 864e5) + 1;
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="grid min-w-0 content-start gap-6">
        <Panel>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><div className="flex flex-wrap items-center gap-2"><OfferPill status={o.status} />{origin === "recipient" && <span className="rounded-full bg-[#eef0e7] px-2 py-0.5 text-xs font-medium">Application</span>}</div><p className="mt-2 text-3xl font-bold tabular-nums tracking-tight">{money(o.amountCents, o.currency)}</p>
              <p className="text-sm text-black/55">{o.startsOn} to {o.endsOn} · {days} days</p></div>
            {moves.length > 0 && <div className="flex flex-wrap gap-2">{moves.map((m) => (
              <ActButton key={m} act={moveOffer.bind(null, o.id, m)} confirm={LABEL[m]?.[1]} className={m === "accepted" || m === "completed" ? btnLime : btnGhost}>{(m === "accepted" && origin === "recipient" ? "Accept application" : m === "withdrawn" && origin === "recipient" ? "Withdraw application" : LABEL[m]?.[0]) ?? m}</ActButton>))}</div>}
          </div>
          <div className="mt-4 flex flex-wrap gap-1.5">{(o.placements as Placement[]).map((p) => <span key={p} className="rounded-full bg-[#eef0e7] px-2.5 py-1 text-xs font-medium">{PLACEMENTS[p]}</span>)}</div>
          <h2 className="mt-5 text-sm font-semibold">{origin === "brand" ? "Brief" : "Pitch"}</h2>
          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-black/80">{o.brief}</p>
          {o.contributionKind !== "cash" && <p className="mt-4 text-sm"><b>Contribution:</b> {CONTRIBUTION_KINDS[o.contributionKind as ContributionKind] ?? o.contributionKind}, worth {money(o.amountCents, o.currency)}.</p>}
          {answering && <p className="mt-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">Ask questions below before you decide. {o.contributionKind === "cash" ? "Once accepted, the sponsor pays through GSN and you are notified when each payment is confirmed." : "Once accepted, the sponsor marks the contribution delivered and you confirm it."}</p>}
        </Panel>
        {(o.status === "accepted" || o.status === "completed" || items.length > 0) && <Deliverables offerId={o.id} side={side} live={o.status === "accepted"} items={items} />}
        <Panel title={`Messages${msgs.length ? ` (${msgs.length})` : ""}`}>
          {msgs.length ? <ol className="mb-4 grid gap-3">{msgs.map((m) => { const mine = m.side === side; return (
            <li key={m.id} className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${mine ? "ml-auto bg-[#14160f] text-white" : "bg-[#eef0e7]"}`}>
              <p className="whitespace-pre-line">{m.body}</p>
              <p className={`mt-1 text-[11px] ${mine ? "text-white/55" : "text-black/50"}`}>{m.side === "brand" ? offer.brandName : to} · {fmt(m.createdAt)}</p>
            </li>); })}</ol> : <p className="mb-4 text-sm text-black/55">No messages yet.</p>}
          <WsForm action={postOfferMessage.bind(null, o.id)} submit="Send message" pendingText="Sending..." saved="Message sent.">
            <WsArea label="Message" name="body" rows={3} maxLength={2000} required />
          </WsForm>
        </Panel>
      </div>
      <div className="grid min-w-0 content-start gap-6">
        <Panel title="Brand">
          <p className="font-semibold">{offer.brandName}</p><p className="text-sm text-black/55">{offer.brandIndustry}</p>
          <a href={`mailto:${offer.brandEmail}`} className="mt-2 block truncate text-sm underline">{offer.brandEmail}</a>
        </Panel>
        <Panel title={offer.clubName ? "Club" : offer.eventName ? (offer.o.tournamentId ? "Tournament" : "Competition") : "Player"}><p className="font-semibold">{offer.clubName ?? offer.eventName ?? offer.playerName}</p><p className="text-sm text-black/55">{offer.clubName ? "Club" : offer.eventName ? `Organised by ${offer.eventOrganiser}` : `Player · ${offer.playerClub}`}</p></Panel>
        {(o.status === "accepted" || o.status === "completed") && <OfferMoney o={o} side={side} feeBp={bp} />}
        <Panel title="Timeline">
          <ul className="grid gap-2 text-sm"><li className="flex justify-between gap-2"><span className="text-black/55">{origin === "brand" ? "Sent" : `Applied by ${fromName}`}</span>{fmt(o.createdAt)}</li>
            {o.decidedAt && <li className="flex justify-between gap-2"><span className="text-black/55">Last change</span>{fmt(o.decidedAt)}</li>}</ul>
        </Panel>
      </div>
    </div>
  );
}
