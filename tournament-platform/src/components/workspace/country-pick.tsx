/** "Paying from" choice. A GET form, so it works without JavaScript. */
export function CountryPick({ countries, value, hidden }: { countries: string[]; value: string; hidden?: Record<string, string> }) {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  return (
    <form className="flex flex-wrap items-end gap-2">
      {Object.entries(hidden ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <label className="grid gap-1 text-xs text-black/60">Paying from
        <select name="country" defaultValue={value} className="h-9 rounded-md border border-black/15 bg-white px-2 text-sm text-black">
          {countries.map((c) => <option key={c} value={c}>{names.of(c)}</option>)}<option value="">Another country</option></select></label>
      <button className="h-9 rounded-md border border-black/15 bg-white px-3 text-sm font-semibold hover:border-black/40">Show prices</button>
    </form>
  );
}
