"use client";

import { useActionState, useTransition } from "react";
import type { FormState } from "@/app/actions/auth";

type P = { id: string; name: string; shirtNumber: number | null };
const label = (p: P) => `${p.shirtNumber != null ? `${p.shirtNumber}. ` : ""}${p.name}`;

/**
 * One team's controls on the match console: who, (optionally) the minute, then the button for what happened.
 * Built for a phone at the side of the pitch: large targets, nothing to type unless the official wants to.
 */
export function EventPad({ action, side, team, accent, squad, opponents }: {
  action: (p: FormState, fd: FormData) => Promise<FormState>; side: "home" | "away"; team: string; accent: string; squad: P[]; opponents: P[];
}) {
  const [state, dispatch, pending] = useActionState(action, undefined);
  const [, start] = useTransition();
  const ok = state?.values?.saved;
  const id = (k: string) => `${side}-${k}`;
  return (
    <form key={ok ?? "pad"} aria-label={`${team} events`} className="grid gap-3 rounded-lg bg-white p-4 ring-1 ring-black/10"
      onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter); start(() => dispatch(fd)); }}>
      <input type="hidden" name="side" value={side} />
      <h2 className="flex items-center gap-2 font-[family-name:var(--font-display)] text-2xl font-bold"><span aria-hidden className="h-6 w-1.5 rounded-full" style={{ background: accent }} />{team}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm" htmlFor={id("p")}><span className="text-black/65">Player</span>
          <select id={id("p")} name="playerId" className="h-11 rounded-md border border-black/20 bg-white px-2">
            <option value="">Not named</option>
            <optgroup label={team}>{squad.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}</optgroup>
            <optgroup label="Opponent (own goal only)">{opponents.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}</optgroup>
          </select></label>
        <label className="grid gap-1 text-sm" htmlFor={id("a")}><span className="text-black/65">Assist (goals)</span>
          <select id={id("a")} name="assistPlayerId" className="h-11 rounded-md border border-black/20 bg-white px-2">
            <option value="">None</option>{squad.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}
          </select></label>
      </div>
      <label className="grid gap-1 text-sm" htmlFor={id("m")}><span className="text-black/65">Minute <span className="text-black/45">(leave empty to use the clock)</span></span>
        <input id={id("m")} name="minute" inputMode="numeric" placeholder="34 or 45+2" className="h-11 w-40 rounded-md border border-black/20 px-3" /></label>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button name="kind" value="goal" disabled={pending} className="h-14 rounded-md bg-[#14160f] font-[family-name:var(--font-display)] text-xl font-bold text-white disabled:opacity-50">Goal</button>
        <button name="kind" value="own_goal" disabled={pending} className="h-14 rounded-md bg-white font-semibold ring-1 ring-black/20 disabled:opacity-50">Own goal for {team.split(" ")[0]}</button>
        <button name="kind" value="yellow" disabled={pending} className="h-14 rounded-md bg-[#f5d90a] font-semibold text-black disabled:opacity-50">Yellow card</button>
        <button name="kind" value="red" disabled={pending} className="h-14 rounded-md bg-red-600 font-semibold text-white disabled:opacity-50">Red card</button>
      </div>
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      {ok && <p role="status" className="text-sm text-black/60">Logged.</p>}
    </form>
  );
}
