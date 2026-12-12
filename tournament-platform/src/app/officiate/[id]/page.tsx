import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { AutoRefresh } from "@/components/auto-refresh";
import { Crest } from "@/components/scoreboard";
import { EventPad } from "@/components/officiate/event-pad";
import { ActButton, WsForm } from "@/components/workspace/forms";
import { Select } from "@/components/org-forms";
import { btnGhost } from "@/components/workspace/ui";
import { fullTime, kickOff, logEvent, setPhase, undoEvent } from "@/app/actions/officiate";
import { getUser } from "@/lib/auth";
import { fixtureSheet, officiating } from "@/lib/officiate-data";
import { clockMinute, EVENT_LABEL, scoreFrom, type EventKind, type MatchEvent } from "@/lib/officiating";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Match console | ${BRAND.name}` };

export default function ConsolePage({ params }: PageProps<"/officiate/[id]">) {
  return (
    <div className="min-h-screen bg-[#f4f5ef] text-black"><SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-4xl px-5 py-16 text-black/60">Loading the match console...</p>}><Console params={params} /></Suspense>
    </div>
  );
}

async function Console({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!(await getUser())) redirect(`/login?next=/officiate/${id}`);
  const x = await officiating(id);
  if (!x) notFound();
  const d = await fixtureSheet(id);
  if (!d) notFound();
  const f = d.f, live = f.status === "live" && !f.confirmedAt, done = !!f.confirmedAt;
  const events = d.events.map((r) => ({ kind: r.e.kind as EventKind, side: r.e.side as MatchEvent["side"], playerId: r.e.playerId, assistPlayerId: r.e.assistPlayerId }));
  const score = done ? { home: f.homeScore ?? 0, away: f.awayScore ?? 0 } : scoreFrom(events);
  const lastPhase = [...d.events].reverse().find((r) => r.e.kind === "half_time" || r.e.kind === "second_half")?.e.kind;
  const phase = lastPhase === "half_time" ? "half_time" as const : lastPhase === "second_half" ? "second" as const : "first" as const;
  const clock = done ? "Full time" : live ? clockMinute(f.kickedOffAt, new Date(), phase) : "Not started";
  const knockoutLevel = d.format === "knockout" && score.home === score.away;
  const nameOf = (side: string | null) => (side === "home" ? d.home.name : side === "away" ? d.away.name : "");

  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-6 sm:px-5">
      {live && <AutoRefresh seconds={30} />}
      <p className="text-sm text-black/60"><Link href="/officiate" className="hover:underline">My games</Link> / {d.competition}{f.stage ? `, ${f.stage}` : ""}</p>

      <section aria-label="Score" className="mt-3 overflow-hidden rounded-lg bg-white ring-1 ring-black/10">
        <div aria-hidden className="h-1.5" style={{ background: `linear-gradient(90deg, ${d.home.accent} 50%, ${d.away.accent} 50%)` }} />
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 p-5">
          <div className="flex min-w-0 flex-col items-center gap-2 text-center"><Crest side={d.home} size={52} /><span className="line-clamp-2 font-[family-name:var(--font-display)] text-xl font-bold leading-tight">{d.home.name}</span></div>
          <div className="text-center">
            <p className="font-[family-name:var(--font-display)] text-7xl font-bold leading-none tabular-nums" aria-live="polite">{score.home}<span className="px-2 text-black/25">–</span>{score.away}</p>
            <p className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${live ? "bg-[#14160f] text-[#c9f53b]" : "bg-black/5 text-black/60"}`}>
              {live && <span aria-hidden className="size-2 animate-pulse rounded-full bg-[#c9f53b] motion-reduce:animate-none" />}{clock}</p>
          </div>
          <div className="flex min-w-0 flex-col items-center gap-2 text-center"><Crest side={d.away} size={52} /><span className="line-clamp-2 font-[family-name:var(--font-display)] text-xl font-bold leading-tight">{d.away.name}</span></div>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-black/[0.07] px-5 py-3">
          {!live && !done && <ActButton act={kickOff.bind(null, id)} className="h-12 rounded-md bg-[#c9f53b] px-6 font-[family-name:var(--font-display)] text-xl font-bold text-black">Kick off</ActButton>}
          {live && phase !== "half_time" && <ActButton act={async () => { "use server"; await setPhase(id, "half_time"); }} className={btnGhost}>Half time</ActButton>}
          {live && phase === "half_time" && <ActButton act={async () => { "use server"; await setPhase(id, "second_half"); }} className={btnGhost}>Start second half</ActButton>}
          {done && <p className="text-sm text-black/65">The result is official. <Link href={`/competitions/${d.editionId}`} className="font-semibold underline">See it in the competition</Link>{f.matchId && <> or on the <Link href={`/matches/${f.matchId}`} className="font-semibold underline">match page</Link></>}.</p>}
          {!live && !done && <p className="text-sm text-black/60">{f.kickoffAt ? `Kick-off ${f.kickoffAt.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC` : "No kick-off time set"}{f.venue ? `, ${f.venue}` : ""}.</p>}
        </div>
      </section>

      {live && (
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <EventPad action={logEvent.bind(null, id)} side="home" team={d.home.name} accent={d.home.accent} squad={d.homeSquad} opponents={d.awaySquad} />
          <EventPad action={logEvent.bind(null, id)} side="away" team={d.away.name} accent={d.away.accent} squad={d.awaySquad} opponents={d.homeSquad} />
        </div>)}

      <div className={`mt-5 grid gap-5 ${live ? "lg:grid-cols-[minmax(0,1fr)_20rem]" : ""}`}>
        <section aria-labelledby="log-h" className="rounded-lg bg-white p-5 ring-1 ring-black/10">
          <h2 id="log-h" className="font-[family-name:var(--font-display)] text-2xl font-bold">Match log</h2>
          {d.events.length ? <ol className="mt-3 divide-y divide-black/[0.07]">{[...d.events].reverse().map(({ e, player, assist }) => (
            <li key={e.id} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="w-14 shrink-0 font-[family-name:var(--font-display)] text-lg font-bold tabular-nums">{e.minute ?? ""}</span>
              <span className="min-w-0 flex-1"><b>{EVENT_LABEL[e.kind as EventKind]}</b>{e.side ? `, ${nameOf(e.side)}` : ""}{player ? `: ${player}` : ""}{assist ? ` (assist ${assist})` : ""}{e.text ? `: ${e.text}` : ""}</span>
              {live && !["kickoff", "full_time"].includes(e.kind) && <ActButton act={async () => { "use server"; await undoEvent(id, e.id); }} className="text-xs text-black/55 underline hover:text-red-700" confirm={`Take back this ${EVENT_LABEL[e.kind as EventKind].toLowerCase()}?`}>Undo</ActButton>}
            </li>))}</ol>
            : <p className="mt-3 text-sm text-black/55">Nothing yet. Kick off to start the log; the score on every page follows it.</p>}
        </section>
        {live && (
          <section aria-labelledby="ft-h" className="self-start rounded-lg bg-white p-5 ring-1 ring-black/10">
            <h2 id="ft-h" className="font-[family-name:var(--font-display)] text-2xl font-bold">Full time</h2>
            <p className="mt-1 text-sm text-black/60">Makes {score.home}–{score.away} the official result and the goal log the scorers. The organiser can still correct it.</p>
            <div className="mt-3"><WsForm action={fullTime.bind(null, id)} submit="Blow full time" saved="Result recorded.">
              {knockoutLevel && <Select label="Level: who went through" name="winner" options={[["", "Choose"], [f.homeTeamId!, d.home.name], [f.awayTeamId!, d.away.name]]} />}
            </WsForm></div>
          </section>)}
      </div>
    </main>
  );
}
