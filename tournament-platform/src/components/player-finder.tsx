import Link from "next/link";
import { AVAILABILITY, LEVELS, POSITIONS, ageFrom } from "@/lib/player-onboarding-options";

type Row = { id: string; name: string; code: string | null; position: string; level: string | null; city: string | null; country: string | null; availability: string; dob: string };
const field = "h-11 w-full min-w-0 rounded-md border border-black/15 bg-white px-3 text-sm";

export function FinderForm({ action, v }: { action: string; v: { q?: string; position?: string; level?: string; place?: string } }) {
  return (
    <form action={action} className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <label className="grid gap-1 text-sm">Name<input name="q" defaultValue={v.q} className={field} /></label>
      <label className="grid gap-1 text-sm">Place<input name="place" defaultValue={v.place} className={field} placeholder="City or country" /></label>
      <label className="grid gap-1 text-sm">Position<select name="position" defaultValue={v.position} className={field}><option value="">Any</option>{POSITIONS.map((x) => <option key={x}>{x}</option>)}</select></label>
      <label className="grid gap-1 text-sm">Level<select name="level" defaultValue={v.level} className={field}><option value="">Any</option>{Object.entries(LEVELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <div className="flex items-end"><button className="h-11 w-full rounded-md bg-[#14160f] px-4 text-sm font-semibold text-white" type="submit">Search</button></div>
    </form>
  );
}

/** Adults who chose to be found. Shows no contact details and no date of birth. */
export function FinderList({ rows, approach }: { rows: Row[]; approach?: boolean }) {
  if (!rows.length) return <p className="text-sm text-black/60">Nobody matches right now. Players choose whether to be found, so this list only shows people who said yes.</p>;
  return (
    <ul className="grid min-w-0 gap-3">{rows.map((r) => (
      <li key={r.id} className="min-w-0 rounded-lg border border-black/10 bg-white p-4">
        <p className="break-words font-semibold">{r.name} <span className="text-xs font-normal text-black/50">{r.code}</span></p>
        <p className="text-sm text-black/70">{r.position} · age {ageFrom(r.dob)} · {[r.city, r.country].filter(Boolean).join(", ") || "location not given"}{r.level ? ` · ${LEVELS[r.level as keyof typeof LEVELS] ?? r.level}` : ""}</p>
        <p className="mt-1 inline-block bg-[#c9f53b]/60 px-2 py-0.5 text-xs font-semibold">{AVAILABILITY[r.availability as keyof typeof AVAILABILITY] ?? r.availability}</p>
        <div className="mt-2 flex gap-4 text-sm">{r.code && <Link className="underline" href={`/p/${r.code}`}>Portfolio</Link>}{approach && <Link className="underline" href={`/players/${r.id}`}>Approach this player</Link>}</div>
      </li>))}</ul>
  );
}
