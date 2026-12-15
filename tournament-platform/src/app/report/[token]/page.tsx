import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getSharedReport, publicNames, readAnalysisDoc } from "@/lib/analysis-data";
import { buildReport, fullTimePoints, talkingPoints, type HalfStats } from "@/lib/analysis-report";
import type { AnalysisDoc } from "@/lib/analysis-lenses";
import { fmtClock } from "@/lib/analysis";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Match report | ${BRAND.name}`, robots: { index: false, follow: false } };

const card = "border border-white/[.08] bg-[#0a0e14] p-4 shadow-[inset_0_2px_0_rgba(201,245,59,.5)]";
const num = "font-[family-name:var(--font-display)] tabular-nums";

function Row({ label, a, b, pct }: { label: string; a: number | null; b?: number | null; pct?: boolean }) {
  const f = (x: number | null | undefined) => (x === null || x === undefined ? "–" : `${x}${pct ? "%" : ""}`);
  return <div className="flex items-baseline justify-between gap-3 border-t border-white/[.07] py-2 first:border-0"><span className="text-[13px] text-white/60">{label}</span>
    <span className={`${num} text-lg font-bold`}>{f(a)}{b !== undefined && <span className="text-white/35"> / </span>}{b !== undefined && f(b)}</span></div>;
}

function Half({ h, title, own }: { h: HalfStats; title: string; own: number }) {
  const them = 1 - own;
  return (
    <div className={card}>
      <p className="mb-1 text-[11px] font-bold uppercase tracking-[.16em] text-[#c9f53b]">{title}</p>
      <Row label="Goals (us / them)" a={h.goals[own]} b={h.goals[them]} />
      <Row label="Shots (us / them)" a={h.shots[own]} b={h.shots[them]} />
      <Row label="Key passes before a shot (us / them)" a={h.keyPasses[own]} b={h.keyPasses[them]} />
      <Row label="Our share of the ball" a={h.possession ? Math.round(h.possession[own] * 100) : null} pct />
      <Row label="Balls won back (us / them)" a={h.won[own]} b={h.won[them]} />
    </div>
  );
}

/** Reads the database on every request, so the page is not prerendered. */
export const instant = false;

/** What a coach shares after the match: the full-time report, readable on a phone, with no sign-in. Names follow the public-profile rules. */
export default async function SharedReport({ params }: PageProps<"/report/[token]">) {
  await connection();
  const job = await getSharedReport((await params).token);
  if (!job) notFound();
  const doc = (await readAnalysisDoc(job)) as AnalysisDoc | null;
  if (!doc?.pitch) notFound();
  const own = job.ownTeam ?? 0;
  const dismissed = (job.dismissedEvents as string[] | null) ?? [];
  const report = buildReport(doc, job.halftimeSec, dismissed);
  if (!report) notFound();
  const name = await publicNames(job);
  const points = [...new Set([...fullTimePoints(report, own, name), ...talkingPoints(report, own, name)])];
  const mine = report.players.filter((p) => p.team === own).slice(0, 14);
  return (
    <main className="min-h-screen bg-[#07090d] px-4 py-8 text-white">
      <div className="mx-auto max-w-3xl space-y-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[.16em] text-[#c9f53b]">{report.whole ? "Full-time report" : "Match report so far"}</p>
          <h1 className="mt-1 font-[family-name:var(--font-display)] text-4xl font-bold uppercase leading-none tracking-wide">{job.title}</h1>
          {report.split && <p className="mt-1 text-sm text-white/55">Second half starts at {fmtClock(report.split)} in the video.</p>}
        </div>
        <div className={`${card} !bg-[#c9f53b]/[.07]`}>
          <p className="text-[11px] font-bold uppercase tracking-[.16em] text-[#c9f53b]">The match in short</p>
          <ul className="mt-2 space-y-2 text-[16px] leading-snug">{points.length ? points.map((p, i) => <li key={i} className="flex gap-2.5"><span className="mt-[9px] size-1.5 shrink-0 bg-[#c9f53b]" /><span>{p}</span></li>) : <li className="text-white/55">Not enough was measured to say much yet.</li>}</ul>
        </div>
        {report.whole && <Half h={report.whole} title="Whole match" own={own} />}
        <div className={`grid gap-4 ${report.second ? "sm:grid-cols-2" : ""}`}>
          <Half h={report.first} title={report.second ? "First half" : "So far"} own={own} />
          {report.second && <Half h={report.second} title="Second half" own={own} />}
        </div>
        {mine.length > 0 && (
          <div className={card}>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.14em] text-white/50">Our players</p>
            {mine.map((p) => { const c = report.credits.find((x) => x.id === p.id); const bits = c ? [c.goals && `${c.goals} goal${c.goals === 1 ? "" : "s"}`, c.shots && `${c.shots} shot${c.shots === 1 ? "" : "s"}`, c.keyPasses && `${c.keyPasses} key pass${c.keyPasses === 1 ? "" : "es"}`].filter(Boolean) : []; return (
              <div key={p.id} className="flex flex-wrap items-center gap-x-3 border-t border-white/[.07] py-2 first:border-0">
                <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{name(p.id)}</span>
                {bits.length > 0 && <span className="text-xs text-[#c9f53b]">{bits.join(" · ")}</span>}
                <span className={`${num} text-base font-bold`}>{((p.a.distance + (p.b?.distance ?? 0)) / 1000).toFixed(2)}<span className="ml-1 text-xs font-medium text-white/40">km</span></span></div>); })}
          </div>
        )}
        <p className="pt-2 text-xs text-white/35">Worked out from the match video, so goals, shots and passes are estimates. This link shows only this report.</p>
      </div>
    </main>
  );
}
