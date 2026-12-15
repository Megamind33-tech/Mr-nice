"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, Flag, Lightbulb, Scissors, Send, Tag, UserRound } from "lucide-react";
import { fmtClock } from "@/lib/analysis";
import { TEAM_COLOR, type AnalysisDoc } from "@/lib/analysis-lenses";
import { approachOf, readGame, type Finding, type Insights, type TeamRead } from "@/lib/analysis-insights";
import { countEvents, detectEvents, EVENT_LABEL, setUpPass } from "@/lib/analysis-events";
import { drawPitch } from "./pitch-draw";

const num = "font-[family-name:var(--font-display)] tabular-nums";
const card = "border border-white/[.08] bg-[#0a0e14] shadow-[inset_0_2px_0_rgba(201,245,59,.5)] [clip-path:polygon(0_0,calc(100%-18px)_0,100%_18px,100%_100%,0_100%)]";
const label = "flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.16em] text-white/55";
const ghost = "inline-flex h-8 items-center justify-center gap-1.5 rounded-[2px] border border-white/15 bg-white/[.06] px-3 text-[12px] font-bold uppercase tracking-wider text-white/85 transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-[#c9f53b]";

export type TagBoardItem = { label: string; key: string; color: string; ours: boolean };
export const BOARD: TagBoardItem[] = [
  { label: "Attack", key: "1", color: "#22c55e", ours: true },
  { label: "Chance", key: "2", color: "#c9f53b", ours: true },
  { label: "Goal", key: "3", color: "#a855f7", ours: true },
  { label: "High press", key: "4", color: "#f43f5e", ours: true },
  { label: "Defence", key: "5", color: "#38bdf8", ours: true },
  { label: "Counter", key: "6", color: "#f59e0b", ours: true },
  { label: "Recovery", key: "7", color: "#10b981", ours: true },
  { label: "Turnover", key: "8", color: "#ef4444", ours: true },
  { label: "Set piece", key: "9", color: "#14b8a6", ours: true },
  { label: "Opp chance", key: "0", color: "#fb923c", ours: false },
];
const EXTRA: Record<string, string> = { "key pass": "#e879f9", assist: "#c9f53b" };
export const colourOfTag = (labelText: string) => BOARD.find((b) => b.label.toLowerCase() === labelText.toLowerCase())?.color ?? EXTRA[labelText.toLowerCase()] ?? "#38bdf8";

function Bar({ name, a, b, fmt = (v: number) => String(Math.round(v)), better = "high" }: { name: string; a: number | null; b: number | null; fmt?: (v: number) => string; better?: "high" | "low" | "none" }) {
  const av = a ?? 0, bv = b ?? 0, tot = av + bv || 1;
  const win = better === "none" || av === bv ? -1 : (better === "high" ? av > bv : av < bv) ? 0 : 1;
  return (
    <div className="py-1.5">
      <div className="flex items-baseline justify-between"><span className={`${num} text-xl font-bold ${win === 0 ? "text-white" : "text-white/55"}`}>{a === null ? "–" : fmt(av)}</span>
        <span className="text-[11px] font-bold uppercase tracking-[.14em] text-white/50">{name}</span>
        <span className={`${num} text-xl font-bold ${win === 1 ? "text-white" : "text-white/55"}`}>{b === null ? "–" : fmt(bv)}</span></div>
      <div className="mt-1 flex h-1.5 gap-0.5"><div className="flex flex-1 justify-end bg-white/[.06]"><div style={{ width: `${(av / tot) * 100}%`, background: TEAM_COLOR[0] }} /></div><div className="flex-1 bg-white/[.06]"><div style={{ width: `${(bv / tot) * 100}%`, background: TEAM_COLOR[1] }} /></div></div>
    </div>
  );
}

function Momentum({ data, total }: { data: Insights["momentum"]; total: number }) {
  const max = Math.max(12, Math.ceil(total / 60));
  return (
    <div>
      <div className="relative flex h-24 items-center gap-[2px]">
        <span className="absolute inset-x-0 top-1/2 h-px bg-white/15" />
        {Array.from({ length: max }, (_, w) => { const m = data.find((d) => d.t === w * 60)?.v ?? 0;
          return <div key={w} className="relative h-full flex-1" title={`${w}-${w + 1} min`}><span className="absolute inset-x-0" style={{ [m >= 0 ? "bottom" : "top"]: "50%", height: `${Math.abs(m) * 50}%`, background: m >= 0 ? TEAM_COLOR[0] : TEAM_COLOR[1] }} /></div>; })}
      </div>
      <div className="mt-1 flex justify-between text-[10px] font-bold uppercase tracking-[.14em] text-white/40"><span>0&apos;</span><span>Game momentum: who is pushing the other back</span><span>{max}&apos;</span></div>
    </div>
  );
}

