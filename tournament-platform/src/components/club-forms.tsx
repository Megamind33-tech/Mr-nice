"use client";
import { useActionState } from "react";
import { addPlayer, updateClub } from "@/app/actions/club";
import type { FormState } from "@/app/actions/auth";
import { Field, FormError, Submit } from "@/components/form-bits";
import { TEMPLATES, type TemplateId } from "@/components/club-templates/meta";

type Club = { about: string | null; city: string | null; country: string | null; accent: string; template: string };

export function ClubSettingsForm({ club }: { club: Club }) {
  const [state, action] = useActionState<FormState, FormData>(updateClub, undefined);
  const v = state?.error ? state.values ?? {} : {};
  return (
    <form key={JSON.stringify(v)} action={action} className="grid gap-5">
      <FormError message={state?.error} />
      {state?.values?.saved && <p role="status" className="border-l-4 border-[#00ff85] bg-[#00ff85]/10 px-4 py-3 text-sm">Saved. Your website is updated.</p>}
      <div className="grid gap-1.5">
        <label htmlFor="f-about" className="text-sm font-semibold text-white/80">About your club</label>
        <textarea id="f-about" name="about" rows={4} maxLength={1000} defaultValue={v.about ?? club.about ?? ""} placeholder="Your story, where you play, who you are."
          className="border border-white/20 bg-[#17101c] p-4 text-white placeholder:text-white/35 focus:border-[#00ff85] focus:outline-none" />
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="City or town" name="city" defaultValue={v.city ?? club.city ?? ""} />
        <Field label="Country" name="country" defaultValue={v.country ?? club.country ?? ""} />
        <Field label="Club colour" name="accent" type="color" defaultValue={v.accent ?? club.accent} className="[&_input]:p-1" />
      </div>
      <fieldset className="grid gap-3">
        <legend className="mb-1 text-sm font-semibold text-white/80">Website design</legend>
        <div className="grid grid-cols-2 gap-3">
          {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => {
            const t = TEMPLATES[id];
            return (
              <label key={id} className="group relative cursor-pointer">
                <input type="radio" name="template" value={id} defaultChecked={(v.template ?? club.template) === id} className="peer sr-only" />
                <span className="block border-2 border-white/15 p-3 transition peer-checked:border-[#00ff85] peer-checked:bg-[#00ff85]/10 peer-focus-visible:outline-2 peer-focus-visible:outline-[#00ff85] group-hover:border-white/40">
                  <span className="block h-16 border border-white/10" style={{ background: t.bg }}><span className="m-2 block h-2 w-1/2" style={{ background: v.accent ?? club.accent }} /><span className="mx-2 block h-1.5 w-3/4 opacity-50" style={{ background: t.fg }} /></span>
                  <span className="display mt-2 block text-xl">{t.label}</span>
                  <span className="block text-xs text-white/55">{t.blurb}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <Submit pendingText="Saving...">Save website</Submit>
    </form>
  );
}

export function AddPlayerForm() {
  const [state, action] = useActionState<FormState, FormData>(addPlayer, undefined);
  const v = state?.error ? state.values ?? {} : {};
  return (
    <form key={JSON.stringify(v)} action={action} className="grid gap-5">
      <FormError message={state?.error} />
      {state?.values?.added && <p role="status" className="border-l-4 border-[#00ff85] bg-[#00ff85]/10 px-4 py-3 text-sm">Added {state.values.added}.</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Player name" name="name" required defaultValue={v.name} />
        <div className="grid gap-1.5">
          <label htmlFor="f-position" className="text-sm font-semibold text-white/80">Position<span className="text-[#ff2d78]"> *</span></label>
          <select id="f-position" name="position" required defaultValue={v.position ?? ""} className="h-12 border border-white/20 bg-[#17101c] px-4 text-white focus:border-[#00ff85] focus:outline-none">
            <option value="" disabled>Choose</option><option value="GK">Goalkeeper</option><option value="DEF">Defender</option><option value="MID">Midfielder</option><option value="FWD">Forward</option>
          </select>
        </div>
        <Field label="Date of birth" name="dateOfBirth" type="date" required defaultValue={v.dateOfBirth} />
        <Field label="Shirt number" name="shirtNumber" type="number" min={0} max={99} defaultValue={v.shirtNumber} />
      </div>
      <label className="flex items-start gap-3 text-sm text-white/75">
        <input type="checkbox" name="guardianConsent" defaultChecked={v.guardianConsent === "on"} className="mt-1 size-4 accent-[#00ff85]" />
        <span>For players under 18: a parent or guardian has agreed to this player&apos;s profile being shown publicly. Without this, under-18 players stay hidden from the public.</span>
      </label>
      <Submit pendingText="Adding...">Add player</Submit>
    </form>
  );
}
