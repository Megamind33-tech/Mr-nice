"use client";
import { useActionState, useTransition } from "react";
import { enterTournament, recordResult } from "@/app/actions/tournament";

export function EnterButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState(async () => enterTournament(id), undefined);
  const [, start] = useTransition();
  return (
    <form onSubmit={(e) => { e.preventDefault(); start(() => action()); }} className="grid gap-2">
      <button disabled={pending || !!state?.values?.entered} className="mk-h h-14 bg-[#c9f53b] px-8 text-2xl text-black hover:bg-black hover:text-white disabled:opacity-60">{state?.values?.entered ? "Entered" : pending ? "Entering..." : "Enter my club"}</button>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
    </form>
  );
}

export function ResultForm({ matchId, knockout, home, away, home0, away0 }: { matchId: string; knockout: boolean; home: { id: string; name: string }; away: { id: string; name: string }; home0?: number | null; away0?: number | null }) {
  const [state, action, pending] = useActionState(recordResult.bind(null, matchId), undefined);
  const [, start] = useTransition();
  const n = "h-9 w-14 border border-black/25 bg-white px-2 text-center";
  return (
    <form className="mt-2 flex flex-wrap items-center gap-2 text-sm" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); start(() => action(fd)); }}>
      <label className="sr-only" htmlFor={`h-${matchId}`}>{home.name} goals</label><input id={`h-${matchId}`} name="hg" type="number" min={0} defaultValue={home0 ?? ""} required className={n} />
      <span>-</span>
      <label className="sr-only" htmlFor={`a-${matchId}`}>{away.name} goals</label><input id={`a-${matchId}`} name="ag" type="number" min={0} defaultValue={away0 ?? ""} required className={n} />
      {knockout && <select name="pen" defaultValue="" aria-label="Penalty winner if level" className="h-9 border border-black/25 bg-white px-2"><option value="">Pens winner (if level)</option><option value={home.id}>{home.name}</option><option value={away.id}>{away.name}</option></select>}
      <button disabled={pending} className="mk-h h-9 bg-[#c9f53b] px-4 text-black disabled:opacity-60">{pending ? "..." : home0 == null ? "Save result" : "Update"}</button>
      {state?.error && <span role="alert" className="basis-full text-red-600">{state.error}</span>}
    </form>
  );
}
