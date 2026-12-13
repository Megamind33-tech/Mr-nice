import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { AW, Laurel, Medallion, Spotlight, cond, foil, head, serif } from "@/components/awards/ui";
import { categories, nomineeImages, pastEditions, results } from "@/lib/awards-server";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Past winners | ${BRAND.name} Awards` };

export default function Winners() {
  return <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}><View /></Suspense>;
}
async function View() {
  await connection();
  const eds = await pastEditions();
  const blocks = await Promise.all(eds.map(async (e) => { const cats = await categories(e.id); return { e, cats, res: await results({ ...e, stage: "results" }, cats) }; }));
  const pics = await nomineeImages(blocks.flatMap((b) => [...b.res.values()].flatMap((r) => r.rows.map((x) => x.link))));
  return (
    <main>
      <Spotlight><div className="mx-auto flex max-w-4xl flex-col items-center px-5 pb-12 pt-32 text-center"><Laurel className="size-16" /><h1 className="mt-4 text-6xl sm:text-7xl" style={{ ...head, ...foil }}>Hall of winners</h1></div></Spotlight>
      <div className="mx-auto max-w-6xl px-5 pb-20">
        {!blocks.length ? <p className="text-center" style={{ color: AW.mist }}>No winners yet. The first winners appear here when an edition ends.</p> : blocks.map(({ e, cats, res }) => (
          <section key={e.id} className="mt-6">
            <h2 className="text-4xl" style={head}><Link href={`/awards/${e.slug}`} className="hover:underline">{e.name}</Link></h2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{cats.map((c) => { const w = res.get(c.id)?.rows.filter((r) => r.winner) ?? []; return (
              <li key={c.id} className="flex items-center gap-4 rounded-2xl p-5" style={{ background: AW.panel, border: `1px solid ${AW.line}` }}>
                {w[0] ? <Medallion name={w[0].name} src={w[0].link ? pics.get(w[0].link) : null} size={64} /> : <Laurel className="size-14" />}
                <span className="min-w-0"><span className="text-sm" style={{ ...cond, color: AW.gold }}>{c.name}</span>
                  <span className="mt-1 block text-2xl" style={serif}>{w.length ? w.map((x) => x.name).join(" and ") : "No winner"}</span></span></li>); })}</ul>
          </section>))}
      </div>
    </main>
  );
}
