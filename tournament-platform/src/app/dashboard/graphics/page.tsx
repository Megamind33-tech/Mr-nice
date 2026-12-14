import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { createGraphic } from "@/app/actions/graphics";
import { Empty, PageHead, Panel, btnLime } from "@/components/workspace/ui";
import { requireSeat } from "@/lib/guard";
import { clubGraphics } from "@/lib/graphics/data";
import { FORMATS, TEMPLATES, formatById, normalizeSpec } from "@/lib/graphics/spec";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Graphics studio | ${BRAND.name}` };

/** The graphics studio: the club's saved graphics, and a gallery of templates to start from. */
export default async function Graphics() {
  await connection();
  const { club } = await requireSeat("media");
  const mine = await clubGraphics(club.id);
  const accent = club.accent?.replace("#", "") ?? "";
  const groups = (["Players", "Match day", "Club"] as const).map((c) => [c, TEMPLATES.filter((t) => t.category === c)] as const);
  return (
    <>
      <PageHead title="Graphics studio" sub="Posters for signings, match days, results and champions, made from your own photos. Pick a template, drop in a player, and change the text, colours and lighting. Download the picture or post it straight to your website." />
      <div className="grid gap-6">
        <Panel title={`Your graphics (${mine.length})`}>
          {!mine.length ? <Empty title="Nothing made yet" body="Pick a template below. It starts in your club's colours." /> : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{mine.map((g) => {
              const s = normalizeSpec(g.spec);
              return (
                <li key={g.id}>
                  <Link href={`/dashboard/graphics/${g.id}`} className="group block">
                    <span className="block overflow-hidden rounded-md bg-black ring-1 ring-black/10 transition group-hover:ring-black/40" style={{ aspectRatio: `${formatById(s.format).w} / ${formatById(s.format).h}` }}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- server-rendered artwork */}
                      <img src={`/dashboard/graphics/${g.id}/download?w=360&v=${+g.updatedAt}`} alt={g.name} loading="lazy" className="block size-full object-cover" />
                    </span>
                    <span className="mt-1.5 block truncate text-sm font-semibold">{g.name}</span>
                    <span className="block text-xs text-black/55">{g.postId ? "On your website" : "Not posted"}</span>
                  </Link>
                </li>);
            })}</ul>)}
        </Panel>
        {groups.map(([cat, list]) => (
          <Panel key={cat} title={`Start with a template: ${cat.toLowerCase()}`}>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">{list.map((t) => (
              <li key={t.id}>
                <form action={createGraphic} className="grid gap-2">
                  <input type="hidden" name="template" value={t.id} />
                  <span className="block overflow-hidden rounded-md bg-black ring-1 ring-black/10" style={{ aspectRatio: "4 / 5" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- server-rendered artwork */}
                    <img src={`/graphic-art/template/${t.id}?w=360${accent ? `&c=${accent}` : ""}`} alt={`${t.name} template`} loading="lazy" className="block size-full object-cover" />
                  </span>
                  <span className="text-sm font-semibold">{t.name}</span>
                  <div className="flex gap-2">
                    <label className="sr-only" htmlFor={`f-${t.id}`}>Size for {t.name}</label>
                    <select id={`f-${t.id}`} name="format" defaultValue="post" className="h-9 min-w-0 flex-1 rounded-md border border-black/15 bg-white px-2 text-sm">{FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
                    <button className={btnLime}>Use</button>
                  </div>
                </form>
              </li>))}</ul>
          </Panel>))}
      </div>
    </>
  );
}
