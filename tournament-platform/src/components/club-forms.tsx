"use client";
import { useActionState } from "react";
import { addPlayer, updateClub } from "@/app/actions/club";
import type { FormState } from "@/app/actions/auth";
import { Field, FormError, Submit } from "@/components/form-bits";
import { SKINS, asSkin, type SkinId } from "@/components/club-site/theme";

type Club = { about: string | null; city: string | null; country: string | null; accent: string; template: string };

export function ClubSettingsForm({ club }: { club: Club }) {
  const [state, action] = useActionState<FormState, FormData>(updateClub, undefined);
  const v = state?.error ? state.values ?? {} : {};
  return (
    <form key={JSON.stringify(v)} action={action} className="grid gap-5">
      <FormError message={state?.error} />
      {state?.values?.saved && <p role="status" className="border-l-4 border-black bg-[#c9f53b]/30 px-4 py-3 text-sm">Saved. Your website is updated.</p>}
      <div className="grid gap-1.5">
        <label htmlFor="f-about" className="text-sm font-semibold text-black/80">About your club</label>
        <textarea id="f-about" name="about" rows={4} maxLength={1000} defaultValue={v.about ?? club.about ?? ""} placeholder="Your story, where you play, who you are."
          className="border border-black/20 bg-[#f4f5ef] p-4 text-black placeholder:text-black/35 focus:border-black focus:outline-none" />
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="City or town" name="city" defaultValue={v.city ?? club.city ?? ""} />
        <Field label="Country" name="country" defaultValue={v.country ?? club.country ?? ""} />
        <Field label="Club colour" name="accent" type="color" defaultValue={v.accent ?? club.accent} className="[&_input]:p-1" />
      </div>
      <fieldset className="grid gap-3">
        <legend className="mb-1 text-sm font-semibold text-black/80">Website design</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {(Object.keys(SKINS) as SkinId[]).map((id) => (
            <label key={id} className="group relative cursor-pointer">
              <input type="radio" name="template" value={id} defaultChecked={asSkin(v.template ?? club.template) === id} className="peer sr-only" />
              <span className="block border-2 border-black/15 p-2 transition peer-checked:border-black peer-checked:bg-[#c9f53b]/30 peer-focus-visible:outline-2 peer-focus-visible:outline-[#00ff85] group-hover:border-black/40">
                <SkinThumb id={id} accent={v.accent ?? club.accent} />
                <span className="mk-h mt-2 block text-xl">{SKINS[id].label}</span>
                <span className="block text-xs text-black/55">{SKINS[id].blurb}</span>
              </span>
            </label>
          ))}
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
      {state?.values?.added && <div role="status" className="border-l-4 border-black bg-[#c9f53b]/30 px-4 py-3 text-sm">Added {state.values.added}.{state.values.invited && <> We emailed their invite to {state.values.invited}. Only an account with that email can accept it. If it doesn&apos;t arrive, send them this link:<input readOnly aria-label="Invite link" value={state.values.inviteUrl} className="mt-2 block w-full border border-black/20 bg-white px-2 py-1 font-mono text-xs" /></>}</div>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Player name" name="name" required defaultValue={v.name} />
        <div className="grid gap-1.5">
          <label htmlFor="f-position" className="text-sm font-semibold text-black/80">Position<span className="text-red-600"> *</span></label>
          <select id="f-position" name="position" required defaultValue={v.position ?? ""} className="h-12 border border-black/20 bg-[#f4f5ef] px-4 text-black focus:border-black focus:outline-none">
            <option value="" disabled>Choose</option><option value="GK">Goalkeeper</option><option value="DEF">Defender</option><option value="MID">Midfielder</option><option value="FWD">Forward</option>
          </select>
        </div>
        <Field label="Date of birth" name="dateOfBirth" type="date" required defaultValue={v.dateOfBirth} />
        <Field label="Shirt number" name="shirtNumber" type="number" min={0} max={99} defaultValue={v.shirtNumber} />
        <Field label="Player's email (we send them their invite)" name="inviteEmail" type="email" defaultValue={v.inviteEmail} />
      </div>
      <fieldset className="grid gap-3 border border-black/10 p-4">
        <legend className="px-1 text-sm font-semibold text-black/80">Identity document</legend>
        <p className="text-sm text-black/65">Stops the same player being registered twice. GSN keeps only a coded fingerprint and the last 4 characters, never the number.</p>
        <div className="grid gap-5 sm:grid-cols-3">
          <div className="grid gap-1.5">
            <label htmlFor="f-idType" className="text-sm font-semibold text-black/80">Document</label>
            <select id="f-idType" name="idType" defaultValue={v.idType ?? "national_id"} className="h-12 border border-black/20 bg-[#f4f5ef] px-4 text-black focus:border-black focus:outline-none">
              <option value="national_id">National ID</option><option value="passport">Passport</option>
            </select>
          </div>
          <Field label="Issued by (country)" name="idCountry" defaultValue={v.idCountry} maxLength={2} placeholder="ZM" />
          <Field label="Number" name="idNumber" defaultValue={v.idNumber} autoComplete="off" />
        </div>
      </fieldset>
      <label className="flex items-start gap-3 text-sm text-black/75">
        <input type="checkbox" name="guardianConsent" defaultChecked={v.guardianConsent === "on"} className="mt-1 size-4 accent-[#00ff85]" />
        <span>For players under 18: a parent or guardian has agreed to this player&apos;s profile being shown publicly. Without this, under-18 players stay hidden from the public.</span>
      </label>
      <Submit pendingText="Adding...">Add player</Submit>
    </form>
  );
}

function SkinThumb({ id, accent }: { id: SkinId; accent: string }) {
  const bar = <span className="block h-1.5 w-full" style={{ background: accent }} />;
  if (id === "stadium") return <span aria-hidden className="block h-24 bg-black p-1.5">{bar}<span className="mt-1 block h-10 bg-white/15" /><span className="mx-auto mt-1.5 block h-2 w-2/3 bg-white" /><span className="mt-1.5 flex gap-1"><i className="h-5 flex-1 bg-white/25" /><i className="h-5 flex-1 bg-white/25" /><i className="h-5 flex-1 bg-white/25" /></span></span>;
  if (id === "pitch") return <span aria-hidden className="block h-24 bg-white p-1.5"><span className="block h-3 rounded-sm bg-black" /><span className="mt-1.5 block h-11 rounded-lg bg-black/70" /><span className="mt-1.5 flex gap-1"><i className="h-5 flex-1 rounded bg-[#f4f5ef]" /><i className="h-5 flex-1 rounded" style={{ background: accent }} /><i className="h-5 flex-1 rounded bg-[#f4f5ef]" /></span></span>;
  if (id === "broadcast") return <span aria-hidden className="block h-24 p-1.5" style={{ background: "#0b2a5b" }}><span className="block h-2.5 bg-white" /><span className="mt-1.5 flex gap-1"><i className="h-14 flex-[2] bg-white/30" /><i className="flex h-14 flex-1 flex-col gap-1"><b className="flex-1 bg-white/30" /><b className="flex-1 bg-white/30" /></i><i className="h-14 flex-1 bg-white" /></span></span>;
  return <span aria-hidden className="block h-24 bg-white p-1.5"><span className="block h-1.5 bg-black" /><span className="mt-1 block h-10 bg-black/70" /><span className="-mt-2 mx-2 block h-3 bg-white shadow" style={{ borderTop: `2px solid ${accent}` }} /><span className="mt-1.5 flex gap-1"><i className="h-5 flex-1 bg-black/10" /><i className="h-5 flex-1 bg-black/10" /><i className="h-5 flex-1 bg-black/10" /></span></span>;
}
