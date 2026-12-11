"use client";
import { useActionState } from "react";
import { login, registerClub, type FormState } from "@/app/actions/auth";
import { Field, FormError, Submit } from "@/components/form-bits";

export function RegisterForm() {
  const [state, action] = useActionState<FormState, FormData>(registerClub, undefined);
  const v = state?.values ?? {};
  return (
    <form action={action} className="grid gap-5">
      <FormError message={state?.error} />
      <Field label="Club name" name="clubName" required defaultValue={v.clubName} placeholder="e.g. Lilongwe Dynamos" autoComplete="organization" />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="City or town" name="city" defaultValue={v.city} autoComplete="address-level2" />
        <Field label="Country" name="country" defaultValue={v.country} autoComplete="country-name" />
      </div>
      <Field label="Email" name="email" type="email" required defaultValue={v.email} autoComplete="email" />
      <Field label="Password" name="password" type="password" required autoComplete="new-password" hint="At least 8 characters." />
      <Submit pendingText="Creating your club...">Create my club and website</Submit>
    </form>
  );
}

export function LoginForm() {
  const [state, action] = useActionState<FormState, FormData>(login, undefined);
  return (
    <form action={action} className="grid gap-5">
      <FormError message={state?.error} />
      <Field label="Email" name="email" type="email" required defaultValue={state?.values?.email} autoComplete="email" />
      <Field label="Password" name="password" type="password" required autoComplete="current-password" />
      <Submit pendingText="Signing in...">Sign in</Submit>
    </form>
  );
}
