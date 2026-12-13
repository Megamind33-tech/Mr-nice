import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { castVote, nominate } from "@/app/actions/awards";
import { AwField, AwForm } from "@/components/awards/forms";
import { AW, AwCta, Laurel, Medallion, Spotlight, StageRibbon, cond, foil, head, serif } from "@/components/awards/ui";
import { getUser } from "@/lib/auth";
import { walletBalances } from "@/lib/wallet-server";
import { KIND_LABEL, minAccountHours } from "@/lib/awards";
import { categories, category, editionBySlug, finalists, myNominations, myVotes, nomineeImages, participation, results } from "@/lib/awards-server";
import { BRAND } from "@/lib/brand";

const NAME_LABEL = { player: "Player's name", club: "Club's name", person: "Their name", moment: "What happened, in a few words" } as const;

export default function CategoryPage({ params }: PageProps<"/awards/[edition]/[category]">) {
  return <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}><View params={params} /></Suspense>;
}

async function View({ params }: { params: Promise<{ edition: string; category: string }> }) {
  await connection();
  const { edition, category: slug } = await params;
  const e = await editionBySlug(edition);
  const c = e && await category(e.id, slug);
  if (!e || !c) notFound();
  const user = await getUser();
  const [all, fin, part] = await Promise.all([categories(e.id), finalists([c.id]), participation([c.id])]);
  const [votes, noms, pics] = await Promise.all([user ? myVotes(user.id, [c.id]) : new Map<string, string>(), user ? myNominations(user.id, [c.id]) : [], nomineeImages(fin.map((f) => f.link))]);
  const mine = votes.get(c.id) ?? null;
  const res = e.stage === "results" ? (await results(e, [c])).get(c.id) : null;
  const i = all.findIndex((x) => x.id === c.id), next = all[i + 1];
  const kind = c.nomineeKind as keyof typeof KIND_LABEL;
  const here = `/awards/${e.slug}/${c.slug}`;
  const signIn = <div className="rounded-2xl p-6" style={{ background: AW.panel, border: `1px solid ${AW.line}` }}><p className="text-lg">Take part with a {BRAND.name} account and Grands in your wallet.</p>
    <div className="mt-5 flex flex-wrap gap-3"><AwCta href={`/signup?next=${here}`}>Create an account</AwCta><AwCta quiet href={`/login?next=${here}`}>Sign in</AwCta></div></div>;
  const hasGrands = user ? (await walletBalances(user.id)).length > 0 : false;
  const topUp = <div className="rounded-2xl p-6" style={{ background: AW.panel, border: `1px solid ${AW.line}` }}><p className="text-lg">Voting and nominating are for members who hold Grands.</p>
    <p className="mt-2" style={{ color: AW.mist }}>Top up any amount in your wallet. You keep your Grands; taking part doesn&apos;t spend them.</p>
    <div className="mt-5"><AwCta href={`/me/wallet?next=${here}`}>Top up Grands</AwCta></div></div>;
  const winners = res?.rows.filter((r) => r.winner) ?? [];
  return (
    <main>
      <title>{`${c.name} | ${e.name}`}</title>
      <Spotlight>
        <div className="mx-auto flex max-w-4xl flex-col items-center px-5 pb-12 pt-32 text-center">
          <Link href={`/awards/${e.slug}`} className="text-sm hover:underline" style={{ ...cond, color: AW.gold }}>{e.name}</Link>
          <h1 className="mt-3 text-5xl sm:text-7xl" style={{ ...head, ...foil }}>{c.name}</h1>
          {c.description && <p className="mt-4 max-w-2xl text-lg" style={{ color: AW.mist }}>{c.description}</p>}
          <div className="mt-10 w-full max-w-2xl"><StageRibbon stage={e.stage} /></div>
        </div>
      </Spotlight>

      <div className="mx-auto grid max-w-6xl gap-12 px-5 pb-20 lg:grid-cols-[1fr_280px]">
        <section aria-labelledby="main">
          {e.stage === "nominations" && <>
            <h2 id="main" className="text-4xl" style={head}>Nominate</h2>
            <p className="mt-2 max-w-xl" style={{ color: AW.mist }}>Name a {KIND_LABEL[kind].toLowerCase()} and say why. Up to three in this award. {part.nominations[c.id] ?? 0} nominations so far.</p>
            <div className="mt-6 max-w-xl">{!user ? signIn : !hasGrands ? topUp : (
              <AwForm action={nominate.bind(null, c.id)} submit="Send nomination" pending="Sending..." saved="Nomination received. Thank you.">
                <AwField label={NAME_LABEL[kind]} name="name" required maxLength={80} />
                <AwField area label="Why they deserve it" name="reason" required maxLength={600} hint="At least 20 characters. The panel reads every reason." />
                {(kind === "player" || kind === "club") && <AwField label={`Link to their ${BRAND.name} page (optional)`} name="link" placeholder={kind === "player" ? "/players/..." : "/clubs/..."} hint="Helps the panel find the right person, and shows their photo if they reach the final." />}
              </AwForm>)}</div>
            {noms.length > 0 && <div className="mt-10"><h3 className="text-2xl" style={head}>Your nominations</h3><ul className="mt-3 flex flex-wrap gap-3">{noms.map((n) => <li key={n.id} className="flex items-center gap-3 rounded-full py-1 pl-1 pr-4" style={{ background: AW.panel }}><Medallion name={n.nomineeName} size={36} /><span style={serif}>{n.nomineeName}</span></li>)}</ul></div>}
          </>}

          {e.stage === "shortlisting" && <><h2 id="main" className="text-4xl" style={head}>The panel is choosing the finalists</h2><p className="mt-2" style={{ color: AW.mist }}>{part.nominations[c.id] ?? 0} nominations came in. Voting opens when the shortlist is ready.</p></>}

          {(e.stage === "voting" || e.stage === "counting") && <>
            <h2 id="main" className="text-4xl" style={head}>{e.stage === "voting" ? (mine ? "Your vote is in" : "The finalists") : "Voting has closed"}</h2>
            <p className="mt-2 max-w-xl" style={{ color: AW.mist }}>{e.stage === "voting" ? `One vote per account, and it can't be changed.${minAccountHours() > 0 ? ` Accounts can vote ${minAccountHours()} hours after they are created.` : ""}` : "The fan votes are being combined with the jury's score."} {part.votes[c.id] ?? 0} votes cast.</p>
            <div className="mt-8">{e.stage === "voting" && !user ? signIn : e.stage === "voting" && !mine && !hasGrands ? topUp : e.stage === "voting" && !mine ? (
              <AwForm action={castVote.bind(null, c.id)} submit="Cast my vote" pending="Voting..." saved="Your vote is in.">
                <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="sr-only">Finalists</legend>{fin.map((f) => (
                  <label key={f.id} className="aw-card flex cursor-pointer items-center gap-4 rounded-2xl p-4 has-[:checked]:!border-[#d8b25a] has-[:checked]:!bg-[#13332a] has-[:focus-visible]:outline-2" style={{ background: AW.panel, border: `1px solid ${AW.hair}`, outlineColor: AW.gold }}>
                    <input type="radio" name="finalist" value={f.id} required className="sr-only" />
                    <Medallion name={f.name} src={f.link ? pics.get(f.link) : null} />
                    <span className="min-w-0"><span className="block text-2xl" style={serif}>{f.name}</span>{f.blurb && <span className="block text-sm" style={{ color: AW.mist }}>{f.blurb}</span>}</span></label>))}</fieldset>
              </AwForm>) : (
              <ul className="grid gap-3 sm:grid-cols-2">{fin.map((f) => (
                <li key={f.id} className="flex items-center gap-4 rounded-2xl p-4" style={{ background: AW.panel, border: `1px solid ${mine === f.id ? AW.gold : AW.hair}` }}>
                  <Medallion name={f.name} src={f.link ? pics.get(f.link) : null} />
                  <span className="min-w-0"><span className="block text-2xl" style={serif}>{f.name}</span>{mine === f.id && <span className="text-sm" style={{ ...cond, color: AW.gold }}>Your vote</span>}{f.blurb && <span className="block text-sm" style={{ color: AW.mist }}>{f.blurb}</span>}</span></li>))}</ul>)}</div>
          </>}

          {e.stage === "results" && res && <>
            <h2 id="main" className="sr-only">Result</h2>
            {winners.map((w) => (
              <div key={w.id} className="aw-rise relative overflow-hidden rounded-3xl px-6 py-12 text-center" style={{ background: `radial-gradient(ellipse 60% 80% at 50% 0%, rgba(255,226,150,.22), transparent 70%), ${AW.panel}`, border: `1px solid ${AW.gold}` }} data-testid="winner">
                <Laurel className="mx-auto size-16" />
                <p className="mt-3" style={{ ...cond, color: AW.gold }}>{winners.length > 1 ? "Joint winner" : "Winner"}</p>
                <div className="mt-5 flex justify-center"><Medallion name={w.name} src={w.link ? pics.get(w.link) : null} size={128} /></div>
                <p className="mt-5 text-5xl sm:text-6xl" style={{ ...head, ...foil }}>{w.name}</p>
                <p className="mt-3 text-lg tabular-nums">{w.scorePct}%</p>
                <p className="mt-1 text-sm" style={{ color: AW.mist }}>Fans {w.fanPct}% ({w.votes} {w.votes === 1 ? "vote" : "votes"}) · Jury {w.juryPct}%{mine === w.id ? " · Your vote" : ""}</p>
              </div>))}
            <h3 className="mt-12 text-2xl" style={head}>The full result</h3>
            <ul className="mt-4 grid gap-3">{res.rows.map((r) => (
              <li key={r.id} className="flex items-center gap-4 rounded-2xl p-4" style={{ background: AW.panel }}>
                <Medallion name={r.name} src={r.link ? pics.get(r.link) : null} size={52} />
                <span className="min-w-0 flex-1"><span className="flex items-baseline justify-between gap-3"><span className="text-xl" style={serif}>{r.name}</span><span className="tabular-nums">{r.scorePct}%</span></span>
                  <span className="mt-2 block h-1.5 overflow-hidden rounded-full" style={{ background: AW.hair }}><span className="block h-full rounded-full" style={{ width: `${r.scorePct}%`, background: "linear-gradient(90deg,#8a6420,#f3d98b)" }} /></span>
                  <span className="mt-1 block text-xs" style={{ color: AW.mist }}>Fans {r.fanPct}% ({r.votes}) · Jury {r.juryPct}%{mine === r.id ? " · Your vote" : ""}</span></span></li>))}</ul>
            <p className="mt-4 text-sm" style={{ color: AW.mist }}>{res.totalVotes} fan votes. The score is fans {100 - e.juryWeightBp / 100}% and jury {e.juryWeightBp / 100}%.</p>
          </>}
        </section>

        <aside>
          <h2 className="text-2xl" style={head}>All awards</h2>
          <ul className="mt-4 grid gap-1">{all.map((x) => <li key={x.id}><Link href={`/awards/${e.slug}/${x.slug}`} aria-current={x.id === c.id ? "page" : undefined} className="block rounded-lg px-3 py-2 hover:bg-[#0e271e]" style={x.id === c.id ? { background: AW.panel, color: AW.gold } : { color: AW.ivory }}>{x.name}</Link></li>)}</ul>
          {next && <div className="mt-6"><AwCta quiet href={`/awards/${e.slug}/${next.slug}`}>Next: {next.name}</AwCta></div>}
        </aside>
      </div>
    </main>
  );
}
