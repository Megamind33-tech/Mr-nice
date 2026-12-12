import { INPUT } from "./forms";
import { btnGhost } from "./ui";

/** A GET form: season, optional status and a search box. Works without JavaScript. */
export function RegisterFilters({ seasons, season, q, status, statuses }: { seasons: { id: string; name: string }[]; season: string; q: string; status?: string; statuses?: [string, string][] }) {
  return (
    <form className="mb-4 flex flex-wrap items-end gap-2" role="search">
      <label className="grid gap-1 text-xs text-black/60">Season<select name="season" defaultValue={season} className={`${INPUT} w-36`}>{seasons.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      {statuses && <label className="grid gap-1 text-xs text-black/60">Status<select name="status" defaultValue={status ?? ""} className={`${INPUT} w-36`}>{[["", "All"] as [string, string], ...statuses].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>}
      <label className="grid min-w-0 flex-1 gap-1 text-xs text-black/60 sm:max-w-xs">Search<input name="q" type="search" defaultValue={q} placeholder="Name, club or number" className={INPUT} /></label>
      <button className={btnGhost}>Filter</button>
    </form>
  );
}
