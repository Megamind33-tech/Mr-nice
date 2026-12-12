"use client";
import { PLACEMENTS, PLAYER_PLACEMENTS, type Placement } from "@/lib/sponsor";
import type { FormState } from "@/app/actions/auth";
import { WsArea, WsField, WsForm, WsSelect } from "./forms";

const CURRENCIES = ["USD", "EUR", "GBP", "ZMW", "ZAR", "KES", "NGN", "GHS", "UGX", "TZS", "MWK", "BWP"];

export function OfferForm({ action, kind, currency }: { action: (p: FormState, fd: FormData) => Promise<FormState>; kind: "club" | "player"; currency: string }) {
  const allowed = (Object.keys(PLACEMENTS) as Placement[]).filter((p) => kind === "club" || PLAYER_PLACEMENTS.includes(p));
  const today = new Date().toISOString().slice(0, 10);
  const currencies = CURRENCIES.includes(currency) ? CURRENCIES : [currency, ...CURRENCIES];
  return (
    <WsForm action={action} submit="Send offer" pendingText="Sending...">
      <WsField label="Title" name="title" required maxLength={100} placeholder={kind === "club" ? "e.g. 2027 season shirt partner" : "e.g. Brand ambassador, first half of 2027"} />
      <fieldset className="grid gap-2">
        <legend className="mb-1.5 text-[13px] font-medium text-black/75">What you are asking for <span className="text-red-600">*</span></legend>
        <div className="flex flex-wrap gap-2">{allowed.map((p) => (
          <label key={p} className="cursor-pointer rounded-full px-3 py-1.5 text-sm ring-1 ring-black/15 has-[:checked]:bg-[#14160f] has-[:checked]:text-white has-[:checked]:ring-[#14160f] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#7aa300]">
            <input type="checkbox" name="placements" value={p} className="sr-only" />{PLACEMENTS[p]}</label>))}</div>
        {kind === "player" && <p className="text-xs text-black/50">Shirt, sleeve, training kit and ground boards belong to the club, so they are not offered to players.</p>}
      </fieldset>
      <WsArea label="Brief" name="brief" required rows={6} maxLength={4000} hint="What they would do, how often, and anything they must not do. They see this before deciding." />
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <WsField label="Amount" name="amount" required inputMode="decimal" placeholder="2500" hint="The total for the whole period. Payment is arranged between you directly." />
        <WsSelect label="Currency" name="currency" options={currencies.map((c) => [c, c])} defaultValue={currency} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <WsField label="Starts" name="startsOn" type="date" required min={today} />
        <WsField label="Ends" name="endsOn" type="date" required min={today} />
      </div>
    </WsForm>
  );
}
