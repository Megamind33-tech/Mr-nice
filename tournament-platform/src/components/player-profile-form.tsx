/* eslint-disable @next/next/no-img-element */
"use client";
import { useActionState, useState } from "react";
import { Field, FormError, Submit } from "@/components/form-bits";
import { ageFrom, AVAILABILITY_NOTE, FEET, GENDERS, LEVELS, POSITIONS, STATUSES } from "@/lib/player-onboarding-options";
import type { FormState } from "@/app/actions/auth";

export type ProfileInitial = {
  name?: string; dateOfBirth?: string; gender?: string; nationality?: string; locationCity?: string; locationCountry?: string; position?: string; altPositions?: string[];
  preferredFoot?: string; heightCm?: string; playingStatus?: string; playingLevel?: string; currentTeamName?: string; previousTeams?: { name: string; from?: number; to?: number }[];
  experienceYears?: string; achievements?: string; aspirations?: string; contactInApp?: boolean; contactEmail?: boolean; photoKey?: string | null; guardianName?: string; guardianEmail?: string;
};
const sel = "h-12 w-full border border-black/20 bg-[#f4f5ef] px-3 text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-black";
const ta = "w-full border border-black/20 bg-[#f4f5ef] px-4 py-3 text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-black";
const legend = "text-[11px] font-bold uppercase tracking-[.16em] text-black/55";

