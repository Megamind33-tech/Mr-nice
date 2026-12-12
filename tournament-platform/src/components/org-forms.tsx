"use client";
import { useActionState, useState, useTransition } from "react";
import { registerOrganisation } from "@/app/actions/org";
import type { FormState } from "@/app/actions/auth";
import { Field, FormError, Submit } from "@/components/form-bits";

export const SELECT = "h-12 w-full border border-black/20 bg-[#f4f5ef] px-3 focus:border-black focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c9f53b]";

export function Select({ label, name, options, defaultValue, required }: { label: string; name: string; options: [string, string][]; defaultValue?: string; required?: boolean }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={`f-${name}`} className="text-sm font-semibold text-black/80">{label}{required && <span className="text-red-600"> *</span>}</label>
      <select id={`f-${name}`} name={name} defaultValue={defaultValue} required={required} className={SELECT}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
    </div>
  );
}

export function OrganiserForm({ sports, signedInAs }: { sports: { id: string; name: string }[]; signedInAs: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(registerOrganisation, undefined);
  const v = state?.values ?? {};
  const football = sports.find((s) => s.name === "Football")?.id;
  return (
    <form key={JSON.stringify(v)} action={action} className="grid gap-5">
      <FormError message={state?.error} />
      <Field label="Organisation name" name="name" required defaultValue={v.name} placeholder="e.g. Lusaka Province Football Association" autoComplete="organization" />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Short name" name="shortName" defaultValue={v.shortName} placeholder="e.g. LPFA" />
        <Field label="Country" name="country" defaultValue={v.country} autoComplete="country-name" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Select label="You are" name="kind" required defaultValue={v.kind ?? "association"} options={[["association", "An association or federation"], ["league_operator", "A league or tournament organiser"]]} />
        <Select label="Sport" name="sportId" required defaultValue={v.sportId ?? football} options={sports.map((s) => [s.id, s.name])} />
      </div>
      {signedInAs ? (
        <p className="text-sm text-black/60">You will be the organisation&apos;s admin, signed in as <b className="text-black">{signedInAs}</b>.</p>
      ) : (
        <>
          <Field label="Email" name="email" type="email" required defaultValue={v.email} autoComplete="email" />
          <Field label="Password" name="password" type="password" required autoComplete="new-password" hint="At least 8 characters." />
        </>
      )}
      <Submit pendingText="Creating your organisation...">Create my organisation</Submit>
    </form>
  );
}

/** Status buttons whose server action can refuse with a message, shown under the buttons. */
export function ActionButtons({ items }: { items: { label: string; quiet?: boolean; act: () => Promise<FormState> }[] }) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  if (!items.length) return null;
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">{items.map((i) => (
        <button key={i.label} type="button" disabled={pending} onClick={() => start(async () => setError((await i.act())?.error))}
          className={i.quiet ? "text-sm text-black/55 underline hover:text-red-600 disabled:opacity-60" : "mk-h border border-black/40 px-3 py-1 text-sm text-black/70 hover:border-black hover:text-black disabled:opacity-60"}>{i.label}</button>))}</div>
      <FormError message={error} />
    </div>
  );
}

/** Club dashboard: makes a claim link for a player and shows it to copy or share. */
export function ClaimLinkButton({ act, name }: { act: () => Promise<{ url?: string; error?: string }>; name: string }) {
  const [res, setRes] = useState<{ url?: string; error?: string }>();
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  if (res?.url) return (
    <span className="flex flex-wrap items-center gap-2 text-sm">
      <input readOnly value={res.url} aria-label={`Claim link for ${name}`} className="h-8 w-56 border border-black/20 bg-white px-2 text-xs" onFocus={(e) => e.currentTarget.select()} />
      <button type="button" className="underline" onClick={async () => { await navigator.clipboard.writeText(res.url!); setCopied(true); }}>{copied ? "Copied" : "Copy"}</button>
    </span>);
  return (
    <span className="grid gap-1">
      <button type="button" disabled={pending} onClick={() => start(async () => setRes(await act()))} title={`Send ${name} a link so they can run their own channel`}
        className="mk-h border border-black/25 px-3 py-1 text-sm text-black/70 hover:border-black disabled:opacity-60">{pending ? "Making link..." : "Invite to claim"}</button>
      {res?.error && <span role="alert" className="text-xs text-red-600">{res.error}</span>}
    </span>
  );
}

/** Registers a venue box and shows its secret once, to paste into the box's config. */
export function DeviceForm({ action, venues }: { action: (p: FormState, fd: FormData) => Promise<FormState>; venues: [string, string][] }) {
  const [state, dispatch] = useActionState(action, undefined);
  const [copied, setCopied] = useState(false);
  const secret = state?.values?.secret;
  return (
    <form action={dispatch} className="mt-5 grid gap-4">
      <Select label="Venue" name="venueId" required options={venues} />
      <Field label="Box name" name="name" required placeholder="Main stand box" autoComplete="off" />
      <FormError message={state?.error} />
      {secret && (
        <div role="status" className="grid gap-2 border-l-4 border-black bg-[#c9f53b]/30 px-4 py-3 text-sm">
          <b>Copy this secret into the box&apos;s config now. It is not shown again.</b>
          <input readOnly value={secret} aria-label="Device secret" className="h-10 border border-black/20 bg-white px-2 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
          <button type="button" className="justify-self-start underline" onClick={async () => { await navigator.clipboard.writeText(secret); setCopied(true); }}>{copied ? "Copied" : "Copy secret"}</button>
        </div>)}
      <Submit pendingText="Registering...">Register box</Submit>
    </form>
  );
}
