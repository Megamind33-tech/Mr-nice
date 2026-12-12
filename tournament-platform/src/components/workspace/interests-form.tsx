"use client";
import { saveInterests } from "@/app/actions/sponsorship";
import { OBJECTIVES, PLACEMENTS } from "@/lib/sponsor";
import { WsField, WsForm, WsSelect } from "./forms";

const CURRENCIES = ["USD", "EUR", "GBP", "ZMW", "ZAR", "KES", "NGN", "GHS", "UGX", "TZS", "MWK", "BWP"];
const pill = "cursor-pointer rounded-full px-3 py-1.5 text-sm ring-1 ring-black/15 has-[:checked]:bg-[#14160f] has-[:checked]:text-white has-[:checked]:ring-[#14160f] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#7aa300]";
type B = { budgetMinMinor: number | null; budgetMaxMinor: number | null; budgetCurrency: string | null; targetCountries: string[]; wantedPlacements: string[]; objectives: string[]; openToApplications: boolean };

/** What the brand looks for. Clubs and players see it in Find sponsors, and it decides which brands show as a fit. */
export function InterestsForm({ slug, brand: b }: { slug: string; brand: B }) {
  return (
    <WsForm action={saveInterests.bind(null, slug)} submit="Save what you look for">
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="openToApplications" defaultChecked={b.openToApplications} className="mt-0.5 size-4 accent-[#14160f]" />
        <span><span className="font-medium">Take applications</span><span className="block text-black/55">Clubs and adult players can find your brand and apply. Turn off to only send offers yourself.</span></span>
      </label>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_8rem]">
        <WsField label="Budget per deal, from" name="budgetMin" inputMode="decimal" placeholder="500" defaultValue={b.budgetMinMinor ? String(b.budgetMinMinor / 100) : ""} />
        <WsField label="To" name="budgetMax" inputMode="decimal" placeholder="10000" defaultValue={b.budgetMaxMinor ? String(b.budgetMaxMinor / 100) : ""} />
        <WsSelect label="Currency" name="budgetCurrency" options={[["", "-"], ...CURRENCIES.map((c): [string, string] => [c, c])]} defaultValue={b.budgetCurrency ?? ""} />
      </div>
      <WsField label="Countries" name="targetCountries" defaultValue={b.targetCountries.join(", ")} placeholder="Zambia, Malawi" hint="Separate with commas. Leave empty for anywhere." />
      <fieldset><legend className="mb-1.5 text-[13px] font-medium text-black/75">Placements you want</legend>
        <div className="flex flex-wrap gap-2">{Object.entries(PLACEMENTS).map(([k, v]) => <label key={k} className={pill}><input type="checkbox" name="wantedPlacements" value={k} defaultChecked={b.wantedPlacements.includes(k)} className="sr-only" />{v}</label>)}</div>
      </fieldset>
      <fieldset><legend className="mb-1.5 text-[13px] font-medium text-black/75">Goals</legend>
        <div className="flex flex-wrap gap-2">{Object.entries(OBJECTIVES).map(([k, v]) => <label key={k} className={pill}><input type="checkbox" name="objectives" value={k} defaultChecked={b.objectives.includes(k)} className="sr-only" />{v}</label>)}</div>
      </fieldset>
    </WsForm>
  );
}