/** One form for joining as a player and for editing the profile afterwards. Mobile first: one column, large targets. */
export function PlayerProfileForm({ action, initial = {}, submitLabel, pending: pendingText, mode }: { action: (p: FormState, fd: FormData) => Promise<FormState>; initial?: ProfileInitial; submitLabel: string; pending: string; mode: "start" | "edit" }) {
  const [state, run] = useActionState<FormState, FormData>(action, undefined);
  const v = { ...initial, ...(state?.values ?? {}) } as Record<string, string | undefined> & ProfileInitial;
  const [dob, setDob] = useState(String(v.dateOfBirth ?? ""));
  const [photo, setPhoto] = useState<string | null>(initial.photoKey ?? null);
  const [photoErr, setPhotoErr] = useState("");
  const [status, setStatus] = useState(String(v.playingStatus ?? ""));
  const [teams, setTeams] = useState(initial.previousTeams?.length ? initial.previousTeams : [{ name: "" }]);
  const minor = dob.length === 10 && ageFrom(dob) < 18;
  const alts = new Set(initial.altPositions ?? []);
  async function upload(file?: File) {
    if (!file) return; setPhotoErr("");
    const r = await fetch("/api/images", { method: "POST", body: file }); const j = (await r.json()) as { key?: string; error?: string };
    if (!r.ok || !j.key) { setPhotoErr(j.error ?? "Upload failed. Try a smaller photo."); return; }
    setPhoto(j.key);
  }
  return (
    <form action={run} className="grid grid-cols-[minmax(0,1fr)] gap-8">
      <FormError message={state?.error} />
      <input type="hidden" name="photoKey" value={photo ?? ""} />
      <fieldset className="grid min-w-0 gap-5"><legend className={legend}>You</legend>
        <div className="flex items-center gap-4">
          <span className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-full border border-black/20 bg-[#f4f5ef] text-xs text-black/50">{photo ? <img src={`/media/${photo}`} alt="Your profile photo" className="size-full object-cover" /> : "No photo"}</span>
          <label className="grid min-w-0 flex-1 gap-1 text-sm font-semibold">Profile photograph<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(e.target.files?.[0])} className="w-full min-w-0 text-sm font-normal file:mr-3 file:h-10 file:border file:border-black/25 file:bg-white file:px-3" /><span className="text-xs font-normal text-black/55">A clear photo of your face. JPG, PNG or WebP.</span>{photoErr && <span role="alert" className="text-xs text-red-700">{photoErr}</span>}</label>
        </div>
        <Field label="Full name" name="name" required defaultValue={v.name} autoComplete="name" />
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="grid gap-1.5"><label htmlFor="f-dateOfBirth" className="text-sm font-semibold text-black/80">Date of birth <span className="text-red-600">*</span></label>
            <input id="f-dateOfBirth" name="dateOfBirth" type="date" required defaultValue={v.dateOfBirth} onChange={(e) => setDob(e.target.value)} className={sel} /></div>
          <div className="grid gap-1.5"><label htmlFor="f-gender" className="text-sm font-semibold text-black/80">Competition category</label>
            <select id="f-gender" name="gender" defaultValue={v.gender ?? ""} className={sel}><option value="">Choose (optional)</option>{Object.entries(GENDERS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        </div>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Nationality" name="nationality" defaultValue={v.nationality} />
          <Field label="Town or city" name="locationCity" required defaultValue={v.locationCity} autoComplete="address-level2" />
          <Field label="Country" name="locationCountry" required defaultValue={v.locationCountry} autoComplete="country-name" />
        </div>
        <p className="text-xs text-black/55">Only your town and country can ever be shown. Never your address.</p>
      </fieldset>

      {minor && mode === "start" && (
        <fieldset className="grid gap-4 border-l-4 border-black bg-[#c9f53b]/25 p-4"><legend className={legend}>You are under 18</legend>
          <p className="text-sm">A parent or guardian has to confirm your profile. We email them a link. Until they confirm, your profile is private and nobody can contact you.</p>
          <div className="grid gap-5 sm:grid-cols-2"><Field label="Guardian's full name" name="guardianName" required defaultValue={v.guardianName} /><Field label="Guardian's email" name="guardianEmail" type="email" required defaultValue={v.guardianEmail} /></div>
        </fieldset>)}

      <fieldset className="grid min-w-0 gap-5"><legend className={legend}>On the pitch</legend>
        <div className="grid gap-5 sm:grid-cols-3">
          <div className="grid gap-1.5"><label htmlFor="f-position" className="text-sm font-semibold text-black/80">Main position <span className="text-red-600">*</span></label>
            <select id="f-position" name="position" required defaultValue={v.position ?? ""} className={sel}><option value="">Choose</option>{POSITIONS.map((p) => <option key={p}>{p}</option>)}</select></div>
          <div className="grid gap-1.5"><label htmlFor="f-foot" className="text-sm font-semibold text-black/80">Preferred foot <span className="text-red-600">*</span></label>
            <select id="f-foot" name="preferredFoot" required defaultValue={v.preferredFoot ?? ""} className={sel}><option value="">Choose</option>{Object.entries(FEET).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <Field label="Height (cm)" name="heightCm" type="number" defaultValue={v.heightCm} min={100} max={230} />
        </div>
        <div><p className="text-sm font-semibold text-black/80">Other positions you can play</p>
          <div className="mt-2 flex flex-wrap gap-2">{POSITIONS.map((p) => <label key={p} className="flex h-11 items-center gap-2 border border-black/20 px-3 text-sm"><input type="checkbox" name="altPositions" value={p} defaultChecked={alts.has(p)} className="size-4 accent-black" />{p}</label>)}</div></div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="grid gap-1.5"><label htmlFor="f-status" className="text-sm font-semibold text-black/80">What describes you today? <span className="text-red-600">*</span></label>
            <select id="f-status" name="playingStatus" required value={status} onChange={(e) => setStatus(e.target.value)} className={sel}><option value="">Choose</option>{Object.entries(STATUSES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="grid gap-1.5"><label htmlFor="f-level" className="text-sm font-semibold text-black/80">Playing level <span className="text-red-600">*</span></label>
            <select id="f-level" name="playingLevel" required defaultValue={v.playingLevel ?? ""} className={sel}><option value="">Choose</option>{Object.entries(LEVELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        </div>
        {status && status !== "unattached" && <Field label="Your current team" name="currentTeamName" defaultValue={v.currentTeamName} hint="Shown as self-declared until a team confirms it. You do not need a team to join." />}
        <Field label="Years playing" name="experienceYears" type="number" defaultValue={v.experienceYears} min={0} max={50} />
      </fieldset>

      <fieldset className="grid min-w-0 gap-4"><legend className={legend}>Your football story</legend>
        <p className="text-sm font-semibold text-black/80">Previous teams</p>
        {teams.map((t, i) => (
          <div key={i} className="grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] items-end gap-2">
            <label className="grid min-w-0 gap-1 text-xs font-semibold">Team<input name="prevName" defaultValue={t.name} className="h-11 w-full min-w-0 border border-black/20 bg-[#f4f5ef] px-3 text-sm font-normal" /></label>
            <label className="grid min-w-0 gap-1 text-xs font-semibold">From<input name="prevFrom" type="number" defaultValue={t.from} className="h-11 w-full min-w-0 border border-black/20 bg-[#f4f5ef] px-2 text-sm font-normal" /></label>
            <label className="grid min-w-0 gap-1 text-xs font-semibold">To<input name="prevTo" type="number" defaultValue={t.to} className="h-11 w-full min-w-0 border border-black/20 bg-[#f4f5ef] px-2 text-sm font-normal" /></label>
            <button type="button" onClick={() => setTeams(teams.filter((_, j) => j !== i))} className="col-span-3 -mt-1 w-fit text-xs text-black/55 underline hover:text-black">Remove this team</button>
          </div>))}
        {teams.length < 8 && <button type="button" onClick={() => setTeams([...teams, { name: "" }])} className="h-11 w-fit border border-black/25 px-4 text-sm font-semibold hover:bg-black/5">Add a team</button>}
        <label className="grid gap-1.5 text-sm font-semibold">Achievements<textarea name="achievements" rows={3} maxLength={600} defaultValue={v.achievements} className={ta} placeholder="Titles, awards, selections, records" /></label>
        <label className="grid gap-1.5 text-sm font-semibold">Where do you want football to take you?<textarea name="aspirations" rows={2} maxLength={400} defaultValue={v.aspirations} className={ta} /></label>
        <p className="text-xs text-black/55">Everything you type here is shown as <b>player-submitted</b> until GSN or a team verifies it.</p>
      </fieldset>

      <fieldset className="grid min-w-0 gap-3"><legend className={legend}>How teams may reach you</legend>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="contactInApp" defaultChecked={initial.contactInApp ?? true} className="size-5 accent-black" />Through GSN messages and notifications</label>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="contactEmail" defaultChecked={initial.contactEmail ?? false} className="size-5 accent-black" />Also email me when a verified team writes</label>
        <p className="text-xs text-black/55">Your phone number and email are never shown to anyone.{AVAILABILITY_NOTE}</p>
      </fieldset>

      {mode === "start" && <p className="text-xs text-black/60">By creating your profile you accept the <a href="/terms" className="underline">terms</a> and the <a href="/privacy" className="underline">privacy policy</a>. Your game data, if a club ever measures it, is yours: you can see it, hide it, download it or erase it.</p>}
      {state?.values?.saved && <p role="status" className="border-l-4 border-black bg-[#c9f53b]/30 px-4 py-3 text-sm">Saved.</p>}
      <Submit pendingText={pendingText}>{submitLabel}</Submit>
    </form>
  );
}
