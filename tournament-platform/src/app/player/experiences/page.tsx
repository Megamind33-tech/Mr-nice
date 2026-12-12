import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { completeBooking, createOffer, respondBooking, setOfferActive } from "@/app/actions/experiences";
import { ActButton, WsArea, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { myPlayer } from "@/lib/player-studio";
import { ageOnDate, formatMoney } from "@/lib/billing/rules";
import { feeRate } from "@/lib/sponsorship-data";
import { percentLabel } from "@/lib/sponsor";
import { ADULT_AGE, BOOKING_STATUS, earliestSlot, EXPERIENCE_KINDS, splitPreview, type BookingStatus, type ExperienceKind } from "@/lib/experiences";
import { bookingsForPlayer, offersOf } from "@/lib/experiences-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Experiences | ${BRAND.name}` };
const when = (d: Date | null) => d ? d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
const TONE: Record<string, string> = { requested: "bg-amber-100 text-amber-900", accepted: "bg-sky-100 text-sky-900", paid: "bg-emerald-100 text-emerald-900", completed: "bg-black/5 text-black/60", declined: "bg-black/5 text-black/60", cancelled: "bg-black/5 text-black/60" };

export default async function PlayerExperiences() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/me");
  if (ageOnDate(me.p.dateOfBirth) < ADULT_AGE) return <><PageHead title="Experiences" /><Panel><div className="flex gap-3 text-sm"><ShieldAlert className="size-5 shrink-0 text-amber-700" /><p>Meet-and-greets, coaching sessions and signed items are for players aged 18 and over. They open for you on your 18th birthday.</p></div></Panel></>;
  const [offers, bookings, bp] = await Promise.all([offersOf(me.p.id, false), bookingsForPlayer(me.p.id), feeRate("experiences")]);
  const rate = bp ?? 2000;
  const example = splitPreview(15000, rate);
  const soon = earliestSlot();
  return (
    <>
      <PageHead title="Experiences" sub="Meet fans, coach them or sign something for them. Fans ask, you accept, then they pay through GSN." />
      <Panel title={`Requests and bookings (${bookings.length})`} pad={false} className="mb-6">
        {bookings.length ? <ul className="divide-y divide-black/5">{bookings.map((b) => {
          const s = b.b.status as BookingStatus;
          return (
            <li key={b.b.id} className="grid gap-2 px-4 py-4 text-sm">
              <div className="flex flex-wrap items-center gap-2"><b className="min-w-0 flex-1">{b.title}</b><span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE[s]}`}>{BOOKING_STATUS[s]}</span></div>
              <p className="text-black/65">{b.fan ?? "A fan"} · {formatMoney(b.b.priceMinor, b.b.currency)}{b.b.preferredAt ? ` · asked for ${when(b.b.preferredAt)}` : ""}{b.b.agreedAt ? ` · agreed ${when(b.b.agreedAt)}` : ""}</p>
              {b.b.message && <p className="whitespace-pre-line rounded bg-black/[.03] p-2">{b.b.message}</p>}
              {(s === "paid" || s === "completed") && <p className="text-black/65">{b.b.delivery ? `Send to: ${b.b.delivery} · ` : ""}Contact: {b.fanEmail}</p>}
              {s === "requested" && <div className="grid gap-3 md:grid-cols-2">
                <details className="rounded border border-black/10 p-3" open><summary className="inline-flex min-h-9 cursor-pointer items-center font-semibold">Accept</summary>
                  <div className="mt-2"><WsForm action={respondBooking.bind(null, b.b.id, true)} submit="Accept and ask the fan to pay">
                    {b.duration ? <WsField label="Confirmed date and time" name="when" type="datetime-local" min={soon} required defaultValue={b.b.preferredAt ? new Date(b.b.preferredAt.getTime() - b.b.preferredAt.getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : undefined} /> : null}
                    <WsArea label="Note to the fan (optional)" name="note" rows={2} /></WsForm></div></details>
                <details className="rounded border border-black/10 p-3"><summary className="inline-flex min-h-9 cursor-pointer items-center font-semibold">Decline</summary>
                  <div className="mt-2"><WsForm action={respondBooking.bind(null, b.b.id, false)} submit="Decline"><WsArea label="Reason (optional)" name="note" rows={2} /></WsForm></div></details></div>}
              {s === "paid" && <div><ActButton act={completeBooking.bind(null, b.b.id)} confirm="Mark this booking done? Do this once you have met, coached or handed over the item.">Mark done</ActButton></div>}
            </li>);
        })}</ul> : <div className="p-4"><Empty title="No bookings yet" body="When fans ask to book one of your experiences, it shows here." /></div>}
      </Panel>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Offer an experience" className="min-w-0 self-start">
          <WsForm action={createOffer} submit="Publish on my channel" saved="Published on your channel.">
            <WsSelect label="What" name="kind" options={Object.entries(EXPERIENCE_KINDS).map(([k, v]) => [k, v.label])} required />
            <WsField label="Title" name="title" placeholder="Meet me after Saturday's game" required />
            <WsArea label="What fans get" name="description" rows={3} required />
            <WsField label={`Price (${me.currency})`} name="price" inputMode="decimal" required />
            <WsField label="Length in minutes" name="duration" inputMode="numeric" hint="Meet-and-greets and coaching only." />
            <WsField label="Where" name="place" placeholder="Club ground, Lusaka" hint="Meet-and-greets and coaching only: your club's ground or another public place." />
          </WsForm>
          <p className="mt-4 text-xs text-black/55">You get {100 - rate / 100}% of each payment and GSN keeps {percentLabel(rate)}, before the payment provider&apos;s own fee. On {formatMoney(15000, me.currency)} that is {formatMoney(example.playerMinor, me.currency)} for you.</p>
        </Panel>
        <Panel title="My experiences" pad={false} className="min-w-0 self-start">
          {offers.length ? <ul className="divide-y divide-black/5">{offers.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm"><span className="min-w-0 flex-1"><span className="block font-medium">{o.title}</span>
              <span className="text-xs text-black/55">{EXPERIENCE_KINDS[o.kind as ExperienceKind].label} · {formatMoney(o.priceMinor, o.currency)}{o.active ? "" : " · hidden"}</span></span>
              <ActButton act={setOfferActive.bind(null, o.id, !o.active)}>{o.active ? "Hide" : "Show"}</ActButton></li>))}</ul>
            : <div className="p-4"><Empty title="Nothing offered yet" body="Add a meet-and-greet, coaching session or signed item. It appears on your channel." /></div>}
        </Panel>
      </div>
    </>
  );
}