function Locations({ doc, ins, mode }: { doc: AnalysisDoc; ins: Insights; mode: "passes" | "balls" | "forward" }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c || !doc.pitch) return;
    const w = c.width, h = c.height, m = 12, g = c.getContext("2d")!;
    g.clearRect(0, 0, w, h); g.fillStyle = "#0a0d12"; g.fillRect(0, 0, w, h); drawPitch(g, m, m, w - 2 * m, h - 2 * m);
    const X = (x: number) => m + (x / doc.pitch!.length) * (w - 2 * m), Y = (y: number) => m + (y / doc.pitch!.width) * (h - 2 * m);
    if (mode === "balls") {
      for (const o of ins.turnovers) { g.fillStyle = TEAM_COLOR[o.loser] + "cc"; g.beginPath(); g.arc(X(o.x), Y(o.y), 6, 0, 7); g.fill(); g.strokeStyle = "#ef4444"; g.lineWidth = 2; g.stroke(); }
      return;
    }
    g.lineCap = "round";
    for (const p of ins.passes) {
      if (mode === "forward" && p.kind !== "forward") continue;
      g.strokeStyle = TEAM_COLOR[p.team] + (p.kind === "forward" ? "ee" : "66"); g.lineWidth = p.kind === "forward" ? 2.2 : 1.2;
      g.beginPath(); g.moveTo(X(p.from[0]), Y(p.from[1])); g.lineTo(X(p.to[0]), Y(p.to[1])); g.stroke();
      g.fillStyle = TEAM_COLOR[p.team]; g.beginPath(); g.arc(X(p.to[0]), Y(p.to[1]), 2.6, 0, 7); g.fill();
    }
  }, [doc, ins, mode]);
  return <canvas ref={ref} width={720} height={430} className="w-full ring-1 ring-white/15" aria-label={mode === "balls" ? "Where the ball was lost" : "Pass map"} />;
}

function FindingCard({ f, name, onSeek, onClip }: { f: Finding; name: string; onSeek: (a: number, b: number) => void; onClip: (f: Finding) => void }) {
  const good = f.kind === "strength";
  return (
    <li className={`border-l-[3px] bg-white/[.04] p-3 ${good ? "border-emerald-400" : "border-rose-400"}`}>
      <p className="flex items-center gap-2 text-[15px] font-bold"><span className={`text-[10px] font-extrabold uppercase tracking-[.16em] ${good ? "text-emerald-300" : "text-rose-300"}`}>{good ? "Strength" : "Weakness"}</span>{f.title}</p>
      <p className="mt-1 text-[13.5px] leading-snug text-white/70">{f.detail}</p>
      {f.evidence.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5"><span className="text-[11px] font-semibold uppercase tracking-wider text-white/40">See it</span>
          {f.evidence.map((t) => <button key={t} type="button" className={`${ghost} !h-7 !px-2.5 ${num}`} onClick={() => onSeek(Math.max(0, t - 3), t + 7)}>{fmtClock(t)}</button>)}
          <button type="button" className={`${ghost} !h-7 text-[#c9f53b]`} onClick={() => onClip(f)} title={`Save these as clips for ${name}`}><Scissors className="size-3.5" />Save as clips</button></div>
      )}
    </li>
  );
}

