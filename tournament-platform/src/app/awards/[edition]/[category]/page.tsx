import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { castVote, nominate } from "@/app/actions/awards";
import { AW, Card, StageRibbon, head, serif } from "@/components/awards/ui";
import { WsArea, WsField, WsForm } from "@/components/workspace/forms";
import { getUser } from "@/lib/auth";
import { KIND_LABEL, STAGE_LABEL, minAccountHours } from "@/lib/awards";
import { categories, category, editionBySlug, finalists, myNominations, myVotes, participation, results } from "@/lib/awards-server";
import { BRAND } from "@/lib/brand";

const NAME_LABEL = { player: "Player's name", club: "Club's name", person: "Their name", moment: "What happened, in a few words" } as const;

export default function CategoryPage({ params }: PageProps<"/awards/[edition]/[category]">) {
  return <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16" style={{ color: AW.sage }}>Loading...</p>}><View params={params} /></Suspense>;
}

async function View({ params }: { params: Promise<{ edition: string; category: string }> }) {
  await connection();
  const { edition, category: slug } = await params;
  const e = await editionBySlug(edition);
  const c = e && await category(e.id, slug);
  if (!e || !c) notFound();
  const user = await getUser();
  const [all, fin, part] = await Promise.all([categories(e.id), finalists([c.id]), participation([c.id])]);
  const [votes, noms] = user ? await Promise.all([myVotes(user.id, [c.id]), myNominations(user.id, [c.id])]) : [new Map<string, string>(), []];
  const mine = votes.get(c.id) ?? null;
  const res = e.stage === "results" ? (await results(e, [c])).get(c.id) : null;
  const i = all.findIndex((x) => x.id === c.id), next = all[i + 1];
  const kind = c.nomineeKind as keyof typeof KIND_LABEL;
  const signIn = <Card><p>Sign in with a free {BRAND.name} account to take part.</p><div className="mt-3 flex gap-3"><Link href={`/login?next=/awards/${e.slug}/${c.slug}`} className="font-semibold underline">Sign in</Link><Link href={`/signup?next=/awards/${e.slug}/${c.slug}`} className="font-semibold underline">Create an account</Link></div></Card>;
  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <title>{`${c.name} | ${e.name}`}</title>
      <p className="text-sm"><Link href={`/awards/${e.slug}`} className="underline" style={{ color: AW.sage }}>{e.name}</Link></p>
      <h1 className="mt-2 text-6xl sm:text-7xl" style={head}>{c.name}</h1>
      {c.description && <p className="mt-3 max-w-2xl text-lg" style={{ color: AW.sage }}>{c.description}</p>}
      <div className="mt-6 max-w-3xl"><StageRibbon stage={e.stage} /></div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1.3fr_1fr]">
        <section aria-labelledby="main">
          {e.stage === "nominations" && <>
            <h2 id="main" className="text-4xl" style={head}>Nominate</h2>
            <p className="mt-2" style={{ color: AW.sage }}>Name a {KIND_LABEL[kind].toLowerCase()} and say why. You can nominate up to three in this award. {part.nominations[c.id] ?? 0} nominations so far.</p>
            <div className="mt-5">{!user ? signIn : <Card>
              <WsForm action={nominate.bind(null, c.id)} submit="Send nomination" pendingText="Sending..." saved="Nomination received. Thank you.">
                <WsField label={NAME_LABEL[kind]} name="name" required maxLength={80} />
                <WsArea label="Why they deserve it" name="reason" rows={4} required maxLength={600} hint="At least 20 characters. The panel reads every reason." />
                {(kind === "player" || kind === "club") && <WsField label={`Link to their ${BRAND.name} page (optional)`} name="link" placeholder={kind === "player" ? "/players/..." : "/clubs/..."} hint="Helps the panel find the right person. Paste the page address." />}
              </WsForm></Card>}</div>
            {noms.length > 0 && <div className="mt-6"><h3 className="text-2xl" style={head}>Your nominations</h3><ul className="mt-2 grid gap-1 text-sm">{noms.map((n) => <li key={n.id} style={serif} className="text-lg">{n.nomineeName}</li>)}</ul></div>}
          </>}

          {(e.stage === "shortlisting") && <><h2 id="main" className="text-4xl" style={head}>The panel is choosing the finalists</h2><p className="mt-2" style={{ color: AW.sage }}>{part.nominations[c.id] ?? 0} fans sent nominations. Voting opens when the shortlist is ready.</p></>}

          {(e.stage === "voting" || e.stage === "counting") && <>
            <h2 id="main" className="text-4xl" style={head}>{e.stage === "voting" ? "Vote" : "Voting has closed"}</h2>
            <p className="mt-2" style={{ color: AW.sage }}>{e.stage === "voting" ? `One vote per account. You can't change it. Accounts can vote ${minAccountHours()} hours after they are created.` : "The votes are being counted with the jury's score."} {part.votes[c.id] ?? 0} votes cast.</p>
            <div className="mt-5">{e.stage === "voting" && !user ? signIn : e.stage === "voting" && !mine ? <Card>
              <WsForm action={castVote.bind(null, c.id)} submit="Cast my vote" pendingText="Voting..." saved="Your vote is in.">
                <fieldset className="grid gap-2"><legend className="sr-only">Finalists</legend>{fin.map((f) => (
                  <label key={f.id} className="flex cursor-pointer gap-3 border border-black/15 bg-white p-3 has-[:checked]:border-black">
                    <input type="radio" name="finalist" value={f.id} required className="mt-1.5 accent-black" />
                    <span><span className="block text-xl" style={serif}>{f.name}</span>{f.blurb && <span className="block text-sm text-black/60">{f.blurb}</span>}</span></label>))}</fieldset>
              </WsForm></Card>
              : <ul className="grid gap-px" style={{ background: AW.line }}>{fin.map((f) => (
                <li key={f.id} className="p-4" style={{ background: AW.ground }}><span className="text-2xl" style={serif}>{f.name}</span>{mine === f.id && <span className="ml-3 text-sm font-semibold" style={{ color: AW.brass }}>Your vote</span>}
                  {f.blurb && <span className="block text-sm" style={{ color: AW.sage }}>{f.blurb}</span>}</li>))}</ul>}</div>
          </>}

          {e.stage === "results" && res && <>
            <h2 id="main" className="text-4xl" style={head}>{res.rows.filter((r) => r.winner).length > 1 ? "Joint winners" : "Winner"}</h2>
            <ul className="mt-5 grid gap-px" style={{ background: AW.line }}>{res.rows.map((r) => (
              <li key={r.id} className="p-5" style={{ background: r.winner ? AW.brass : AW.ground, color: r.winner ? AW.deep : AW.ivory }} data-testid={r.winner ? "winner" : undefined}>
                <span className="flex flex-wrap items-baseline justify-between gap-3"><span className={r.winner ? "text-4xl" : "text-2xl"} style={serif}>{r.name}</span><span className="text-lg font-bold tabular-nums">{r.scorePct}%</span></span>
                <span className="mt-1 block text-sm opacity-80">Fans {r.fanPct}% ({r.votes} {r.votes === 1 ? "vote" : "votes"}) · Jury {r.juryPct}%{mine === r.id ? " · Your vote" : ""}</span></li>))}</ul>
            <p className="mt-3 text-sm" style={{ color: AW.sage }}>{res.totalVotes} fan votes. The score is fans {100 - e.juryWeightBp / 100}% and jury {e.juryWeightBp / 100}%.</p>
          </>}
          {e.stage === "draft" && <p style={{ color: AW.sage }}>{STAGE_LABEL.draft}</p>}
        </section>

        <aside>
          <h2 className="text-3xl" style={head}>All awards</h2>
          <ul className="mt-3 grid gap-1">{all.map((x) => <li key={x.id}><Link href={`/awards/${e.slug}/${x.slug}`} aria-current={x.id === c.id ? "page" : undefined} className="block px-3 py-2 hover:underline" style={x.id === c.id ? { background: AW.deep, color: AW.brass } : undefined}>{x.name}</Link></li>)}</ul>
          {next && <Link href={`/awards/${e.slug}/${next.slug}`} className="mt-4 inline-block font-semibold underline" style={{ color: AW.brass }}>Next award: {next.name}</Link>}
        </aside>
      </div>
    </main>
  );
}
