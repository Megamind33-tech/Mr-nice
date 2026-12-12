"use client";
import type { FormState } from "@/app/actions/auth";
import { PERIODS, PLACEMENTS, PLAYER_PLACEMENTS, type Placement } from "@/lib/sponsor";
import { WsArea, WsField, WsForm, WsSelect } from "./forms";

const CURRENCIES = ["USD", "EUR", "GBP", "ZMW", "ZAR", "KES", "NGN", "GHS", "UGX", "TZS", "MWK", "BWP"];
type Pkg = { title: string; placements: string[]; description: string; priceMinor: number | null; currency: string; period: string; slots: number };

export function PackageForm({ action, kind, currency, pkg }: { action: (p: FormState, fd: FormData) => Promise<FormState>; kind: "club" | "player"; currency: string; pkg?: Pkg }) {
  const allowed = (Object.keys(PLACEMENTS) as Placement[]).filter((p) => kind === "club" || PLAYER_PLACEMENTS.includes(p));
  const cur = pkg?.currency ?? currency;
  const currencies = CURRENCIES.includes(cur) ? CURRENCIES : [cur, ...CURRENCIES];
  return (
    <WsForm action={action} submit={pkg ? "Save package" : "Publish package"}>
      <WsField label="Package name" name="title" required maxLength={80} defaultValue={pkg?.title} placeholder={kind === "club" ? "e.g. Shirt front partner, 2027 season" : "e.g. Social partner, three posts a month"} />
      <fieldset className="grid gap-2">
        <legend className="mb-1.5 text-[13px] font-medium text-black/75">What the sponsor gets <span className="text-red-600">*</span></legend>
        <div className="flex flex-wrap gap-2">{allowed.map((p) => (
          <label key={p} className="cursor-pointer rounded-full px-3 py-1.5 text-sm ring-1 ring-black/15 has-[:checked]:bg-[#14160f] has-[:checked]:text-white has-[:checked]:ring-[#14160f] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#7aa300]">
            <input type="checkbox" name="placements" value={p} defaultChecked={pkg?.placements.includes(p)} className="sr-only" />{PLACEMENTS[p]}</label>))}</div>
      </fieldset>
      <WsArea label="Description" name="description" required rows={4} maxLength={1500} defaultValue={pkg?.description} hint="Where the logo appears, how many people see it, what you post and how often." />
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem_10rem]">
        <WsField label="Price" name="price" inputMode="decimal" placeholder="Leave empty for price on request" defaultValue={pkg?.priceMinor ? String(pkg.priceMinor / 100) : ""} />
        <WsSelect label="Currency" name="currency" options={currencies.map((c) => [c, c])} defaultValue={cur} />
        <WsSelect label="Price is" name="period" options={Object.entries(PERIODS)} defaultValue={pkg?.period ?? "season"} />
      </div>
      <WsField label="How many sponsors can take it" name="slots" type="number" min={1} max={50} required defaultValue={pkg?.slots ?? 1} className="sm:max-w-48" />
    </WsForm>
  );
}
