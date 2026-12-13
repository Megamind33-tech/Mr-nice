import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { AW, head, serif } from "@/components/awards/ui";
import { categories, pastEditions, results } from "@/lib/awards-server";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Past winners | ${BRAND.name} Awards` };

export default function Winners() {
  return <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16" style={{ color: AW.sage }}>Loading...</p>}><View /></Suspense>;
}
async function View() {
  await connection();
  const eds = await pastEditions();
  const blocks = await Promise.all(eds.map(async (e) => { const cats = await categories(e.id); return { e, cats, res: await results({ ...e, stage: "results" }, cats) }; }));
  return (
    <main className="mx-auto max-w-6xl px-5 py-14">
      <h1 className="text-6xl" style={head}>Past winners</h1>
      {!blocks.length ? <p className="mt-4" style={{ color: AW.sage }}>No winners yet. The first winners appear here when an edition ends.</p> : blocks.map(({ e, cats, res }) => (
        <section key={e.id} className="mt-10">
          <h2 className="text-4xl" style={head}><Link href={`/awards/${e.slug}`} className="hover:underline">{e.name}</Link></h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{cats.map((c) => { const w = res.get(c.id)?.rows.filter((r) => r.winner) ?? []; return (
            <li key={c.id} className="p-5" style={{ background: AW.deep }}><span className="text-sm" style={{ color: AW.sage }}>{c.name}</span>
              <span className="mt-1 block text-2xl" style={serif}>{w.length ? w.map((x) => x.name).join(" and ") : "No winner"}</span></li>); })}</ul>
        </section>))}
    </main>
  );
}
