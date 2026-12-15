"use client";
import { useActionState } from "react";
import { registerIndependentTeam } from "@/app/actions/team-start";
import type { FormState } from "@/app/actions/auth";
import { Field, FormError, Submit } from "@/components/form-bits";
import { TEAM_KINDS } from "@/lib/recruitment";

export function TeamStartForm() {
  const [state, action] = useActionState<FormState, FormData>(registerIndependentTeam, undefined);
  const v = state?.values ?? {};
  return (
    <form action={action} className="grid min-w-0 gap-5">
      <FormError message={state?.error} />
      <Field label="Team name" name="name" required defaultValue={v.name} />
      <label className="grid gap-1.5 text-sm font-semibold">What kind of team?
        <select name="kind" required defaultValue={v.kind ?? ""} className="h-11 w-full min-w-0 border border-black/20 bg-white px-3 text-base"><option value="">Choose</option>{Object.entries(TEAM_KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <div className="grid gap-5 sm:grid-cols-2"><Field label="Town or city" name="city" required defaultValue={v.city} /><Field label="Country" name="country" required defaultValue={v.country} /></div>
      <Field label="Parent club's website name (optional)" name="parent" defaultValue={v.parent} hint="If you are an academy or youth side of a club already on GSN." />
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="agree" className="mt-1 size-4" />I am authorised to represent this team.</label>
      <Submit pendingText="Registering...">Register my team</Submit>
    </form>
  );
}
