"use client";
import { useMemo, useState } from "react";
import { Check, Copy, Link2, X } from "lucide-react";
import { setHalftime, shareReport, unshareReport } from "@/app/actions/analysis";
import { fmtClock } from "@/lib/analysis";
import { TEAM_COLOR, type AnalysisDoc } from "@/lib/analysis-lenses";
import { buildReport, fullTimePoints, talkingPoints, type HalfStats } from "@/lib/analysis-report";

const card = "border border-white/[.08] bg-[#0a0e14] shadow-[inset_0_2px_0_rgba(201,245,59,.5)] [clip-path:polygon(0_0,calc(100%-18px)_0,100%_18px,100%_100%,0_100%)]";
const num = "font-[family-name:var(--font-display)] tabular-nums";
const btn = "inline-flex h-10 items-center justify-center gap-1.5 rounded-[2px] border border-white/15 bg-white/[.06] px-3.5 text-sm font-semibold text-white/90 transition hover:bg-white/15 disabled:opacity-50";

function Row({ label, a, b, fmt = (x: number) => String(x) }: { label: string; a: number | null; b?: number | null; fmt?: (x: number) => string }) {
  return <div className="flex items-baseline justify-between gap-3 border-t border-white/[.07] py-2 first:border-0"><span className="text-[13px] text-white/60">{label}</span>
    <span className={`${num} text-lg font-bold`}>{a === null ? "–" : fmt(a)}{b !== undefined && <span className="text-white/35"> → </span>}{b !== undefined && (b === null ? "–" : fmt(b))}</span></div>;
}