function TeamCol({ title, colour, ins, tm, doc, onSeek, onClip, flip }: { title: string; colour: string; ins: Insights; tm: number; doc: AnalysisDoc; onSeek: (a: number, b: number) => void; onClip: (f: Finding) => void; flip?: boolean }) {
  const fs = ins.findings.filter((f) => f.team === tm);
  const weak = fs.filter((f) => f.kind === "weakness"), strong = fs.filter((f) => f.kind === "strength");
  const ordered = flip ? [...weak, ...strong] : [...strong, ...weak];
  void doc;
  return (
    <div className={`${card} p-4`}>
      <p className={label}><span className="h-2.5 w-[3px]" style={{ background: colour }} />{title}</p>
      <p className="mt-1 text-[13px] text-white/60">{approachOf(ins, tm) || "Not enough play to read the approach yet."}</p>
      {flip && weak.length > 0 && <p className="mt-3 text-[12px] font-bold uppercase tracking-[.14em] text-[#c9f53b]">Where to hurt them</p>}
      <ul className="mt-2 space-y-2">{ordered.length ? ordered.map((f, i) => <FindingCard key={i} f={f} name={title} onSeek={onSeek} onClip={onClip} />) : <li className="text-sm text-white/50">Nothing stands out yet. More footage gives a clearer read.</li>}</ul>
    </div>
  );
}

function PlayerHeat({ heat, colour }: { heat: number[][]; colour: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const w = c.width, h = c.height, m = 10, g = c.getContext("2d")!;
    g.fillStyle = "#0a0d12"; g.fillRect(0, 0, w, h); drawPitch(g, m, m, w - 2 * m, h - 2 * m);
    const gy = heat.length, gx = heat[0]?.length ?? 0, mx = Math.max(1, ...heat.flat());
    const cw = (w - 2 * m) / gx, ch = (h - 2 * m) / gy;
    for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { const v = heat[j][i] / mx; if (v <= 0) continue; g.fillStyle = `hsla(${(1 - v) * 220 + (v > 0.6 ? 0 : 0)}, 95%, 55%, ${0.15 + v * 0.6})`; g.fillRect(m + i * cw, m + j * ch, cw + 0.5, ch + 0.5); }
    void colour;
  }, [heat, colour]);
  return <canvas ref={ref} width={480} height={290} className="w-full ring-1 ring-white/15" aria-label="Heatmap" />;
}

