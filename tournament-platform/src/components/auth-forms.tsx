"use client";
import { useActionState } from "react";
import Link from "next/link";
import { login, registerClub, requestReset, resetPassword, signup, type FormState } from "@/app/actions/auth";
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
      <p className="text-xs text-black/55">By continuing you agree to our <Link href="/terms" className="underline">Terms of service</Link> and <Link href="/privacy" className="underline">Privacy policy</Link>.</p>
      <Submit pendingText="Creating your club...">Create my club and website</Submit>
    </form>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState<FormState, FormData>(login, undefined);
  return (
    <form action={action} className="grid gap-5">
      {next && <input type="hidden" name="next" value={next} />}
      <FormError message={state?.error} />
      <Field label="Email" name="email" type="email" required defaultValue={state?.values?.email} autoComplete="email" />
      <Field label="Password" name="password" type="password" required autoComplete="current-password" />
      <Submit pendingText="Signing in...">Sign in</Submit>
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState(requestReset, undefined);
  if (state?.values?.sent) return <p role="status" className="border-l-4 border-black bg-[#c9f53b]/30 px-4 py-3 text-sm">If an account exists for that email, a reset link is on its way. It is valid for one hour.</p>;
  return (
    <form action={action} className="grid gap-5">
      <FormError message={state?.error} />
      <Field label="Account email" name="email" type="email" required autoComplete="email" />
      <Submit pendingText="Sending...">Send reset link</Submit>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPassword.bind(null, token), undefined);
  return (
    <form action={action} className="grid gap-5">
      <FormError message={state?.error} />
      <Field label="New password" name="password" type="password" required autoComplete="new-password" hint="At least 8 characters." />
      <Submit pendingText="Saving...">Set new password</Submit>
    </form>
  );
}

export function SignupForm({ next }: { next?: string }) {
  const [state, action] = useActionState<FormState, FormData>(signup, undefined);
  return (
    <form action={action} className="grid gap-5">
      {next && <input type="hidden" name="next" value={next} />}
      <FormError message={state?.error} />
      <Field label="Email" name="email" type="email" required defaultValue={state?.values?.email} autoComplete="email" />
      <Field label="Password" name="password" type="password" required autoComplete="new-password" hint="At least 8 characters." />
      <p className="text-xs text-black/55">By continuing you agree to our <Link href="/terms" className="underline">Terms of service</Link> and <Link href="/privacy" className="underline">Privacy policy</Link>.</p>
      <Submit pendingText="Creating your account...">Create my account</Submit>
    </form>
  );
}
