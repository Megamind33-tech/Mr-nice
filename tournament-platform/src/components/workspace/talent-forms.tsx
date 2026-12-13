"use client";
import { useActionState, useState } from "react";
import type { FormState } from "@/app/actions/auth";
import { registerAgency } from "@/app/actions/talent";
import { Field, FormError, Submit } from "@/components/form-bits";
import { AGENCY_KINDS, AREAS, CONDITIONS, GEAR_CATEGORIES, PHYSICAL_TESTS, POTENTIAL, PRICE_UNITS, RECOMMENDATION, SERVICE_CATEGORIES, TRANSFER_KINDS } from "@/lib/talent";
import { INPUT, WsArea, WsField, WsForm, WsSelect } from "./forms";

type Act = (p: FormState, fd: FormData) => Promise<FormState>;
const today = () => new Date().toISOString().slice(0, 10);

export function AgencySignupForm({ signedInAs }: { signedInAs: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(registerAgency, undefined);
  const v = state?.values ?? {};
  const [kind, setKind] = useState(v.kind ?? "agent");
  return (
    <form key={JSON.stringify(v)} action={action} className="grid gap-5">
      <FormError message={state?.error} />
      <Field label="Agency name" name="name" required defaultValue={v.name} autoComplete="organization" placeholder="e.g. Copperbelt Sports Management" />
      <div className="grid gap-1.5">
        <label htmlFor="kind" className="text-sm font-medium">What you do <span className="text-red-600">*</span></label>
        <select id="kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className="h-11 border border-black/20 bg-white px-3">
          {Object.entries(AGENCY_KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>
      {kind !== "scout" && (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Agent licence number" name="licenceNumber" required defaultValue={v.licenceNumber} hint="We check it before you can represent players." />
          <Field label="Issued by" name="licenceAuthority" required defaultValue={v.licenceAuthority} placeholder="FIFA, or your national association" />
        </div>
      )}
      {kind === "scout" && <><input type="hidden" name="licenceNumber" value="" /><input type="hidden" name="licenceAuthority" value="" /></>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Contact email" name="contactEmail" type="email" required defaultValue={v.contactEmail} hint="Clubs and players see this." />
        <Field label="Country" name="country" defaultValue={v.country} autoComplete="country-name" />
      </div>
      <input type="hidden" name="about" value="" />
      {signedInAs ? <p className="text-sm text-black/60">You will be the agency&apos;s admin, signed in as <b className="text-black">{signedInAs}</b>.</p> : <>
        <Field label="Your email" name="email" type="email" required defaultValue={v.email} autoComplete="email" />
        <Field label="Password" name="password" type="password" required autoComplete="new-password" hint="At least 8 characters." />
      </>}
      <Submit pendingText="Creating your agency...">Create agency account</Submit>
    </form>
  );
}

export function AgencyProfileForm({ action, a }: { action: Act; a: { name: string; kind: string; contactEmail: string; licenceNumber: string | null; licenceAuthority: string | null; country: string | null; about: string | null } }) {
  return (
    <WsForm action={action} submit="Save profile">
      <div className="grid gap-4 sm:grid-cols-2">
        <WsField label="Agency name" name="name" required defaultValue={a.name} />
        <WsSelect label="What you do" name="kind" defaultValue={a.kind} options={Object.entries(AGENCY_KINDS)} />
        <WsField label="Agent licence number" name="licenceNumber" defaultValue={a.licenceNumber ?? ""} hint="Changing it sends the licence back for checking." />
        <WsField label="Issued by" name="licenceAuthority" defaultValue={a.licenceAuthority ?? ""} />
        <WsField label="Contact email" name="contactEmail" type="email" required defaultValue={a.contactEmail} />
        <WsField label="Country" name="country" defaultValue={a.country ?? ""} />
      </div>
      <WsArea label="About the agency" name="about" defaultValue={a.about ?? ""} rows={4} />
    </WsForm>
  );
}

function Scores({ v = {} }: { v?: Record<string, string> }) {
  return (
    <fieldset className="grid gap-3 sm:grid-cols-4">
      <legend className="mb-1 text-[13px] font-medium text-black/75">Scores, 1 (weak) to 10 (outstanding for the level) <span className="text-red-600">*</span></legend>
      {(Object.keys(AREAS) as (keyof typeof AREAS)[]).map((k) => <WsField key={k} label={AREAS[k]} name={k} type="number" min={1} max={10} step={1} required defaultValue={v[k] ?? "6"} />)}
    </fieldset>
  );
}

export function ScoutReportForm({ action }: { action: Act }) {
  return (
    <WsForm action={action} submit="Save report" pendingText="Saving report...">
      <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
        <WsField label="Date watched" name="watchedOn" type="date" required max={today()} defaultValue={today()} />
        <WsField label="Where" name="context" required placeholder="League match v Eagles FC, home, full 90 minutes" />
      </div>
      <Scores />
      <div className="grid gap-4 sm:grid-cols-2">
        <WsSelect label="Level they can reach" name="potential" defaultValue="national" options={Object.entries(POTENTIAL)} />
        <WsSelect label="Recommendation" name="recommendation" defaultValue="monitor" options={Object.entries(RECOMMENDATION)} />
      </div>
      <WsArea label="Strengths" name="strengths" required rows={3} />
      <WsArea label="To work on" name="weaknesses" required rows={3} />
      <WsArea label="Summary" name="summary" required rows={5} />
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="sharedWithClub" className="mt-1" /><span>Share this report with the player&apos;s club. Otherwise only your agency sees it.</span></label>
    </WsForm>
  );
}

export function NoteForm({ action, note }: { action: Act; note: string | null }) {
  return <WsForm action={action} submit="Save note" className="grid gap-2"><textarea name="note" aria-label="Note" defaultValue={note ?? ""} rows={2} maxLength={500} className={`${INPUT} h-auto py-2`} /></WsForm>;
}

export function RepRequestForm({ action, name }: { action: Act; name: string }) {
  return (
    <WsForm action={action} submit="Ask to represent" pendingText="Sending..." saved={`Sent. ${name} answers from their account (or their club, if they do not run their profile yet).`}>
      <WsArea label={`Message to ${name}`} name="message" required rows={4} hint="Who you are, your licence, which clubs and markets you work with, and what you will do for them." />
    </WsForm>
  );
}

export function GuardianForm({ action, submit = "Record guardian consent" }: { action: Act; submit?: string }) {
  return (
    <WsForm action={action} submit={submit} className="grid gap-3">
      <WsField label="Parent or guardian's full name" name="guardianName" required />
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="signed" className="mt-1" required /><span>I hold their signed, dated consent and will keep it on file.</span></label>
    </WsForm>
  );
}

export function SignedConsentForm({ action, submit, name }: { action: Act; submit: string; name: string }) {
  return (
    <WsForm action={action} submit={submit} className="grid gap-3">
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="signed" className="mt-1" required /><span>{name} does not run their own profile. I hold their signed, dated agreement and will keep it on file.</span></label>
    </WsForm>
  );
}

export function NoteOnlyForm({ action, submit, label = "Note (optional)" }: { action: Act; submit: string; label?: string }) {
  return <WsForm action={action} submit={submit} className="grid gap-2"><WsArea label={label} name="note" rows={2} /></WsForm>;
}

export function TransferTermsForm({ action, currency, submit, v }: { action: Act; currency: string; submit: string; v?: { kind: string; fee: string; loanEndsOn: string; sellOnPercent: string; terms: string } }) {
  const [kind, setKind] = useState(v?.kind ?? "permanent");
  return (
    <WsForm action={action} submit={submit} pendingText="Sending...">
      <div className="grid gap-4 sm:grid-cols-2">
        <WsSelect label="Type" name="kind" value={kind} onChange={(e) => setKind(e.target.value)} options={Object.entries(TRANSFER_KINDS)} />
        {kind !== "free" ? <WsField label={`Fee (${currency})`} name="fee" inputMode="decimal" required={kind === "permanent"} defaultValue={v?.fee ?? ""} placeholder={kind === "loan" ? "0 if no loan fee" : "25000"} hint="Agreed here, paid between the clubs. Nothing is charged on the platform." /> : <input type="hidden" name="fee" value="0" />}
        {kind === "loan" ? <WsField label="Loan ends" name="loanEndsOn" type="date" required min={today()} defaultValue={v?.loanEndsOn ?? ""} /> : <input type="hidden" name="loanEndsOn" value="" />}
        {kind === "permanent" ? <WsField label="Sell-on (% of a future fee)" name="sellOnPercent" type="number" min={0} max={50} defaultValue={v?.sellOnPercent ?? "0"} /> : <input type="hidden" name="sellOnPercent" value="0" />}
      </div>
      <WsArea label="Other terms" name="terms" rows={3} defaultValue={v?.terms ?? ""} hint="Instalments, bonuses, salary range, medical. Keep it short." />
      <WsArea label="Note to the other club (optional)" name="note" rows={2} />
    </WsForm>
  );
}

export function TestForm({ action }: { action: Act }) {
  const [test, setTest] = useState<keyof typeof PHYSICAL_TESTS>("sprint_10m");
  const t = PHYSICAL_TESTS[test];
  return (
    <WsForm action={action} submit="Add result" saved="Result added." className="grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr_auto] sm:items-end">
      <WsSelect label="Test" name="test" value={test} onChange={(e) => setTest(e.target.value as keyof typeof PHYSICAL_TESTS)} options={Object.entries(PHYSICAL_TESTS).map(([k, x]) => [k, `${x.label} (${x.unit})`])} />
      <WsField label={`Result (${t.unit})`} name="value" type="number" step={t.step} min={t.min} max={t.max} required />
      <WsField label="Date" name="testedOn" type="date" required max={today()} defaultValue={today()} />
    </WsForm>
  );
}

export function AssessmentForm({ action }: { action: Act }) {
  return (
    <WsForm action={action} submit="Save report" saved="Report saved. The player sees it in their Growth page.">
      <WsField label="Date" name="assessedOn" type="date" required max={today()} defaultValue={today()} className="max-w-[200px]" />
      <Scores />
      <WsArea label="What they do well" name="strengths" required rows={3} />
      <WsArea label="Targets for the next period" name="targets" required rows={3} hint="Two or three clear targets the player can work on." />
    </WsForm>
  );
}

export function MatchLineForm({ action, minutes, rating }: { action: Act; minutes: number | null; rating: number | null }) {
  return (
    <WsForm action={action} submit="Save" saved="Saved." className="flex flex-wrap items-end gap-2">
      <WsField label="Minutes" name="minutes" type="number" min={0} max={130} defaultValue={minutes ?? ""} className="w-24" />
      <WsField label="Rating" name="rating" inputMode="decimal" placeholder="7.5" defaultValue={rating != null ? (rating / 10).toFixed(1) : ""} className="w-24" />
    </WsForm>
  );
}

export function ListingForm({ action, email, currency }: { action: Act; email: string; currency: string }) {
  const [kind, setKind] = useState<"service" | "gear">("service");
  const cats = kind === "service" ? SERVICE_CATEGORIES : GEAR_CATEGORIES;
  return (
    <WsForm action={action} submit="Publish listing" pendingText="Publishing...">
      <WsSelect label="What are you listing?" name="kind" value={kind} onChange={(e) => setKind(e.target.value as "service" | "gear")} options={[["service", "A service (coaching, physio, filming ...)"], ["gear", "Second-hand gear"]]} />
      <div className="grid gap-4 sm:grid-cols-2">
        <WsField label="Title" name="title" required maxLength={90} placeholder={kind === "service" ? "Goalkeeper coaching, 1-to-1" : "Size 9 firm-ground boots"} />
        <WsSelect key={kind} label="Category" name="category" options={Object.entries(cats)} />
      </div>
      <WsArea label="Description" name="description" required rows={5} hint={kind === "service" ? "Qualifications, experience, where and when you work." : "Brand, size, how much it was used, any marks or damage."} />
      <div className="grid gap-4 sm:grid-cols-3">
        <WsSelect key={`u${kind}`} label="Price" name="priceUnit" options={Object.entries(PRICE_UNITS).filter(([k]) => kind === "service" || k === "fixed" || k === "ask").map(([k, l]) => [k, k === "fixed" ? "Fixed price" : l])} />
        <WsField label="Amount" name="price" inputMode="decimal" placeholder="250" />
        <WsField label="Currency" name="currency" required defaultValue={currency} maxLength={3} pattern="[A-Z]{3}" hint="Three letters, e.g. USD, EUR, KES." />
      </div>
      {kind === "gear" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <WsSelect label="Condition" name="condition" options={Object.entries(CONDITIONS)} />
          <WsField label="Size" name="size" maxLength={20} />
        </div>
      ) : <><input type="hidden" name="condition" value="" /><input type="hidden" name="size" value="" /></>}
      <div className="grid gap-4 sm:grid-cols-3">
        <WsField label="Town or city" name="city" />
        <WsField label="Country" name="country" />
        <WsField label="Contact email" name="contactEmail" type="email" required defaultValue={email} />
      </div>
      <WsField label="Discount for clubs (%)" name="clubDiscount" inputMode="numeric" maxLength={2} className="sm:max-w-56" hint="Optional, 1 to 50. Shown to clubs on GSN; you honour it when you agree the price." />
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="adult" className="mt-1" required /><span>I am 18 or over. Payment and delivery are agreed directly with the buyer; the platform does not take payments for listings.</span></label>
    </WsForm>
  );
}

export function EnquiryForm({ action }: { action: Act }) {
  return (
    <WsForm action={action} submit="Send message" pendingText="Sending..." saved="Sent. The seller replies to your email.">
      <WsArea label="Message" name="message" required rows={4} hint="Never send money before you have seen the item or met the person. Meet in a public place." />
    </WsForm>
  );
}
