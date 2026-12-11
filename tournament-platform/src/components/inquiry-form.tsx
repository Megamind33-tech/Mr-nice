"use client";
import { useActionState } from "react";
import { sendInquiry } from "@/app/actions/market";
import type { FormState } from "@/app/actions/auth";
import { FormError, Submit } from "@/components/form-bits";

export function InquiryForm({ playerId, clubName }: { playerId: string; clubName: string }) {
  const [state, action] = useActionState<FormState, FormData>(sendInquiry.bind(null, playerId), undefined);
  if (state?.values?.sent) return <p role="status" className="border-l-4 border-[#00ff85] bg-[#00ff85]/10 px-4 py-3">Message sent to {clubName}. They will reply to your account email.</p>;
  return (
    <form key={JSON.stringify(state?.values ?? {})} action={action} className="grid gap-4">
      <FormError message={state?.error} />
      <div className="grid gap-1.5">
        <label htmlFor="f-message" className="text-sm font-semibold text-white/80">Message to {clubName}</label>
        <textarea id="f-message" name="message" rows={5} required defaultValue={state?.values?.message} placeholder="Who you are, what you are looking for, and what you would like to discuss."
          className="border border-white/20 bg-[#0d0710] p-4 text-white placeholder:text-white/35 focus:border-[#00ff85] focus:outline-none" />
        <p className="text-xs text-white/50">Your club name and account email are shared with {clubName} so they can reply.</p>
      </div>
      <Submit pendingText="Sending...">Contact club</Submit>
    </form>
  );
}
