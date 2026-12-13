"use client";

import Link from "next/link";
import { useActionState } from "react";
import { searchByDocument } from "@/app/actions/identity";
import type { FormState } from "@/app/actions/auth";

type Found = { id: string | null; shown: boolean; name: string | null; position: string | null; club: string | null; clubSlug: string | null; freeAgent: boolean; agency: string | null; hasAccount: boolean; last4: string | null };
const POS: Record<string, string> = { GK: "Goalkeeper", DEF: "Defender", MID: "Midfielder", FWD: "Forward" };
const input = "h-10 rounded-md border border-black/15 bg-white px-3 text-sm focus:border-black focus:outline-none";

export function IdSearch() {
  const [state, action, pending] = useActionState<FormState, FormData>(searchByDocument, undefined);
  const searched = Boolean(state?.values?.searched);
  const r: Found | null = searched ? JSON.parse(state!.values!.result ?? "null") : null;
  return (
    <div className="grid gap-5">
      <form action={action} className="grid gap-3 rounded-lg bg-white p-5 ring-1 ring-black/10 sm:grid-cols-[auto_6rem_minmax(0,1fr)_auto] sm:items-end">
        <div className="grid gap-1.5"><label htmlFor="s-type" className="text-[13px] font-medium text-black/75">Document</label>
          <select id="s-type" name="idType" className={input}><option value="national_id">National ID</option><option value="passport">Passport</option></select></div>
        <div className="grid gap-1.5"><label htmlFor="s-country" className="text-[13px] font-medium text-black/75">Country</label>
          <input id="s-country" name="idCountry" required maxLength={2} placeholder="ZM" defaultValue={state?.values?.idCountry} className={input} /></div>
        <div className="grid gap-1.5"><label htmlFor="s-number" className="text-[13px] font-medium text-black/75">Number</label>
          <input id="s-number" name="idNumber" required autoComplete="off" className={input} /></div>
        <button disabled={pending} className="h-10 rounded-md bg-[#14160f] px-4 text-sm font-semibold text-white hover:bg-black disabled:opacity-60">{pending ? "Searching..." : "Search"}</button>
      </form>
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <div aria-live="polite">
        {searched && !r && <p className="rounded-lg bg-white p-5 text-sm ring-1 ring-black/10">No player on GSN has this document. You can register them: a club from Squad, an agent from Clients.</p>}
        {r && !r.shown && <p className="rounded-lg bg-white p-5 text-sm ring-1 ring-black/10">A player with this document is already on GSN. Their details are private (for example, a player under 18). Do not register them again.</p>}
        {r?.shown && (
          <div className="rounded-lg bg-white p-5 ring-1 ring-black/10">
            <p className="text-lg font-semibold">{r.name}</p>
            <p className="text-sm text-black/65">{POS[r.position ?? ""] ?? r.position} · {r.club ?? (r.freeAgent ? `Free agent${r.agency ? `, added by ${r.agency}` : ""}` : "")} · document ending {r.last4} · {r.hasAccount ? "runs their own account" : "has not set up their account yet"}</p>
            {r.club && r.id && <p className="mt-3 text-sm"><Link href={`/players/${r.id}`} className="font-semibold underline">Open their profile</Link>{r.clubSlug && <> · <Link href={`/clubs/${r.clubSlug}`} className="underline">{r.club}</Link></>}</p>}
          </div>)}
      </div>
    </div>
  );
}
