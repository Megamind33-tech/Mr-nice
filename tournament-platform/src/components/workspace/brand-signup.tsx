"use client";
import { useActionState } from "react";
import { registerBrand } from "@/app/actions/brand";
import type { FormState } from "@/app/actions/auth";
import { Field, FormError, Submit } from "@/components/form-bits";
import { Select } from "@/components/org-forms";
import { INDUSTRIES } from "@/lib/sponsor";

export function BrandSignupForm({ signedInAs }: { signedInAs: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(registerBrand, undefined);
  const v = state?.values ?? {};
  return (
    <form key={JSON.stringify(v)} action={action} className="grid gap-5">
      <FormError message={state?.error} />
      <Field label="Brand name" name="name" required defaultValue={v.name} autoComplete="organization" placeholder="e.g. Copper Cola" />
      <div className="grid gap-5 sm:grid-cols-2">
        <Select label="Industry" name="industry" required defaultValue={v.industry ?? "Sportswear"} options={INDUSTRIES.map((i) => [i, i])} />
        <Field label="Country" name="country" defaultValue={v.country} autoComplete="country-name" />
      </div>
      <Field label="Contact email for offers" name="contactEmail" type="email" required defaultValue={v.contactEmail} hint="Clubs and players see this when they receive your offer." />
      <Field label="Website" name="website" type="url" defaultValue={v.website} placeholder="https://" />
      <input type="hidden" name="about" value="" />
      {signedInAs ? <p className="text-sm text-black/60">You will be the brand&apos;s admin, signed in as <b className="text-black">{signedInAs}</b>.</p> : <>
        <Field label="Your email" name="email" type="email" required defaultValue={v.email} autoComplete="email" />
        <Field label="Password" name="password" type="password" required autoComplete="new-password" hint="At least 8 characters." />
      </>}
      <Submit pendingText="Creating your brand...">Create sponsor account</Submit>
    </form>
  );
}
