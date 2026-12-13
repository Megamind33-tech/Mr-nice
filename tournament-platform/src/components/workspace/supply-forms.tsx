"use client";

import type { FormState } from "@/app/actions/auth";
import { WsArea, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { NEED_KINDS } from "@/lib/supply";

type Act = (p: FormState, fd: FormData) => Promise<FormState>;

export function NeedForm({ action, currency, country }: { action: Act; currency: string; country: string }) {
  return (
    <WsForm action={action} submit="Post need" pendingText="Posting...">
      <div className="grid gap-4 sm:grid-cols-2">
        <WsSelect label="What do you need?" name="kind" options={Object.entries(NEED_KINDS).map(([k, v]) => [k, v.label])} />
        <WsField label="Title" name="title" required maxLength={90} placeholder="Away kit for 22 players" />
      </div>
      <WsArea label="Details" name="detail" required rows={4} hint="Quantity, sizes, dates, place, anything a supplier needs to price it." />
      <div className="grid gap-4 sm:grid-cols-3">
        <WsField label="Budget (optional)" name="budget" inputMode="decimal" placeholder="2500" />
        <WsField label="Currency" name="currency" required defaultValue={currency} maxLength={3} pattern="[A-Z]{3}" />
        <WsField label="Needed by (optional)" name="neededBy" type="date" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <WsField label="Town or city" name="city" />
        <WsField label="Country" name="country" defaultValue={country} />
      </div>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="onBoard" defaultChecked className="mt-0.5 accent-black" /><span>Show on GSN&apos;s public demand board, without our club&apos;s name, so more suppliers can price it.</span></label>
    </WsForm>
  );
}

/** Asking one supplier for a price. With needs, the club picks which open need it is for (listing page). */
export function AskQuoteForm({ action, needs }: { action: Act; needs?: { id: string; title: string }[] }) {
  return (
    <WsForm action={action} submit="Ask for a quote" pendingText="Sending..." saved="Sent. You'll be notified when the supplier answers." className="grid gap-3">
      {needs && <WsSelect label="For which need?" name="needId" options={needs.map((n) => [n.id, n.title])} />}
      <WsArea label="Message (optional)" name="message" rows={2} maxLength={1000} />
    </WsForm>
  );
}

export function QuoteForm({ action, currency }: { action: Act; currency: string }) {
  return (
    <WsForm action={action} submit="Send price" pendingText="Sending..." saved="Price sent to the club." className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <WsField label="Total price" name="price" required inputMode="decimal" placeholder="1200" />
        <WsField label="Currency" name="currency" required defaultValue={currency} maxLength={3} pattern="[A-Z]{3}" />
        <WsField label="Valid for (days)" name="validDays" required inputMode="numeric" defaultValue="14" />
      </div>
      <WsArea label="What the price includes" name="note" required rows={3} hint="Quantity, delivery, dates, and any club discount you applied." />
    </WsForm>
  );
}
