"use client";

import { useActionState, useTransition } from "react";
import type { FormState } from "@/app/actions/auth";
import { INPUT, WsError, WsField } from "@/components/workspace/forms";
import { btnPrimary } from "@/components/workspace/ui";

/** The agent's form to add a free agent. After saving it shows where the invite went, and the link as a fallback. */
export function AgentAddPlayer({ action }: { action: (p: FormState, fd: FormData) => Promise<FormState> }) {
  const [state, dispatch, pending] = useActionState(action, undefined);
  const [, start] = useTransition();
  const ok = state?.values?.saved;
  return (
    <form key={ok ?? "form"} className="grid gap-5" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); start(() => dispatch(fd)); }}>
      {ok && <div role="status" className="rounded-md bg-[#c9f53b]/25 px-3 py-2 text-sm">Added. We emailed the invite to {state?.values?.invited}; only an account with that email can accept it. If it doesn&apos;t arrive, send them this link:
        <input readOnly aria-label="Invite link" value={state?.values?.inviteUrl ?? ""} className={`${INPUT} mt-2 font-mono text-xs`} /></div>}
      <div className="grid gap-4 sm:grid-cols-2">
        <WsField label="Full name" name="name" required />
        <div className="grid content-start gap-1.5">
          <label htmlFor="w-position" className="text-[13px] font-medium text-black/75">Position<span className="text-red-600"> *</span></label>
          <select id="w-position" name="position" required defaultValue="" className={INPUT}><option value="" disabled>Choose</option><option value="GK">Goalkeeper</option><option value="DEF">Defender</option><option value="MID">Midfielder</option><option value="FWD">Forward</option></select>
        </div>
        <WsField label="Date of birth" name="dateOfBirth" type="date" required hint="18 or over. Younger players are added by their club." />
        <WsField label="Player's own email" name="email" type="email" required hint="Only the player receives the invite." />
      </div>
      <fieldset className="grid gap-3 rounded-md border border-black/10 p-4">
        <legend className="px-1 text-[13px] font-semibold text-black/75">Identity document</legend>
        <p className="text-xs text-black/55">Required. GSN keeps only a coded fingerprint and the last 4 characters, so one person has one profile.</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="grid content-start gap-1.5">
            <label htmlFor="w-idType" className="text-[13px] font-medium text-black/75">Document</label>
            <select id="w-idType" name="idType" className={INPUT}><option value="national_id">National ID</option><option value="passport">Passport</option></select>
          </div>
          <WsField label="Issued by (country)" name="idCountry" required maxLength={2} placeholder="ZM" />
          <WsField label="Number" name="idNumber" required autoComplete="off" />
        </div>
      </fieldset>
      <WsError message={state?.error} />
      <div><button type="submit" disabled={pending} className={btnPrimary}>{pending ? "Adding..." : "Add player and send invite"}</button></div>
    </form>
  );
}
