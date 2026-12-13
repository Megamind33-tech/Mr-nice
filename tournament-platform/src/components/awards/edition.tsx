import Link from "next/link";
import { AwCta, AW, StageRibbon, head } from "@/components/awards/ui";
import { KIND_LABEL, STAGE_LABEL } from "@/lib/awards";
import { categories, participation, type Edition } from "@/lib/awards-server";
import { BRAND } from "@/lib/brand";

/** An edition's front page: what stage it is at, the awards, and what to do now. */
export async function EditionFront({ e, signedIn }: { e: Edition; signedIn: boolean }) {
  const cats = await categories(e.id);
  const p = await participation(cats.map((c) => c.id));
  const first = cats[0];
  const action = e.stage === "nominations" ? "Nominate someone" : e.stage === "voting" ? "Cast your votes" : e.stage === "results" ? "See the winners" : null;
  const jury = e.juryWeightBp / 100;
  return (
    <main>
      <section className="mx-auto max-w-6xl px-5 pb-12 pt-14">
        <p className="text-lg font-semibold" style={{ color: AW.brass }}>{STAGE_LABEL[e.stage]}</p>
        <h1 className="mt-2 text-6xl sm:text-8xl" style={head}>{e.name}</h1>
        {e.intro && <p className="mt-5 max-w-2xl whitespace-pre-line text-lg" style={{ color: AW.sage }}>{e.intro}</p>}
        <div className="mt-8 max-w-3xl"><StageRibbon stage={e.stage} /></div>
        {action && first && <div className="mt-8 flex flex-wrap items-center gap-4"><AwCta href={`/awards/${e.slug}/${first.slug}`}>{action}</AwCta>
          {!signedIn && e.stage !== "results" && <span className="text-sm" style={{ color: AW.sage }}>Free {BRAND.name} account needed. <Link href={`/signup?next=/awards/${e.slug}`} className="underline" style={{ color: AW.ivory }}>Create one</Link></span>}</div>}
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16" aria-labelledby="awards-list">
        <h2 id="awards-list" className="text-4xl" style={head}>The awards</h2>
        {!cats.length ? <p className="mt-4" style={{ color: AW.sage }}>The awards for this edition are being chosen.</p> : (
          <ul className="mt-6 grid gap-px sm:grid-cols-2 lg:grid-cols-3" style={{ background: AW.line }}>{cats.map((c) => (
            <li key={c.id} style={{ background: AW.ground }}>
              <Link href={`/awards/${e.slug}/${c.slug}`} className="block h-full p-6 hover:bg-[#0e4636] focus-visible:outline-2" style={{ outlineColor: AW.brass }}>
                <span className="text-sm" style={{ color: AW.sage }}>{KIND_LABEL[c.nomineeKind as keyof typeof KIND_LABEL]}</span>
                <span className="mt-1 block text-3xl" style={head}>{c.name}</span>
                {c.description && <span className="mt-2 block text-sm" style={{ color: AW.sage }}>{c.description}</span>}
                <span className="mt-4 block text-sm font-semibold" style={{ color: AW.brass }}>
                  {e.stage === "nominations" ? `${p.nominations[c.id] ?? 0} nominations so far` : e.stage === "voting" ? `${p.votes[c.id] ?? 0} votes cast` : e.stage === "results" ? "See the winner" : "Finalists coming soon"}</span>
              </Link></li>))}</ul>)}
      </section>

      <section className="border-t" style={{ borderColor: AW.line, background: AW.deep }}>
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 md:grid-cols-4">
          {[["Fans nominate", "Anyone with a free account names up to three people per award, with a reason."],
            ["A panel shortlists", "GSN's panel reads every reason and picks two to eight finalists per award."],
            ["Fans vote", "One vote per account per award. Tallies stay hidden until the end, so nobody piles on a leader."],
            [`The jury adds ${jury}%`, `The winner combines the fan vote (${100 - jury}%) and a jury score (${jury}%). Both are published with the result.`]].map(([t, b]) => (
            <div key={t}><h3 className="text-2xl" style={head}>{t}</h3><p className="mt-2 text-sm" style={{ color: AW.sage }}>{b}</p></div>))}
        </div>
      </section>
    </main>
  );
}
