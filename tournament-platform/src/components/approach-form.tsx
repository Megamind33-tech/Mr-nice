"use client";
import { useActionState } from "react";
import { approachFreeAgent } from "@/app/actions/approaches";
import type { FormState } from "@/app/actions/auth";
import { FormError, Submit } from "@/components/form-bits";
import { APPROACH_KINDS } from "@/lib/approaches";

/** A club approaches a free agent: no fee, the player answers from their own account. */
export function ApproachForm({ playerId, firstName, currency }: { playerId: string; firstName: string; currency: string }) {
  const [state, action] = useActionState<FormState, FormData>(approachFreeAgent.bind(null, playerId), undefined);
  if (state?.values?.sent) return <p role="status" className="border-l-4 border-black bg-[#c9f53b]/30 px-4 py-3">Sent. {firstName} answers from their GSN account, and you will be notified.</p>;
  const field = "border border-black/20 bg-white p-3 text-black placeholder:text-black/35 focus:border-black focus:outline-none";
  return (
    <form key={JSON.stringify(state?.values ?? {})} action={action} className="grid gap-4">
      <FormError message={state?.error} />
      <div className="grid gap-1.5">
        <label htmlFor="ap-kind" className="text-sm font-semibold text-black/80">What you are offering</label>
        <select id="ap-kind" name="kind" defaultValue={state?.values?.kind ?? "trial"} className={field}>{Object.entries(APPROACH_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="ap-message" className="text-sm font-semibold text-black/80">Message to {firstName}</label>
        <textarea id="ap-message" name="message" rows={5} required defaultValue={state?.values?.message} placeholder="Who you are, what you are offering, where and when." className={field} />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="ap-wage" className="text-sm font-semibold text-black/80">Monthly wage ({currency}), contract offers only</label>
        <input id="ap-wage" name="wage" inputMode="decimal" defaultValue={state?.values?.wage} placeholder="Leave empty to discuss" className={field} />
        <p className="text-xs text-black/50">{firstName} has no club, so there is no transfer fee. Accepting puts them in your squad.</p>
      </div>
      <Submit pendingText="Sending...">Send approach</Submit>
    </form>
  );
}
