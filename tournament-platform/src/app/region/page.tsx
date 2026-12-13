import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { SiteHeader } from "@/components/site-header";
import { setRegion } from "@/app/actions/region";
import { visitorRegion } from "@/lib/region";
import { COUNTRIES, fmtDate, type Region } from "@/lib/locale";
import { formatMoney } from "@/lib/billing/rules";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Country and region | ${BRAND.name}` };
const ORDER: Region[] = ["Africa", "Europe", "Americas", "Asia", "Middle East", "Oceania"];
const SOURCE = { chosen: "you chose it", network: "from your network", browser: "from your browser language", none: "not known: international settings" } as const;

export default function RegionPage({ searchParams }: PageProps<"/region">) {
  return <div className="min-h-screen bg-white text-black"><SiteHeader /><Suspense fallback={<p className="mx-auto max-w-3xl px-5 py-16 text-black/60">Loading...</p>}><Body searchParams={searchParams} /></Suspense></div>;
}

async function Body({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const back = typeof (await searchParams).back === "string" ? String((await searchParams).back) : "/";
  const r = await visitorRegion();
  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="mk-h text-4xl">Country and region</h1>
      <p className="mt-2 text-black/65">GSN is used around the world. Your country sets how dates and prices are shown, which ways to pay you see, and local celebrations on the site.</p>
      <section className="mt-6 rounded-2xl bg-[#f4f5ef] p-5" aria-label="Current setting">
        <p className="font-semibold">{r.country ? r.name : "International"} <span className="font-normal text-black/60">({SOURCE[r.source]})</span></p>
        <p className="mt-1 text-sm text-black/65">Dates look like {fmtDate(new Date(), r.locale)}. Prices default to {r.currency}, for example {formatMoney(2500, r.currency)}. Clubs still set their own currency.</p>
      </section>
      <form action={setRegion} className="mt-6 grid gap-3 sm:grid-cols-[1fr_auto]">
        <input type="hidden" name="back" value={back} />
        <label className="grid gap-1.5 text-sm font-semibold">Country
          <select name="country" defaultValue={r.source === "chosen" ? r.country : "AUTO"} className="h-11 rounded-md border border-black/20 px-3 font-normal">
            <option value="AUTO">Detect automatically</option>
            {ORDER.map((g) => <optgroup key={g} label={g}>{COUNTRIES.filter((c) => c.region === g).sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</optgroup>)}
          </select></label>
        <button className="h-11 self-end rounded-md bg-[#14160f] px-5 text-sm font-semibold text-white">Save country</button>
      </form>
      <p className="mt-4 text-xs text-black/50">Not listed? Choose &ldquo;Detect automatically&rdquo;: GSN uses international settings (English, US dollars) where it doesn&apos;t know your country. GSN&apos;s pages are in English for now.</p>
    </main>
  );
}
