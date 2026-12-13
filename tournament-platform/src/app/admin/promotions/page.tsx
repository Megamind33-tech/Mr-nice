import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { desc } from "drizzle-orm";
import { deletePromotion, savePromotion } from "@/app/actions/promotions";
import { ActButton, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { Empty, Panel } from "@/components/workspace/ui";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { COUNTRIES, THEMES, isTheme, pickPromo, type Promo } from "@/lib/locale";

export const metadata: Metadata = { title: "Promotions | Admin", robots: { index: false } };

export default function AdminPromotions({ searchParams }: PageProps<"/admin/promotions">) {
  return <Suspense fallback={<p className="py-16 text-black/60">Loading...</p>}><Body searchParams={searchParams} /></Suspense>;
}

type P = typeof S.sitePromotions.$inferSelect;
function Fields({ p }: { p?: P }) {
  return <>
    <div className="grid gap-3 sm:grid-cols-3">
      <WsSelect label="Theme" name="theme" defaultValue={p?.theme ?? "custom"} options={Object.entries(THEMES).map(([k, t]) => [k, t.label])} />
      <WsField label="Headline" name="headline" required defaultValue={p?.headline} maxLength={120} className="sm:col-span-2" hint="May use {{country}} and, for national days, {{national_day}}." />
      <WsField label="Line under it" name="body" defaultValue={p?.body ?? ""} maxLength={240} className="sm:col-span-3" />
      <WsField label="Button label" name="ctaLabel" defaultValue={p?.ctaLabel ?? ""} maxLength={40} />
      <WsField label="Button link" name="ctaHref" defaultValue={p?.ctaHref ?? ""} placeholder="/videos" hint="A page on GSN." />
      <WsField label="Priority" name="priority" inputMode="numeric" defaultValue={String(p?.priority ?? 0)} hint="Higher wins when two overlap." />
      <WsField label="Starts" name="startsOn" type="date" defaultValue={p?.startsOn} hint="Not used for national days." />
      <WsField label="Ends" name="endsOn" type="date" defaultValue={p?.endsOn} />
      <div className="grid content-end gap-2 pb-1 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="yearly" defaultChecked={p?.yearly ?? true} className="accent-black" />Repeat every year</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={p?.active ?? true} className="accent-black" />Switched on</label>
      </div>
      <WsField label="Only these countries" name="countries" defaultValue={p?.countries.join(", ")} placeholder="Empty: worldwide" hint="Two-letter codes, e.g. US, BR, KE." />
      <WsField label="Not in these countries" name="excludeCountries" defaultValue={p?.excludeCountries.join(", ")} placeholder="e.g. SA" className="sm:col-span-2" />
    </div>
  </>;
}

async function Body({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  if (!(await requireAdmin())) return null;
  const as = String((await searchParams).as ?? "").toUpperCase();
  const rows = await (await getDb()).select().from(S.sitePromotions).orderBy(desc(S.sitePromotions.priority), S.sitePromotions.startsOn);
  const preview = /^[A-Z]{2}$/.test(as) ? pickPromo(rows as Promo[], new Date(), as) : null;
  return (
    <div className="grid gap-6">
      <div><h1 className="mk-h text-5xl">Promotions</h1><p className="mt-2 max-w-3xl text-black/60">Seasonal and national banners shown across the website and the app, with their own colours. Target or exclude countries; a national-day promotion appears for each country on its own day. Only one promotion shows at a time: the highest priority.</p></div>

      <Panel title="Preview by country">
        <form className="flex flex-wrap items-end gap-3 text-sm"><label className="grid gap-1.5 font-semibold">Country
          <select name="as" defaultValue={as} className="h-10 rounded-md border border-black/15 px-3 font-normal">{COUNTRIES.slice().sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
          <button className="h-10 rounded-md border border-black/15 px-4 font-semibold">Show what they see today</button></form>
        {as && <p className="mt-3 text-sm">{preview ? <>Visitors in {as} see: <b>{preview.headline}</b> ({isTheme(preview.theme) ? THEMES[preview.theme].label : preview.theme}).</> : `Visitors in ${as} see no promotion today.`}</p>}
      </Panel>

      <Panel title="All promotions" pad={false}>
        {!rows.length ? <div className="p-4"><Empty title="No promotions" /></div> : <ul className="divide-y divide-black/5">{rows.map((p) => {
          const t = isTheme(p.theme) ? THEMES[p.theme] : THEMES.custom;
          return (
            <li key={p.id} className="px-4 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-3">
                <span aria-hidden className="size-4 rounded-full ring-2" style={{ background: t.bg, boxShadow: `0 0 0 2px ${t.accent}` }} />
                <span className="min-w-0 flex-1"><b>{p.headline}</b><span className="block text-xs text-black/55">{t.label} · {p.theme === "national_day" ? "each country's national day" : `${p.yearly ? `every year ${p.startsOn.slice(5)} to ${p.endsOn.slice(5)}` : `${p.startsOn} to ${p.endsOn}`}`} · {p.countries.length ? p.countries.join(", ") : "worldwide"}{p.excludeCountries.length ? ` except ${p.excludeCountries.join(", ")}` : ""} · priority {p.priority}{p.active ? "" : " · off"}</span></span>
                <ActButton act={deletePromotion.bind(null, p.id)} confirm={`Delete "${p.headline}"?`}>Delete</ActButton>
              </div>
              <details className="mt-2"><summary className="cursor-pointer text-xs font-semibold">Edit</summary>
                <div className="mt-3"><WsForm action={savePromotion.bind(null, p.id)} submit="Save promotion" saved="Saved."><Fields p={p} /></WsForm></div></details>
            </li>);
        })}</ul>}
      </Panel>

      <Panel title="New promotion">
        <WsForm action={savePromotion.bind(null, null)} submit="Create promotion" saved="Promotion created."><Fields /></WsForm>
      </Panel>
    </div>
  );
}