/** The halftime report: what happened, in plain words, with a script a coach can read out or send. */
export function HalftimeReport({ reportToken, dismissed, jobId, doc, own, name, split: initial, now, onSplit, onClose }: { reportToken: string | null; dismissed: string[]; jobId: string; doc: AnalysisDoc; own: number; name: (id: number) => string; split: number | null; now: number; onSplit: (s: number | null) => void; onClose: () => void }) {
  const [split, setSplit] = useState<number | null>(initial);
  const [copied, setCopied] = useState(false);
  const [token, setToken] = useState<string | null>(reportToken);
  const [linkCopied, setLinkCopied] = useState(false);
  const [view, setView] = useState<"half" | "full">("half");
  const report = useMemo(() => buildReport(doc, split, dismissed), [doc, split, dismissed]);
  const full = view === "full" && !!report?.whole;
  const points = useMemo(() => (report ? (full ? [...new Set([...fullTimePoints(report, own, name), ...talkingPoints(report, own, name)])] : talkingPoints(report, own, name)) : []), [report, own, name, full]);
  const them = 1 - own;
  if (!report) return null;
  const col = (t: number) => TEAM_COLOR[t];
  const half = (h: HalfStats, title: string) => (
    <div className={`${card} p-4`}>
      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.16em] text-[#c9f53b]">{title}</p>
      <Row label="Our share of the ball" a={h.possession ? Math.round(h.possession[own] * 100) : null} fmt={(x) => `${x}%`} />
      <Row label="Balls won back (us / them)" a={h.won[own]} b={h.won[them]} />
      <Row label="Pressing moments (us / them)" a={h.presses[own]} b={h.presses[them]} />
      <Row label="Key passes before a shot (us / them)" a={h.keyPasses[own]} b={h.keyPasses[them]} />
      <Row label="Goals (us / them)" a={h.goals[own]} b={h.goals[them]} />
      <Row label="Shots (us / them)" a={h.shots[own]} b={h.shots[them]} />
      <Row label="Pitch we controlled" a={h.space === null ? null : Math.round((own === 0 ? h.space : 1 - h.space) * 100)} fmt={(x) => `${x}%`} />
    </div>
  );
  const script = `${full ? "Full-time report" : "Halftime talk"}${split || full ? "" : " (so far)"}\n` + points.map((p) => `• ${p}`).join("\n");
  async function copy() { try { await navigator.clipboard.writeText(script); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ } }
  async function makeLink() {
    const r = await shareReport(jobId);
    if (!r.ok || !r.token) return;
    setToken(r.token);
    await navigator.clipboard.writeText(`${location.origin}/report/${r.token}`).catch(() => {});
    setLinkCopied(true); setTimeout(() => setLinkCopied(false), 2500);
  }
  async function stopLink() { setToken(null); await unshareReport(jobId); }
  async function mark(sec: number | null) { setSplit(sec); onSplit(sec); await setHalftime(jobId, sec); }
  const mine = report.players.filter((p) => p.team === own);
  const credit = (id: number) => report.credits.find((c) => c.id === id);
  return (
    <div className="fixed inset-0 z-50 overflow-auto bg-[#04060a] p-3 sm:p-6" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.025) 1px, transparent 1px)", backgroundSize: "48px 48px" }} role="dialog" aria-modal="true" aria-label="Halftime report">
      <div className="mx-auto w-full max-w-[1200px] space-y-4 text-white">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><div className="flex flex-wrap items-center gap-4"><span className="inline-block -skew-x-12 bg-[#c9f53b] px-3 py-1 font-[family-name:var(--font-display)] text-sm font-extrabold uppercase tracking-[.14em] text-black">{full ? "Full time" : "Halftime"}</span><h2 className="font-[family-name:var(--font-display)] text-[34px] font-bold uppercase leading-none tracking-wide">{split ? "Team talk report" : "Team talk report, so far"}</h2></div>
            <p className="mt-2 text-sm text-white/60">{split ? `First half up to ${fmtClock(split)}, then the second half.` : "Everything analysed so far. If the video has both halves, mark where the second half starts to compare them."}</p></div>
          <button type="button" onClick={onClose} className={btn}><X className="size-4" />Close</button>
        </div>

        {report.whole && <div className="flex gap-1" role="group" aria-label="Report type">{(["half", "full"] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`h-10 px-5 text-[13px] font-bold uppercase tracking-[.12em] transition ${view === v ? "bg-[#c9f53b] text-black" : "bg-white/[.07] text-white/70 hover:bg-white/[.12]"}`}>{v === "half" ? "Halftime" : "Full time"}</button>)}</div>}
        <div className={`${card} flex flex-wrap items-center gap-2 p-3`}>
          <span className="mr-1 text-sm font-semibold text-white/75">Does the video include both halves?</span>
          <button type="button" className={btn} onClick={() => mark(now)} disabled={now <= 0}>Second half starts at {fmtClock(now)} (where the video is now)</button>
          {split !== null && <button type="button" className={btn} onClick={() => mark(null)}>Remove the split</button>}
        </div>

        <div className={`${card} !bg-[#c9f53b]/[.07] p-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.16em] text-[#c9f53b]">What to tell the team</p>
            <button type="button" className={btn} onClick={copy}>{copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? "Copied" : "Copy to send or read out"}</button>
            <button type="button" className={btn} onClick={makeLink}>{linkCopied ? <Check className="size-4" /> : <Link2 className="size-4" />}{linkCopied ? "Link copied" : token ? "Copy report link" : "Make a link to share"}</button>
            {token && <button type="button" className={btn} onClick={stopLink}>Stop sharing</button>}</div>
          <ul className="mt-2 space-y-2 text-[16px] leading-snug">{points.length ? points.map((p, i) => <li key={i} className="flex gap-2.5"><span className="mt-[9px] size-1.5 shrink-0  bg-[#c9f53b]" /><span>{p}</span></li>) : <li className="text-white/60">Not enough of the match has been measured yet.</li>}</ul>
        </div>

        <div className={`grid gap-4 ${report.second ? "md:grid-cols-2" : ""}`}>
          {half(report.first, report.second ? "First half" : "So far")}
          {report.second && half(report.second, "Second half")}
          {full && report.whole && <div className="md:col-span-2">{half(report.whole, "Whole match")}</div>}
        </div>

        <div className={`${card} p-4`}>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.14em] text-white/50">Our players{report.second ? ": ground covered, first half → second half" : ": ground covered and top speed"}</p>
          <div className="grid gap-x-6 sm:grid-cols-2">{mine.slice(0, 14).map((p) => (
            <div key={p.id} className="flex items-center gap-3 border-t border-white/[.07] py-2"><span className="size-2.5 " style={{ background: col(p.team) }} />
              <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{name(p.id)}</span>
              <span className={`${num} text-base font-bold`}>{(p.a.distance / 1000).toFixed(2)}{p.b && <span className="text-white/40"> → {(p.b.distance / 1000).toFixed(2)}</span>}<span className="ml-1 text-xs font-medium text-white/40">km</span></span>
              {(() => { const c = credit(p.id); return c && (c.shots || c.goals || c.keyPasses) ? <span className="hidden text-xs text-[#c9f53b] sm:inline">{[c.goals && `${c.goals} goal${c.goals === 1 ? "" : "s"}`, c.shots && `${c.shots} shot${c.shots === 1 ? "" : "s"}`, c.keyPasses && `${c.keyPasses} key pass${c.keyPasses === 1 ? "" : "es"}`].filter(Boolean).join(" · ")}</span> : null; })()}
              <span className="w-16 text-right text-xs text-white/45">top {Math.round(Math.max(p.a.top, p.b?.top ?? 0))} km/h</span></div>))}
            {mine.length === 0 && <p className="text-sm text-white/50">No players measured yet.</p>}</div>
        </div>
      </div>
    </div>
  );
}
