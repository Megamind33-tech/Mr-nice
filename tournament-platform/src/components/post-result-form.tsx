"use client";
import Link from "next/link";
import { useActionState } from "react";
import { postResult } from "@/app/actions/match";
import type { FormState } from "@/app/actions/auth";
import { Field, FormError, Submit } from "@/components/form-bits";
import { VideoUploader } from "@/components/video-uploader";

type Opp = { id: string; name: string };
type P = { id: string; name: string; shirtNumber: number | null };

export function PostResultForm({ opponents, squad }: { opponents: Opp[]; squad: P[] }) {
  const [state, action] = useActionState<FormState, FormData>(postResult, undefined);
  const matchId = state?.values?.matchId;
  const v = state?.values ?? {};

  if (matchId) {
    return (
      <div className="grid gap-5">
        <p role="status" className="border-l-4 border-[#00ff85] bg-[#00ff85]/10 px-4 py-3">Result posted. Now add video evidence so your result and players can be verified.</p>
        <VideoUploader matchId={matchId} />
        <Link href={`/matches/${matchId}`} className="display w-fit border border-white/50 px-5 py-2.5 text-lg hover:border-[#00ff85] hover:text-[#00ff85]">View match page</Link>
      </div>
    );
  }

  return (
    <form key={JSON.stringify(v)} action={action} className="grid gap-5">
      <FormError message={state?.error} />
      <div className="grid gap-1.5">
        <label htmlFor="f-opp" className="text-sm font-semibold text-white/80">Opponent</label>
        <select id="f-opp" name="opponentClubId" defaultValue={v.opponentClubId ?? ""} className="h-12 border border-white/20 bg-[#17101c] px-4 text-white focus:border-[#00ff85] focus:outline-none">
          <option value="">Opponent is not registered here</option>
          {opponents.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        <p className="text-xs text-white/50">If your opponent is registered, they can confirm the result, which verifies it.</p>
      </div>
      <Field label="Opponent name (if not registered)" name="opponentName" defaultValue={v.opponentName} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Date played" name="playedOn" type="date" required defaultValue={v.playedOn} />
        <Field label="Competition or friendly" name="competition" placeholder="e.g. District Cup" defaultValue={v.competition} />
        <Field label="Goals for us" name="goalsFor" type="number" min={0} max={99} required defaultValue={v.goalsFor} />
        <Field label="Goals against us" name="goalsAgainst" type="number" min={0} max={99} required defaultValue={v.goalsAgainst} />
      </div>
      <Field label="Venue" name="venue" defaultValue={v.venue} />

      {squad.length > 0 && (
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-semibold text-white/80">Who scored and assisted</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {squad.map((p) => (
              <div key={p.id} className="flex items-center gap-2 bg-[#0d0710] p-2">
                <span className="min-w-0 flex-1 truncate text-sm">{p.shirtNumber != null ? `${p.shirtNumber}. ` : ""}{p.name}</span>
                <input aria-label={`Goals by ${p.name}`} name={`g_${p.id}`} type="number" min={0} max={20} placeholder="G" defaultValue={v[`g_${p.id}`]} className="h-9 w-14 border border-white/20 bg-[#17101c] px-2 text-center" />
                <input aria-label={`Assists by ${p.name}`} name={`a_${p.id}`} type="number" min={0} max={20} placeholder="A" defaultValue={v[`a_${p.id}`]} className="h-9 w-14 border border-white/20 bg-[#17101c] px-2 text-center" />
              </div>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset className="grid gap-3 border border-white/15 p-4">
        <legend className="px-2 text-sm font-semibold text-white/80">Video and players under 18</legend>
        <label className="flex items-start gap-3 text-sm text-white/80"><input type="checkbox" name="involvesMinors" defaultChecked={v.involvesMinors === "on"} className="mt-1 size-4 accent-[#00ff85]" /><span>Players under 18 appear in the footage.</span></label>
        <label className="flex items-start gap-3 text-sm text-white/80"><input type="checkbox" name="guardianConsentVideo" defaultChecked={v.guardianConsentVideo === "on"} className="mt-1 size-4 accent-[#00ff85]" /><span>I confirm parents or guardians have agreed to this footage being shown publicly. Without this, footage with under-18 players is visible only to our club.</span></label>
      </fieldset>
      <Submit pendingText="Posting...">Post result</Submit>
    </form>
  );
}