type Tab = "dashboard" | "insights" | "moments" | "players" | "board";
export function AnalystPanel({ dismissed, onDismiss, onRestore, onShare, onSharePlaylist, doc, own, period, name, mapped, nameOf, onSeek, onClip, onTag, tagCounts, lead, setLead }: {
  dismissed: string[]; onDismiss: (id: string) => void; onRestore: (id: string) => void; onShare: (label: string, a: number, b: number, note: string, forPlayer?: string) => void; onSharePlaylist: (items: { label: string; a: number; b: number; note: string }[], forPlayer?: string) => void; doc: AnalysisDoc; own: number; period: [number, number]; name: (id: number) => string; mapped: (id: number) => boolean; nameOf: (id: number) => string;
  onSeek: (a: number, b: number) => void; onClip: (label: string, at: number[], note: string) => void; onTag: (item: TagBoardItem) => void; tagCounts: Record<string, number>; lead: number; setLead: (n: number) => void;
}) {
  const [tab, setTab] = useState<Tab>("dashboard");
  const [mode, setMode] = useState<"passes" | "forward" | "balls">("passes");
  const [pid, setPid] = useState<number | null>(null);
  const events = useMemo(() => detectEvents(doc, period[0], period[1]), [doc, period]);
  const ins = useMemo(() => readGame(doc, period[0], period[1], dismissed), [doc, period, dismissed]);
  const total = (doc.frames.at(-1)?.t ?? 0) + 1;
  useEffect(() => {
    if (tab !== "board") return;
    const on = (e: KeyboardEvent) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      const item = BOARD.find((b) => b.key === e.key);
      if (item) { e.preventDefault(); onTag(item); }
    };
    window.addEventListener("keydown", on); return () => window.removeEventListener("keydown", on);
  }, [tab, onTag]);
  void name; void mapped;
  const kept = events.filter((e) => !dismissed.includes(e.id));
  const cm = countEvents(kept, own), co = countEvents(kept, 1 - own);
  if (!ins) return null;
  const assists = (tm: number) => kept.filter((e) => e.kind === "goal" && e.team === tm && setUpPass(e, ins.passes)).length;
  // A goal is also a shot, so key passes count shots only.
  const keyPasses = (tm: number) => kept.filter((e) => e.kind === "shot" && e.team === tm && setUpPass(e, ins.passes)).length;
  const me = ins.teams[own], op = ins.teams[1 - own];
  const tabs: [Tab, string, typeof BarChart3][] = [["dashboard", "Dashboard", BarChart3], ["insights", "Read of the game", Lightbulb], ["moments", "Goals & set pieces", Flag], ["players", "Player reports", UserRound], ["board", "Tag board", Tag]];
  const pct = (a: TeamRead, v: number) => (a.passes ? (v / a.passes) * 100 : null);
  const roster = Object.entries(doc.pitch!.stats).filter(([id]) => doc.tracks[id]?.role === "player").map(([id, s]) => ({ id: Number(id), s, team: doc.pitch!.teams[id] })).filter((r) => r.team === own).sort((a, b) => b.s.distance_m - a.s.distance_m);
  const sel = roster.find((r) => r.id === pid) ?? roster[0];
  const phys = sel ? doc.pitch!.physical?.players?.[String(sel.id)] : undefined;
  const mine = (p: { by: number; rcv: number }) => sel && (p.by === sel.id || p.rcv === sel.id);
  void mine;
  const made = sel ? ins.passes.filter((p) => p.by === sel.id) : [], got = sel ? ins.passes.filter((p) => p.rcv === sel.id) : [];
  const lostB = sel ? ins.turnovers.filter((o) => o.by === sel.id) : [], wonB = sel ? ins.turnovers.filter((o) => o.won === sel.id) : [];
  const shotsBy = sel ? kept.filter((e) => (e.kind === "shot" || e.kind === "goal") && e.by === sel.id) : [];
  const shotCount = shotsBy.filter((e) => e.kind === "shot").length;
  // The pass that put the shooter on the ball in the 8 s before the shot. A pass before a goal is an assist, before any other shot a key pass.
  const setUp = sel ? kept.filter((e) => e.kind === "shot" && setUpPass(e, ins.passes)?.by === sel.id) : [];
  const isGoal = (e: { t: number; team: number | null }) => kept.some((g) => g.kind === "goal" && g.t === e.t && g.team === e.team);
  const clipFinding = (f: Finding) => onClip(f.title, f.evidence, f.detail);

  return (
    <section className={`${card} mt-4 p-4`} aria-label="Analyst">
      <div className="flex flex-wrap items-center gap-x-1 gap-y-2 border-b border-white/10 pb-3">
        {tabs.map(([id, text, Icon]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`inline-flex h-10 items-center gap-2 px-4 text-[13px] font-bold uppercase tracking-[.12em] transition focus-visible:outline-2 focus-visible:outline-[#c9f53b] ${tab === id ? "bg-[#c9f53b] text-black" : "text-white/65 hover:bg-white/[.07] hover:text-white"}`}><Icon className="size-4" />{text}</button>)}
        <span className="ml-auto text-[11px] text-white/40">Estimated from video tracking. Check the clips before acting on a number.</span>
      </div>

      {!ins.measured && <p className="mt-4 border-l-[3px] border-amber-400 bg-amber-400/10 px-3 py-2 text-sm text-amber-100">The ball was hardly seen in this part of the video, so possession, passes and counter-attacks are low or missing. Player running numbers are still reliable. A wide, high camera angle gives the best read.</p>}

      {tab === "dashboard" && (
        <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <div>
            <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-wider"><i className="size-2.5" style={{ background: TEAM_COLOR[own] }} />Us{me.formation && <b className="text-white/55"> · {me.formation}</b>}</span>
              <span className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-wider">Them{op.formation && <b className="text-white/55"> · {op.formation}</b>}<i className="size-2.5" style={{ background: TEAM_COLOR[1 - own] }} /></span></div>
            <Bar name="Goals" a={cm.goals} b={co.goals} />
            <Bar name="Assists" a={assists(own)} b={assists(1 - own)} />
            <Bar name="Key passes (before a shot)" a={keyPasses(own)} b={keyPasses(1 - own)} />
            <Bar name="Shots (incl. goals)" a={cm.shots} b={co.shots} />
            <Bar name="Corners" a={cm.corners} b={co.corners} />
            {([["Throw-ins", "throwIns"], ["Goal kicks", "goalKicks"], ["Free kicks", "freeKicks"], ["Penalties", "penalties"], ["Kick-offs", "kickOffs"]] as const).filter(([, k]) => cm[k] + co[k] > 0).map(([n, k]) => <Bar key={k} name={n} a={cm[k]} b={co[k]} better="none" />)}
            <Bar name="Possession %" a={me.possession === null ? null : me.possession * 100} b={op.possession === null ? null : op.possession * 100} />
            <Bar name="Passes" a={me.passes} b={op.passes} />
            <Bar name="Forward passes %" a={pct(me, me.forward)} b={pct(op, op.forward)} />
            <Bar name="Balls won back" a={me.regained} b={op.regained} />
            <Bar name="Won high up the pitch" a={me.regainedHigh} b={op.regainedHigh} />
            <Bar name="Balls lost" a={me.lost} b={op.lost} better="low" />
            <Bar name="Lost in own third" a={me.lostOwnThird} b={op.lostOwnThird} better="low" />
            <Bar name="Final-third entries" a={me.entries} b={op.entries} />
            <Bar name="Counter-attacks" a={me.counters} b={op.counters} />
            <Bar name="Distance (km)" a={me.distanceKm} b={op.distanceKm} fmt={(v) => v.toFixed(2)} />
            <Bar name="High-speed running (km)" a={me.highIntensityKm} b={op.highIntensityKm} fmt={(v) => v.toFixed(2)} />
            <Bar name="Sprints" a={me.sprints} b={op.sprints} />
            <Bar name="Defensive line (m from goal)" a={me.lineHeight} b={op.lineHeight} better="none" />
            <Bar name="Team length (m)" a={me.depth} b={op.depth} better="none" />
            <Bar name="Team width (m)" a={me.width} b={op.width} better="none" />
          </div>
          <div className="space-y-4">
            <Momentum data={ins.momentum} total={total} />
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2"><span className={label}><span className="h-2.5 w-[3px] bg-[#c9f53b]" />Pitch locations</span>
                {([["passes", "All passes"], ["forward", "Forward passes"], ["balls", "Where balls were lost"]] as const).map(([m, t]) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`${ghost} ${mode === m ? "!bg-[#c9f53b] !text-black" : ""}`}>{t}</button>)}</div>
              <Locations doc={doc} ins={ins} mode={mode} />
            </div>
          </div>
        </div>
      )}

      {tab === "insights" && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <TeamCol title="Our team" colour={TEAM_COLOR[own]} ins={ins} tm={own} doc={doc} onSeek={onSeek} onClip={clipFinding} />
          <TeamCol title="The opponent: how to beat them" colour={TEAM_COLOR[1 - own]} ins={ins} tm={1 - own} doc={doc} onSeek={onSeek} onClip={clipFinding} flip />
        </div>
      )}

      {tab === "moments" && (
        <div className="mt-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[own, 1 - own].map((tm) => { const c = countEvents(events.filter((e) => !dismissed.includes(e.id)), tm); return (
            <div key={tm} className="border-l-[3px] bg-white/[.04] p-3" style={{ borderColor: TEAM_COLOR[tm] }}>
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/55">{tm === own ? "Our team" : "Opponent"}</p>
              <p className={`${num} mt-1 text-2xl font-bold text-white`}>{c.goals} <span className="text-sm font-semibold text-white/55">goals</span> · {c.shots} <span className="text-sm font-semibold text-white/55">shots</span></p>
              <p className="mt-1 text-xs text-white/60">{c.corners} corners · {c.throwIns} throw-ins · {c.goalKicks} goal kicks · {c.freeKicks} free kicks · {c.penalties} penalties</p></div>); })}</div>
          <p className="mt-3 text-sm text-white/65">Found from where the ball and players were. Watch each one, then keep it or remove it. Kept moments can be saved as clips.</p>
          <ul className="mt-2 divide-y divide-white/10">{events.filter((e) => !dismissed.includes(e.id)).map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-2 py-2">
              <span className="w-14 text-sm font-bold tabular-nums text-white/70">{fmtClock(e.t)}</span>
              <span className="px-2 py-0.5 text-[12px] font-extrabold uppercase text-black" style={{ background: e.team === null ? "#94a3b8" : TEAM_COLOR[e.team] }}>{EVENT_LABEL[e.kind]}</span>
              <span className="min-w-0 flex-1 text-sm text-white/70">{e.note}<span className="ml-2 text-[11px] text-white/40">{Math.round(e.confidence * 100)}% sure</span></span>
              <button type="button" className={ghost} onClick={() => onSeek(e.t - 4, e.t + 8)}>Watch</button>
              <button type="button" className={`${ghost} text-[#c9f53b]`} onClick={() => onClip(EVENT_LABEL[e.kind], [e.t], e.note)}><Scissors className="size-3.5" />Save clip</button>
              <button type="button" className={ghost} onClick={() => onDismiss(e.id)} aria-label={`Remove ${EVENT_LABEL[e.kind]} at ${fmtClock(e.t)}`}>Not right</button></li>))}</ul>
          {events.some((e) => dismissed.includes(e.id)) && (
            <details className="mt-3">
              <summary className="cursor-pointer select-none text-[13px] font-semibold text-white/60 hover:text-white">Removed ({events.filter((e) => dismissed.includes(e.id)).length})</summary>
              <ul className="mt-1 divide-y divide-white/10">{events.filter((e) => dismissed.includes(e.id)).map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-2 py-2">
                  <span className="w-14 text-sm font-bold tabular-nums text-white/50">{fmtClock(e.t)}</span>
                  <span className="min-w-0 flex-1 text-sm text-white/50">{EVENT_LABEL[e.kind]}. {e.note}</span>
                  <button type="button" className={ghost} onClick={() => onRestore(e.id)} aria-label={`Put back ${EVENT_LABEL[e.kind]} at ${fmtClock(e.t)}`}>Put back</button></li>))}</ul>
            </details>)}
          {!events.filter((e) => !dismissed.includes(e.id)).length && <p className="mt-3 text-sm text-white/55">Nothing found in this part of the video. The ball needs to be visible for shots and set pieces to be found.</p>}
        </div>
      )}
      {tab === "players" && (
        <div className="mt-4 grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
          <ul className="max-h-[520px] space-y-1 overflow-auto pr-1">{roster.map((r) => <li key={r.id}><button type="button" aria-pressed={sel?.id === r.id} onClick={() => setPid(r.id)} className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[14px] font-semibold transition ${sel?.id === r.id ? "bg-[#c9f53b] text-black" : "bg-white/[.05] text-white/85 hover:bg-white/10"}`}><span className="truncate">{nameOf(r.id)}</span><span className={`${num} text-sm`}>{(r.s.distance_m / 1000).toFixed(1)}</span></button></li>)}</ul>
          {sel && (
            <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
              <div>
                <h3 className={`${num} text-3xl font-bold uppercase leading-none tracking-wide`}>{nameOf(sel.id)}</h3>
                <p className="mt-1 text-xs text-white/45">Whole match. Pass and ball numbers follow the period filter above.</p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {([["Distance", `${(sel.s.distance_m / 1000).toFixed(2)}`, "km"], ["Top speed", `${Math.round(sel.s.top_speed_kmh)}`, "km/h"], ["Sprints", `${sel.s.sprints}`, ""], ["High speed", phys ? `${Math.round(phys.high_intensity_m)}` : "–", "m"], ["Accelerations", phys ? `${phys.accelerations}` : "–", ""], ["Power", phys ? `${phys.avg_power_wkg}` : "–", "W/kg"],
                    ["Passes", `${made.length}`, ""], ["Forward", `${made.length ? Math.round((made.filter((p) => p.kind === "forward").length / made.length) * 100) : 0}`, "%"], ["Received", `${got.length}`, ""], ["Balls won", `${wonB.length}`, ""], ["Balls lost", `${lostB.length}`, ""], ["Shots", `${shotCount}`, ""], ["Goals", `${shotsBy.filter((e) => e.kind === "goal").length}`, ""], ["Assists", `${setUp.filter(isGoal).length}`, ""], ["Key passes", `${setUp.length}`, ""], ["Time on pitch", `${Math.round(sel.s.seconds / 60)}`, "min"]] as const).map(([k, v, u]) => (
                    <div key={k} className="border border-white/[.08] bg-white/[.03] px-2.5 py-2"><p className="text-[10px] font-bold uppercase tracking-[.14em] text-white/45">{k}</p><p className={`${num} text-[28px] font-bold leading-none`}>{v}<span className="ml-1 text-xs font-semibold text-white/45">{u}</span></p></div>))}
                </div>
                {setUp.length > 0 && (
                  <div className="mt-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className={label}>Key passes by {nameOf(sel.id)}</p>
                      <button type="button" className={`${ghost} !h-7 text-[#c9f53b]`} title={`One link that plays all of ${nameOf(sel.id)}'s key passes in a row`} onClick={() => onSharePlaylist(setUp.map((e) => { const p = setUpPass(e, ins.passes); return { label: isGoal(e) ? "Assist" : "Key pass", a: (p?.t ?? e.t) - 3, b: e.t + 5, note: `${nameOf(sel.id)} found ${nameOf(e.by as number)}, who ${isGoal(e) ? "scored" : "took a shot"} soon after.` }; }), nameOf(sel.id))}><Send className="size-3.5" />Send all ({setUp.length})</button></div>
                    <ul className="mt-2 flex flex-wrap gap-2">{setUp.map((e) => { const p = setUpPass(e, ins.passes); return (
                      <li key={e.id} className="flex gap-1"><button type="button" onClick={() => onSeek((p?.t ?? e.t) - 3, e.t + 5)} title={`${EVENT_LABEL[e.kind]} for ${nameOf(e.by as number)}. Watch it`} className={`${ghost} !h-8 gap-2`}>
                        <span className="tabular-nums">{fmtClock(p?.t ?? e.t)}</span><span className="px-1.5 text-[11px] font-extrabold uppercase text-black" style={{ background: isGoal(e) ? "#c9f53b" : TEAM_COLOR[own] }}>{isGoal(e) ? "Assist" : "Key pass"}</span></button>
                        <button type="button" className={`${ghost} !h-8 text-[#c9f53b]`} title={`Make a link to send ${nameOf(sel.id)} this clip`} onClick={() => onShare(isGoal(e) ? "Assist" : "Key pass", (p?.t ?? e.t) - 3, e.t + 5, `${nameOf(sel.id)} found ${nameOf(e.by as number)}, who ${isGoal(e) ? "scored" : "took a shot"} soon after. Watch where the pass was played from and how the space opened.`, nameOf(sel.id))}><Send className="size-3.5" />Send</button></li>); })}</ul></div>)}
                {phys && (() => { const b = phys.bands_m, tot = Object.values(b).reduce((x, y) => x + y, 0) || 1; const cols = ["#64748b", "#38bdf8", "#22c55e", "#f59e0b", "#ef4444"]; return (
                  <div className="mt-4"><p className={label}>Speed zones</p><div className="mt-2 flex h-3 overflow-hidden">{Object.entries(b).map(([k, v], i) => <span key={k} title={`${k}: ${Math.round(v)} m`} style={{ width: `${(v / tot) * 100}%`, background: cols[i] }} />)}</div>
                    <div className="mt-1.5 flex flex-wrap gap-x-3 text-[11px] text-white/55">{Object.entries(b).map(([k, v], i) => <span key={k}><i className="mr-1 inline-block size-2" style={{ background: cols[i] }} />{k} {Math.round(v)} m</span>)}</div></div>); })()}
              </div>
              <div><p className={`${label} mb-2`}>Where {nameOf(sel.id)} played</p><PlayerHeat heat={sel.s.heat} colour={TEAM_COLOR[own]} /></div>
            </div>
          )}
        </div>
      )}

      {tab === "board" && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-3"><p className="text-sm text-white/65">Tap a button, or press its number key, while the video plays. A clip is saved around the moment.</p>
            <label className="ml-auto flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-white/55">Clip length
              <select value={lead} onChange={(e) => setLead(Number(e.target.value))} className="h-8 rounded-[2px] border !border-white/15 !bg-[#10141b] px-2 text-sm font-semibold !text-white [color-scheme:dark]">{[3, 5, 8, 12].map((n) => <option key={n} value={n}>{n} s before, {n} s after</option>)}</select></label></div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{BOARD.map((b) => (
            <button key={b.label} type="button" onClick={() => onTag(b)} className="relative flex h-20 flex-col items-start justify-between p-3 text-left text-black transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-white" style={{ background: b.color, clipPath: "polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%)" }}>
              <span className="text-[17px] font-extrabold uppercase leading-none">{b.label}</span>
              <span className="flex w-full items-end justify-between"><kbd className="bg-black/25 px-1.5 text-[11px] font-bold text-white">{b.key}</kbd><span className={`${num} text-3xl font-bold leading-none`}>{tagCounts[b.label] ?? 0}</span></span></button>))}</div>
        </div>
      )}
    </section>
  );
}
