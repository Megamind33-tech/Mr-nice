import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { EnterButton, ResultForm } from "@/components/tournament-bits";
import { getUser } from "@/lib/auth";
import { getClubByOwner } from "@/lib/data";
import { getRatings } from "@/lib/elo";
import { getTournament, money } from "@/lib/site-data";
import { leagueTable, roundName, type Fx } from "@/lib/tournament";
import { EventSponsors } from "@/components/gsn/event-sponsors";
import { deleteTournament, markPaid, startTournament, withdrawEntry } from "@/app/actions/tournament";

export default function Page({ params }: PageProps<"/tournaments/[id]">) {
  return <div className="min-h-screen bg-white text-black"><SiteHeader /><Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-black/60">Loading...</p>}><Detail params={params} /></Suspense></div>;
}

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  await connection(); // per-request: entries, results and current sponsors
  const data = await getTournament((await params).id);
  if (!data) notFound();
  const { t, entries, matches, org } = data;
  const user = await getUser();
  const me = user ? await getClubByOwner(user.id) : null;
  const ratings = await getRatings();
  const isOrg = me?.id === t.organiserId;
  const mine = entries.find((e) => e.e.clubId === me?.id);
  const names = new Map(entries.map((e) => [e.e.clubId, e.name]));
  const nm = (id: string | null) => (id ? names.get(id) ?? "Club" : null);
  const accepted = entries.filter((e) => e.e.status === "accepted");
  const rounds = [...new Set(matches.map((m) => m.round))];
  const total = rounds.length;
  const fx = matches as unknown as Fx[];
  const champion = t.status === "done" && t.format === "knockout" ? nm(matches.find((m) => m.round === total)?.winnerId ?? null) : t.status === "done" ? nm(leagueTable(accepted.map((e) => e.e.clubId), fx)[0]?.clubId ?? null) : null;

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <title>{`${t.name} | Tournament`}</title>
      <p className="mk-h text-lg text-black">{t.format === "knockout" ? "Knockout cup" : "League"} · {t.status === "open" ? "Open for entries" : t.status === "running" ? "In progress" : "Finished"}</p>
      <h1 className="mk-h text-5xl md:text-7xl">{t.name}</h1>
      <p className="mt-3 text-black/70">Organised by <Link className="underline hover:text-black" href={`/clubs/${org.slug}`}>{org.name}</Link>{t.location ? ` · ${t.location}` : ""}{t.startsOn ? ` · starts ${t.startsOn}` : ""} · {t.entryFeeCents ? `${money(t.entryFeeCents, t.currency)} entry` : "Free entry"}</p>
      {champion && <p className="mk-h mt-6 inline-block bg-[#c9f53b] px-5 py-3 text-3xl text-black">Champions: {champion}</p>}
      {t.description && <p className="mt-6 max-w-3xl whitespace-pre-line text-lg text-black/80">{t.description}</p>}

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="space-y-10">
          {t.status !== "open" && t.format === "knockout" && (
            <section><h2 className="mk-h mb-4 text-3xl">Bracket</h2>
              <div className="flex gap-6 overflow-x-auto pb-4">{rounds.map((r) => (
                <div key={r} className="w-64 shrink-0"><h3 className="mb-3 text-xs font-bold uppercase tracking-[.25em] text-black/50">{roundName(r, total)}</h3>
                  <div className="flex flex-col justify-around gap-4" style={{ minHeight: `${(2 ** (total - r)) * 5.5}rem` }}>{matches.filter((m) => m.round === r).map((m) => (
                    <div key={m.id} className="border border-black/10 bg-[#f4f5ef] p-3 text-sm">
                      {[["home", m.homeId, m.homeGoals], ["away", m.awayId, m.awayGoals]].map(([k, id, g]) => (
                        <div key={k as string} className={`flex justify-between gap-2 py-1 ${m.winnerId && m.winnerId === id ? "font-bold text-black" : ""}`}><span className="truncate">{nm(id as string | null) ?? (m.done && !id ? "Bye" : "To be decided")}</span><span>{g as number | null ?? ""}</span></div>))}
                      {isOrg && t.status === "running" && m.homeId && m.awayId && <ResultForm matchId={m.id} knockout home={{ id: m.homeId, name: nm(m.homeId)! }} away={{ id: m.awayId, name: nm(m.awayId)! }} home0={m.homeGoals} away0={m.awayGoals} />}
                    </div>))}</div></div>))}</div></section>)}

          {t.status !== "open" && t.format === "league" && (<>
            <section><h2 className="mk-h mb-4 text-3xl">Table</h2>
              <div className="overflow-x-auto"><table className="w-full min-w-[480px] text-left"><thead className="text-xs uppercase tracking-widest text-black/50"><tr>{["#", "Club", "P", "W", "D", "L", "GF", "GA", "GD", "Pts"].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
                <tbody>{leagueTable(accepted.map((e) => e.e.clubId), fx).map((r, i) => <tr key={r.clubId} className="border-t border-black/10"><td className="px-3 py-2">{i + 1}</td><td className="px-3 py-2 font-bold">{nm(r.clubId)}</td>{[r.p, r.w, r.d, r.l, r.gf, r.ga, r.gd].map((v, k) => <td key={k} className="px-3 py-2">{v}</td>)}<td className="mk-h px-3 py-2 text-2xl text-black">{r.pts}</td></tr>)}</tbody></table></div></section>
            <section><h2 className="mk-h mb-4 text-3xl">Fixtures</h2>
              {rounds.map((r) => <div key={r} className="mb-6"><h3 className="mb-2 text-xs font-bold uppercase tracking-[.25em] text-black/50">Matchday {r}</h3>
                <ul className="divide-y divide-black/10 border border-black/10 bg-[#f4f5ef]">{matches.filter((m) => m.round === r).map((m) => (
                  <li key={m.id} className="p-4"><div className="flex items-center justify-between gap-3"><span className="flex-1 text-right font-semibold">{nm(m.homeId)}</span><span className="mk-h w-20 text-center text-2xl">{m.done ? `${m.homeGoals} - ${m.awayGoals}` : "vs"}</span><span className="flex-1 font-semibold">{nm(m.awayId)}</span></div>
                    {isOrg && t.status === "running" && m.homeId && m.awayId && <ResultForm matchId={m.id} knockout={false} home={{ id: m.homeId, name: nm(m.homeId)! }} away={{ id: m.awayId, name: nm(m.awayId)! }} home0={m.homeGoals} away0={m.awayGoals} />}</li>))}</ul></div>)}</section></>)}

          <section><h2 className="mk-h mb-4 text-3xl">Clubs entered ({accepted.length}/{t.maxTeams})</h2>
            {accepted.length === 0 ? <p className="text-black/60">No clubs have entered yet.</p> : (
              <ul className="grid gap-3 sm:grid-cols-2">{accepted.map((e) => (
                <li key={e.e.clubId} className="flex items-center justify-between gap-3 border border-black/10 bg-[#f4f5ef] p-4"><div><Link href={`/clubs/${e.slug}`} className="font-bold hover:text-black">{e.name}</Link><div className="text-xs text-black/50">Rating {Math.round(ratings.get(e.e.clubId)?.rating ?? 1000)}{t.entryFeeCents > 0 ? (e.e.paid ? " · Paid" : " · Fee unpaid") : ""}</div></div>
                  {isOrg && <div className="flex gap-2 text-xs">{t.entryFeeCents > 0 && <form action={markPaid.bind(null, t.id, e.e.clubId, !e.e.paid)}><button className="underline hover:text-black">{e.e.paid ? "Mark unpaid" : "Mark paid"}</button></form>}{t.status === "open" && <form action={withdrawEntry.bind(null, t.id, e.e.clubId)}><button className="text-black/55 underline hover:text-red-600">Remove</button></form>}</div>}</li>))}</ul>)}</section>
        </div>

        <aside className="h-fit space-y-5">
          {t.status === "open" && (
            <div className="border border-black/10 bg-[#f4f5ef] p-6"><h2 className="mk-h text-3xl">Enter</h2>
              {!user ? <p className="mt-3 text-black/70"><Link className="font-semibold text-black underline" href="/login">Sign in</Link> or <Link className="underline" href="/register">register your club free</Link> to enter.</p>
                : !me ? null : mine ? <div className="mt-3"><p className="text-black">Your club is entered.</p>{t.entryFeeCents > 0 && <p className="mt-2 text-sm text-black/70">Entry fee {money(t.entryFeeCents, t.currency)}. {t.payInstructions ?? "The organiser will contact you."}</p>}{!isOrg && <form className="mt-3" action={withdrawEntry.bind(null, t.id, me.id)}><button className="text-sm text-black/55 underline hover:text-red-600">Withdraw</button></form>}</div>
                : <div className="mt-3 grid gap-3">{t.entryFeeCents > 0 && <p className="text-sm text-black/70">Entry fee {money(t.entryFeeCents, t.currency)}. {t.payInstructions ?? "The organiser will tell you how to pay."}</p>}<EnterButton id={t.id} /></div>}
            </div>)}
          {isOrg && (
            <div className="border border-black/50 bg-black/5 p-6"><h2 className="mk-h text-3xl">Organiser</h2>
              {t.status === "open" ? <div className="mt-3 grid gap-3"><p className="text-sm text-black/75">When registration is complete, start the tournament. Fixtures are drawn automatically, seeded by club rating.</p>
                <form action={startTournament.bind(null, t.id)}><button disabled={accepted.length < 2} className="mk-h h-12 w-full bg-black text-white text-xl disabled:opacity-50">{accepted.length < 2 ? "Need at least 2 clubs" : `Start with ${accepted.length} clubs`}</button></form>
                <form action={deleteTournament.bind(null, t.id)}><button className="text-sm text-black/60 underline hover:text-black">Delete tournament</button></form></div>
                : <p className="mt-3 text-sm text-black/75">{t.status === "running" ? "Record results using the forms on each match." : "This tournament is finished."}</p>}
            </div>)}
          <EventSponsors kind="tournament" id={t.id} name={t.name} />
          {isOrg && <p className="text-sm"><Link href={`/offers/packages?as=tournament-${t.id}`} className="underline">Sell sponsorship for this tournament</Link></p>}
        </aside>
      </div>
    </main>
  );
}
