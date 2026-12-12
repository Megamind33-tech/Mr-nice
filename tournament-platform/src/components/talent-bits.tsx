/** Shared pieces for player search (agency workspace and the public transfer market). */
import Link from "next/link";
import { Star } from "lucide-react";
import { toggleAgencyShortlist } from "@/app/actions/talent";
import { ActButton } from "@/components/workspace/forms";
import { Avatar, btnGhost, btnPrimary, Empty } from "@/components/workspace/ui";
import { INPUT } from "@/components/workspace/forms";

export const POSITIONS: [string, string][] = [["", "Any position"], ["GK", "Goalkeeper"], ["DEF", "Defender"], ["MID", "Midfielder"], ["FWD", "Forward"]];
const POS: Record<string, string> = { GK: "Goalkeeper", DEF: "Defender", MID: "Midfielder", FWD: "Forward" };

type F = { q?: string; position?: string; country?: string; maxAge?: number; minAge?: number; open?: boolean };

export function PlayerFilters({ f, showOpen = true }: { f: F; showOpen?: boolean }) {
  return (
    <form method="get" className="mb-4 grid gap-2 rounded-lg border border-black/10 bg-white p-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_90px_90px_auto_auto] lg:items-end" role="search">
      <label className="grid gap-1 text-xs font-medium text-black/60">Name or club<input name="q" defaultValue={f.q} className={INPUT} /></label>
      <label className="grid gap-1 text-xs font-medium text-black/60">Position<select name="position" defaultValue={f.position ?? ""} className={INPUT}>{POSITIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label className="grid gap-1 text-xs font-medium text-black/60">Country<input name="country" defaultValue={f.country} className={INPUT} /></label>
      <label className="grid gap-1 text-xs font-medium text-black/60">Min age<input name="minAge" type="number" min={13} max={45} defaultValue={f.minAge ?? ""} className={INPUT} /></label>
      <label className="grid gap-1 text-xs font-medium text-black/60">Max age<input name="maxAge" type="number" min={13} max={45} defaultValue={f.maxAge ?? ""} className={INPUT} /></label>
      {showOpen ? <label className="flex h-10 items-center gap-2 text-sm"><input type="checkbox" name="open" value="1" defaultChecked={f.open} />Open to offers</label> : <input type="hidden" name="open" value="1" />}
      <button type="submit" className={btnPrimary}>Search</button>
    </form>
  );
}

type Row = { id: string; name: string; position: string; age: number; photoKey: string | null; openToOffers: boolean; clubName: string; country: string | null; goals: number; assists: number; apps: number; followers: number; agency: string | null };

export function PlayerTable({ rows, href, saved, slug }: { rows: Row[]; href: (id: string) => string; saved?: Set<string>; slug?: string }) {
  if (!rows.length) return <Empty title="No players match" body="Try fewer filters, or a wider age range." />;
  return (
    <div className="overflow-x-auto rounded-lg border border-black/10 bg-white">
      <table className="w-full text-sm">
        <caption className="sr-only">Players</caption>
        <thead className="border-b border-black/10 text-left text-xs text-black/55"><tr>
          <th className="px-3 py-2.5 font-medium">Player</th><th className="px-3 font-medium">Age</th><th className="px-3 font-medium">Club</th>
          <th className="px-3 text-right font-medium">Apps</th><th className="px-3 text-right font-medium">Goals</th><th className="px-3 text-right font-medium">Assists</th><th className="px-3 text-right font-medium">Followers</th>
          <th className="px-3 font-medium">Status</th>{slug && <th className="px-3"><span className="sr-only">Shortlist</span></th>}</tr></thead>
        <tbody className="divide-y divide-black/5">{rows.map((p) => (
          <tr key={p.id} className="hover:bg-black/[0.02]">
            <td className="px-3 py-2"><Link href={href(p.id)} className="flex items-center gap-2.5 font-semibold hover:underline"><Avatar name={p.name} src={p.photoKey ? `/media/${p.photoKey}` : null} round /><span><span className="block">{p.name}</span><span className="block text-xs font-normal text-black/55">{POS[p.position] ?? p.position}</span></span></Link></td>
            <td className="px-3 tabular-nums">{p.age}</td>
            <td className="px-3"><span className="block">{p.clubName}</span>{p.country && <span className="block text-xs text-black/50">{p.country}</span>}</td>
            <td className="px-3 text-right tabular-nums">{p.apps}</td><td className="px-3 text-right tabular-nums">{p.goals}</td><td className="px-3 text-right tabular-nums">{p.assists}</td><td className="px-3 text-right tabular-nums">{p.followers}</td>
            <td className="px-3 text-xs">{p.openToOffers && <span className="mr-1 inline-block rounded-full bg-[#c9f53b] px-2 py-0.5 font-semibold">Open to offers</span>}{p.agency && <span className="block text-black/55">Agent: {p.agency}</span>}</td>
            {slug && <td className="px-3"><ActButton act={toggleAgencyShortlist.bind(null, slug, p.id)} className={btnGhost}>
              <Star className={`size-4 ${saved?.has(p.id) ? "fill-current" : ""}`} /><span className="sr-only">{saved?.has(p.id) ? `Remove ${p.name} from shortlist` : `Add ${p.name} to shortlist`}</span></ActButton></td>}
          </tr>))}</tbody>
      </table>
    </div>
  );
}

import { PRICE_UNITS } from "@/lib/talent";
import { formatMoney } from "@/lib/billing/rules";

export function listingPrice(l: { priceMinor: number | null; currency: string; priceUnit: string }) {
  if (l.priceMinor == null) return "Price on request";
  const u = PRICE_UNITS[l.priceUnit as keyof typeof PRICE_UNITS];
  return `${formatMoney(l.priceMinor, l.currency)}${u ? ` ${u}` : ""}`;
}
