import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { addCategory, addFinalist, advanceStage, createEdition, hideNomination, removeFinalist, setCeremony, setJuryPoints } from "@/app/actions/awards";
import { ActButton, WsArea, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { requireAdmin } from "@/lib/admin";
import { KIND_LABEL, nextStage, STAGE_LABEL, type Stage } from "@/lib/awards";
import { allEditions, categories, finalists, nominationTally, participation, results, type Edition } from "@/lib/awards-server";

export const metadata: Metadata = { title: "GSN Awards | Admin", robots: { index: false } };

const NEXT_LABEL: Partial<Record<Stage, string>> = { draft: "Open nominations", nominations: "Close nominations and shortlist", shortlisting: "Open voting", voting: "Close voting and count", counting: "Announce the winners" };
const NEXT_WARN: Partial<Record<Stage, string>> = { shortlisting: "Open voting? Finalists can't change after this.", voting: "Close voting now? No more votes will count.", counting: "Announce the winners? Jury points and results become final and public." };

export default function AdminAwards() {
  return <Suspense fallback={<p className="py-16 text-black/60">Loading...</p>}><View /></Suspense>;
}

async function View() {
  await connection();
  if (!(await requireAdmin())) return <div className="py-16"><h1 className="mk-h text-4xl">Not available</h1></div>;
  const eds = await allEditions();
  return (
    <div className="grid gap-10">
      <div>
        <h1 className="mk-h text-5xl">GSN Awards</h1>
        <p className="mt-2 max-w-2xl text-black/60">Run an edition: add awards, open nominations, shortlist finalists from what fans sent, open voting, enter jury points, then announce. Stages only move forward. The public site is <Link href="/awards" className="underline">/awards</Link>.</p>
      </div>
      <section className="max-w-2xl"><h2 className="mb-3 text-xl font-semibold">New edition</h2>
        <WsForm action={createEdition} submit="Create edition" saved="Created as a draft.">
          <WsField label="Name" name="name" required placeholder="GSN Awards 2027" />
          <WsArea label="Introduction" name="intro" rows={3} maxLength={1200} />
          <WsField label="Ceremony date (optional)" name="ceremony" type="date" />
          <WsField label="Jury share of the score, %" name="jury" inputMode="numeric" defaultValue="30" hint="The rest is the fan vote. 0 means fans alone decide." />
        </WsForm></section>
      {eds.map((e) => <EditionAdmin key={e.id} e={e as Edition} />)}
    </div>
  );
}

async function EditionAdmin({ e }: { e: Edition }) {
  const cats = await categories(e.id);
  const ids = cats.map((c) => c.id);
  const [fin, part, res, tallies] = await Promise.all([finalists(ids), participation(ids), ["counting", "results"].includes(e.stage) ? results(e, cats) : Promise.resolve(null),
    ["nominations", "shortlisting"].includes(e.stage) ? Promise.all(cats.map((c) => nominationTally(c.id))) : Promise.resolve(null)]);
  const to = nextStage(e.stage);
  return (
    <section className="rounded-xl border border-black/10 p-5" data-testid="edition-admin">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="mk-h text-3xl"><Link href={`/awards/${e.slug}`} className="hover:underline">{e.name}</Link></h2>
        <p className="text-sm">Stage: <b>{STAGE_LABEL[e.stage]}</b> · Jury {e.juryWeightBp / 100}%</p>
      </div>
      <div className="mt-3 max-w-xs"><WsForm action={setCeremony.bind(null, e.id)} submit="Save date" saved="Saved."><WsField label="Ceremony date" name="ceremony" type="date" defaultValue={e.ceremonyAt ? e.ceremonyAt.toISOString().slice(0, 10) : ""} /></WsForm></div>
      {to && <div className="mt-3"><ActButton act={advanceStage.bind(null, e.id)} confirm={NEXT_WARN[e.stage]}>{NEXT_LABEL[e.stage]}</ActButton></div>}

      {["draft", "nominations"].includes(e.stage) && <div className="mt-5 max-w-2xl"><h3 className="mb-2 font-semibold">Add an award</h3>
        <WsForm action={addCategory.bind(null, e.id)} submit="Add award" saved="Added.">
          <div className="grid gap-3 sm:grid-cols-2"><WsField label="Award" name="name" required placeholder="Player of the Year" />
            <WsSelect label="Who can be nominated" name="kind" required options={Object.entries(KIND_LABEL).map(([k, v]) => [k, v])} /></div>
          <WsField label="Description" name="description" maxLength={600} />
        </WsForm></div>}

      <div className="mt-6 grid gap-5">{cats.map((c, i) => {
        const f = fin.filter((x) => x.categoryId === c.id); const r = res?.get(c.id); const t = tallies?.[i] ?? [];
        return (
          <article key={c.id} className="rounded-lg bg-[#f4f5ef] p-4">
            <h3 className="text-lg font-semibold">{c.name} <span className="text-sm font-normal text-black/55">· {KIND_LABEL[c.nomineeKind as keyof typeof KIND_LABEL]} · {part.nominations[c.id] ?? 0} nominations · {part.votes[c.id] ?? 0} votes</span></h3>
            <p className="mt-3 text-sm font-semibold">Finalists ({f.length})</p>
            {!f.length ? <p className="text-sm text-black/55">None yet.</p> : <ul className="mt-1 grid gap-2 text-sm">{f.map((x) => { const s = r?.rows.find((y) => y.id === x.id); return (
              <li key={x.id} className="flex flex-wrap items-center gap-3"><b>{x.name}</b>{x.link && <Link href={x.link} className="text-xs underline">{x.link}</Link>}
                {s && <span className="text-black/60">{s.votes} votes · fans {s.fanPct}% · jury {s.juryPct}% · score {s.scorePct}%{s.winner ? " · winner" : ""}</span>}
                {["nominations", "shortlisting"].includes(e.stage) && <ActButton act={removeFinalist.bind(null, x.id)}>Remove</ActButton>}
                {e.stage === "counting" && <WsForm action={setJuryPoints.bind(null, x.id)} submit="Save points" saved="Saved." className="flex items-end gap-2"><WsField label="Jury points" name="points" inputMode="numeric" defaultValue={String(x.juryPoints)} className="w-28" /></WsForm>}
              </li>); })}</ul>}
            {["nominations", "shortlisting"].includes(e.stage) && <>
              {t.length > 0 && <><p className="mt-4 text-sm font-semibold">What fans nominated</p><ul className="mt-1 grid gap-2 text-sm">{t.map((n) => (
                <li key={n.key} className="rounded bg-white p-3"><div className="flex flex-wrap items-center gap-3"><b>{n.name}</b><span className="text-black/55">{n.count} {n.count === 1 ? "nomination" : "nominations"}</span>
                  {!f.some((x) => x.nomineeKey === n.key) && <WsForm action={addFinalist.bind(null, c.id)} submit="Make finalist" saved="Added." className="inline-grid">
                    <input type="hidden" name="name" value={n.name} /><input type="hidden" name="link" value={n.link ?? ""} /><input type="hidden" name="key" value={n.key} /></WsForm>}</div>
                  <ul className="mt-1 grid gap-1 text-black/70">{n.reasons.map((x) => <li key={x.id} className="flex items-start justify-between gap-3"><span>&ldquo;{x.text}&rdquo;</span><ActButton act={hideNomination.bind(null, x.id)}>Hide</ActButton></li>)}</ul></li>))}</ul></>}
              <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold">Add a finalist by hand</summary>
                <WsForm action={addFinalist.bind(null, c.id)} submit="Add finalist" saved="Added."><WsField label="Name" name="name" required /><WsField label="GSN page (optional)" name="link" /><WsField label="One line about them" name="blurb" maxLength={300} /></WsForm></details></>}
          </article>); })}</div>
    </section>
  );
}
