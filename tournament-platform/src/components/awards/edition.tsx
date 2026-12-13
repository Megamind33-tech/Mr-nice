import Link from "next/link";
import { AwCta, AW, Laurel, Spotlight, StageRibbon, cond, foil, head, serif } from "@/components/awards/ui";
import { KIND_LABEL, STAGE_LABEL } from "@/lib/awards";
import { categories, participation, type Edition } from "@/lib/awards-server";
import { BRAND } from "@/lib/brand";

const daysUntil = (d: Date) => Math.ceil((d.getTime() - Date.now()) / 864e5);
const longDay = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** An edition's front page: the title in foil under a spotlight, where it stands, the awards as framed plaques, how it works. */
export async function EditionFront({ e, signedIn }: { e: Edition; signedIn: boolean }) {
  const cats = await categories(e.id);
  const p = await participation(cats.map((c) => c.id));
  const first = cats[0];
  const action = e.stage === "nominations" ? "Nominate now" : e.stage === "voting" ? "Cast your votes" : e.stage === "results" ? "See the winners" : null;
  const fans = 100 - e.juryWeightBp / 100, jury = e.juryWeightBp / 100;
  const year = e.name.match(/(\d{4})\s*$/)?.[1];
  const title = year ? e.name.replace(/\s*\d{4}\s*$/, "") : e.name;
  const days = e.ceremonyAt ? daysUntil(e.ceremonyAt) : null;
  return (
    <main>
      <Spotlight tall>
        <div className="mx-auto flex max-w-5xl flex-col items-center px-5 pb-16 pt-32 text-center">
          <Laurel className="aw-rise size-24 sm:size-28" />
          <p className="aw-rise mt-6 text-sm sm:text-base" style={{ ...cond, color: AW.gold, animationDelay: ".1s" }}>{STAGE_LABEL[e.stage]}</p>
          <h1 className="aw-rise relative mt-3" style={{ animationDelay: ".2s" }}>
            <span className="block text-6xl sm:text-8xl md:text-9xl" style={{ ...head, ...foil }}>{title}</span>
            {year && <span className="mt-2 block text-3xl sm:text-5xl" style={{ ...serif, fontStyle: "italic", color: AW.ivory }}>{year}</span>}
          </h1>
          {e.intro && <p className="aw-rise mt-6 max-w-2xl text-lg" style={{ color: AW.mist, animationDelay: ".3s" }}>{e.intro}</p>}
          {e.ceremonyAt && <p className="aw-rise mt-4" style={{ ...cond, color: AW.ivory, animationDelay: ".35s" }}>Ceremony {longDay(e.ceremonyAt)}{days !== null && days > 0 ? ` · ${days} ${days === 1 ? "day" : "days"} to go` : ""}</p>}
          {action && first && <div className="aw-rise mt-9 flex flex-wrap items-center justify-center gap-3" style={{ animationDelay: ".4s" }}>
            <AwCta href={`/awards/${e.slug}/${first.slug}`}>{action}</AwCta>
            {!signedIn && e.stage !== "results" && <AwCta quiet href={`/signup?next=/awards/${e.slug}`}>Create a free account</AwCta>}</div>}
          <div className="mt-14 w-full max-w-2xl"><StageRibbon stage={e.stage} /></div>
        </div>
      </Spotlight>

      <section className="mx-auto max-w-6xl px-5 py-16" aria-labelledby="awards-list">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="awards-list" className="text-5xl" style={head}>The awards</h2>
          <p className="text-sm" style={{ color: AW.mist }}>{cats.length} {cats.length === 1 ? "award" : "awards"} · fans {fans}%, jury {jury}%</p>
        </div>
        {!cats.length ? <p className="mt-4" style={{ color: AW.mist }}>The awards for this edition are being chosen.</p> : (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{cats.map((c) => (
            <li key={c.id}>
              <Plaque href={e.stage === "draft" ? null : `/awards/${e.slug}/${c.slug}`} className="aw-card relative flex h-full flex-col items-center rounded-2xl p-8 text-center focus-visible:outline-2" style={{ background: AW.panel, border: `1px solid ${AW.line}`, outlineColor: AW.gold }}>
                <span className="pointer-events-none absolute inset-2 rounded-xl" style={{ border: `1px solid ${AW.hair}` }} aria-hidden />
                <Laurel className="size-12" />
                <span className="mt-3 text-xs" style={{ ...cond, color: AW.mist }}>{KIND_LABEL[c.nomineeKind as keyof typeof KIND_LABEL]}</span>
                <span className="mt-1 text-3xl" style={head}>{c.name}</span>
                {c.description && <span className="mt-3 text-sm" style={{ color: AW.mist }}>{c.description}</span>}
                <span className="mt-auto pt-6 text-sm" style={{ ...cond, color: AW.gold }}>
                  {e.stage === "nominations" ? `Nominate · ${p.nominations[c.id] ?? 0} so far` : e.stage === "voting" ? `Vote · ${p.votes[c.id] ?? 0} votes cast` : e.stage === "results" ? "See the winner" : e.stage === "draft" ? "Opens soon" : "Finalists coming soon"}</span>
              </Plaque></li>))}</ul>)}
      </section>

      <section style={{ background: AW.panel, borderTop: `1px solid ${AW.hair}` }}>
        <div className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="text-4xl" style={head}>How the winners are chosen</h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-4">
            {[["Fans nominate", "Anyone with a free account names up to three people per award, and says why."],
              ["A panel shortlists", `${BRAND.name}'s panel reads every reason and picks two to eight finalists per award.`],
              ["Fans vote", "One vote per account per award. Tallies stay hidden until the end, so nobody piles on a leader."],
              [`Fans ${fans}%, jury ${jury}%`, "The winner combines the two. Both shares are published with the result."]].map(([t, b], i) => (
              <li key={t}><span className="text-5xl" style={{ ...head, ...foil }}>{i + 1}</span><h3 className="mt-2 text-2xl" style={head}>{t}</h3><p className="mt-2 text-sm" style={{ color: AW.mist }}>{b}</p></li>))}
          </ol>
        </div>
      </section>
    </main>
  );
}

function Plaque({ href, children, ...rest }: { href: string | null; children: React.ReactNode; className: string; style: React.CSSProperties }) {
  return href ? <Link href={href} {...rest}>{children}</Link> : <div {...rest}>{children}</div>;
}
