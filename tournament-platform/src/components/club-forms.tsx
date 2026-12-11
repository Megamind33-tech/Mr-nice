"use client";
import { useActionState, useRef } from "react";
import { addPlayer, updateClub } from "@/app/actions/club";
import type { FormState } from "@/app/actions/auth";
import { Field, FormError, Submit } from "@/components/form-bits";

type Club = { about: string | null; city: string | null; country: string | null; accent: string };

export function ClubSettingsForm({ club }: { club: Club }) {
  const [state, action] = useActionState<FormState, FormData>(updateClub, undefined);
  return (
    <form action={action} className="grid gap-5">
      <FormError message={state?.error} />
      {state?.values?.saved && <p role="status" className="border-l-4 border-[#00ff85] bg-[#00ff85]/10 px-4 py-3 text-sm">Saved. Your website is updated.</p>}
      <div className="grid gap-1.5">
        <label htmlFor="f-about" className="text-sm font-semibold text-white/80">About your club</label>
        <textarea id="f-about" name="about" rows={4} maxLength={1000} defaultValue={club.about ?? ""} placeholder="Your story, where you play, who you are."
          className="border border-white/20 bg-[#17101c] p-4 text-white placeholder:text-white/35 focus:border-[#00ff85] focus:outline-none" />
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="City or town" name="city" defaultValue={club.city ?? ""} />
        <Field label="Country" name="country" defaultValue={club.country ?? ""} />
        <Field label="Club colour" name="accent" type="color" defaultValue={club.accent} className="[&_input]:p-1" />
      </div>
      <Submit pendingText="Saving...">Save website</Submit>
    </form>
  );
}

export function AddPlayerForm() {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState<FormState, FormData>(async (prev, fd) => {
    const res = await addPlayer(prev, fd);
    if (!res?.error) ref.current?.reset();
    return res;
  }, undefined);
  return (
    <form ref={ref} action={action} className="grid gap-5">
      <FormError message={state?.error} />
      {state?.values?.added && <p role="status" className="border-l-4 border-[#00ff85] bg-[#00ff85]/10 px-4 py-3 text-sm">Added {state.values.added}.</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Player name" name="name" required />
        <div className="grid gap-1.5">
          <label htmlFor="f-position" className="text-sm font-semibold text-white/80">Position<span className="text-[#ff2d78]"> *</span></label>
          <select id="f-position" name="position" required defaultValue="" className="h-12 border border-white/20 bg-[#17101c] px-4 text-white focus:border-[#00ff85] focus:outline-none">
            <option value="" disabled>Choose</option><option value="GK">Goalkeeper</option><option value="DEF">Defender</option><option value="MID">Midfielder</option><option value="FWD">Forward</option>
          </select>
        </div>
        <Field label="Date of birth" name="dateOfBirth" type="date" required />
        <Field label="Shirt number" name="shirtNumber" type="number" min={0} max={99} />
      </div>
      <label className="flex items-start gap-3 text-sm text-white/75">
        <input type="checkbox" name="guardianConsent" className="mt-1 size-4 accent-[#00ff85]" />
        <span>For players under 18: a parent or guardian has agreed to this player&apos;s profile being shown publicly. Without this, under-18 players stay hidden from the public.</span>
      </label>
      <Submit pendingText="Adding...">Add player</Submit>
    </form>
  );
}
