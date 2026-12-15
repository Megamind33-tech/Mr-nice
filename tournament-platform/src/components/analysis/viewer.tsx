"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ClipboardList, PenTool, Download, Share2, Flame, Gauge, Hexagon, LayoutGrid, Lock, Pause, Play, Repeat2, Route, Scan, Tag, Target, Users, Zap, type LucideIcon } from "lucide-react";
import { addTag, deleteTag, mapTrack, saveDismissedEvents, saveDrawings, setOwnTeam, sharePlaylist, shareTag, unsharePlaylist, unshareTag } from "@/app/actions/analysis";
import { TAG_PRESETS, frameAt, fmtClock } from "@/lib/analysis";
import { NEUTRAL, TEAM_COLOR, attackDirection, controlGrid, pressers, speedColor, teamShape, trail, type AnalysisDoc } from "@/lib/analysis-lenses";
import { Calibrate } from "./calibrate";
import { HalftimeReport } from "./halftime";
import { AnalystPanel, colourOfTag, type TagBoardItem } from "./analyst";
import { readGame } from "@/lib/analysis-insights";
import { EVENT_LABEL, detectEvents, setUpPass } from "@/lib/analysis-events";
import { COLORS, autoMoment, drawAll, playerAt, suggest, type Draw, type Suggestion } from "@/lib/analysis-draw";
import { DrawBar, type Tool } from "./draw-bar";
import { drawPitch } from "./pitch-draw";
import { figuresOf, readiness, readinessText } from "@/lib/analysis-readiness";

type Tag = { id: string; startSec: number; endSec: number; label: string; note: string; trackId: number | null; shareToken: string | null; playlistToken?: string | null };
type Squad = { id: string; name: string; shirt: number | null };
type Job = { id: string; title: string; ownTeam: number | null; halftimeSec: number | null; drawings: Draw[]; dismissedEvents: string[]; reportToken?: string | null; matchId?: string | null; mapping: Record<string, string>; calibration: { keyframes: { frame: number; points: { v: number; x: number; y: number }[] }[] } | null; status: string };

const LENSES: { id: string; label: string; icon: LucideIcon; metres: boolean; hint: string }[] = [
  { id: "players", label: "Players", icon: Users, metres: false, hint: "A ring under every player, in team colours" },
  { id: "labels", label: "Names", icon: Tag, metres: false, hint: "A name tag on every player" },
  { id: "boxes", label: "Boxes", icon: Scan, metres: false, hint: "The raw detection boxes" },
  { id: "trails", label: "Trails", icon: Route, metres: false, hint: "Where everyone has just run" },
  { id: "speed", label: "Speed", icon: Gauge, metres: true, hint: "Running speed in km/h, coloured cool to hot" },
  { id: "possession", label: "Possession", icon: Target, metres: true, hint: "Who has the ball, and the link to it" },
  { id: "pressing", label: "Pressing", icon: Zap, metres: true, hint: "Opponents closing down the ball carrier" },
  { id: "spaces", label: "Spaces", icon: LayoutGrid, metres: true, hint: "Which team controls which part of the pitch" },
  { id: "shape", label: "Shape", icon: Hexagon, metres: true, hint: "Team outline and the defensive line" },
  { id: "recoveries", label: "Recoveries", icon: Repeat2, metres: true, hint: "Where the ball was won back" },
  { id: "heat", label: "Heatmap", icon: Flame, metres: true, hint: "Where the selected player spent the game" },
];
const SCENES: { id: string; q: string; sub: string; lenses: string[]; metres: boolean }[] = [
  { id: "overview", q: "Show me the game", sub: "Players and who has the ball", lenses: ["players", "possession"], metres: false },
  { id: "attack", q: "How are we attacking?", sub: "Our shape and the space we own", lenses: ["players", "shape", "spaces"], metres: true },
  { id: "defend", q: "How are we defending?", sub: "Pressing and our back line", lenses: ["players", "pressing", "shape"], metres: true },
  { id: "speed", q: "Who is working hardest?", sub: "Running speed and where they ran", lenses: ["players", "speed", "trails"], metres: true },
  { id: "won", q: "Where do we win the ball?", sub: "Every recovery, marked", lenses: ["players", "recoveries", "possession"], metres: true },
];
const LIME = "#c9f53b";
const num = "font-[family-name:var(--font-display)] tabular-nums";
const card = "border border-white/[.08] bg-[#0a0e14] shadow-[inset_0_2px_0_rgba(201,245,59,.5)] [clip-path:polygon(0_0,calc(100%-18px)_0,100%_18px,100%_100%,0_100%)]";
const ghost = "inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] border border-white/15 bg-white/[.06] px-3.5 text-sm font-semibold text-white/90 transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-[#c9f53b]";
const lime = "inline-flex h-10 items-center justify-center gap-1.5 rounded-[2px] bg-[#c9f53b] px-4 text-sm font-bold text-black transition hover:bg-[#d8ff55] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50";

function Tab({ id, label, n, cur, set }: { id: string; label: string; n?: number; cur: string; set: (id: never) => void }) {
  return (
    <button type="button" onClick={() => set(id as never)} aria-pressed={cur === id} className={`relative flex-1 px-3 py-3 text-[13px] font-semibold uppercase tracking-wider transition ${cur === id ? "text-white" : "text-white/45 hover:text-white/80"}`}>
      {label}{n !== undefined && <span className="ml-1.5 rounded-[2px] bg-white/10 px-1.5 text-[11px] text-white/70">{n}</span>}
      {cur === id && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-[#c9f53b]" />}
    </button>
  );
}
function Kpi({ label, value, unit, col }: { label: string; value: React.ReactNode; unit?: string; col?: string }) {
  return (
    <div className={`${card} px-3 py-2.5`}><p className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[.16em] text-white/50"><span className="h-2.5 w-[3px] bg-[#c9f53b]" />{label}</p>
      <p className={`${num} mt-1 text-[46px] font-bold leading-none`} style={col ? { color: col } : undefined}>{value}{unit && <span className="ml-1 text-sm font-semibold text-white/50">{unit}</span>}</p></div>
  );
}

export function AnalysisViewer({ job, tags: initialTags, squad, backHref = "/dashboard/analysis" }: { job: Job; tags: Tag[]; squad: Squad[]; backHref?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const radar = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const lane = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<AnalysisDoc | null>(null);
  const [loadError, setLoadError] = useState("");
  const [lenses, setLenses] = useState<Set<string>>(new Set(["players", "possession"]));
  const [sel, setSel] = useState<number | null>(null);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [tab, setTab] = useState<"moments" | "players" | "clips">("moments");
  const [tags, setTags] = useState(initialTags);
  const [calibrating, setCalibrating] = useState(false);
  const [drawings, setDrawings] = useState<Draw[]>(job.drawings ?? []);
  const [dismissed, setDismissed] = useState<string[]>(job.dismissedEvents ?? []);
  const restore = useCallback((id: string) => { const n = dismissed.filter((x) => x !== id); setDismissed(n); void saveDismissedEvents(job.id, n); }, [dismissed, job.id]);
  const dismiss = useCallback((id: string) => { if (dismissed.includes(id)) return; const n = [...dismissed, id]; setDismissed(n); void saveDismissedEvents(job.id, n); }, [dismissed, job.id]);
  const [drawMode, setDrawMode] = useState(false);
  const [tool, setTool] = useState<Tool>("arrow");
  const [color, setColor] = useState<string>(COLORS[0]);
  const [dur, setDur] = useState(5);
  const [textBox, setTextBox] = useState<{ x: number; y: number; px: number; py: number } | null>(null);
  const draft = useRef<{ kind: Draw["kind"]; pts: [number, number][]; ids?: number[] } | null>(null);
  const dirty = useRef(false);
  const keyApi = useRef<{ on: boolean; toggle: () => void; finish: () => void }>({ on: false, toggle: () => {}, finish: () => {} });
  const colorRef = useRef<string>(COLORS[0]);
  const drawingsRef = useRef<Draw[]>(job.drawings ?? []);
  useEffect(() => { colorRef.current = color; }, [color]);
  useEffect(() => { drawingsRef.current = drawings; }, [drawings]);
  useEffect(() => { if (!dirty.current) return; const h = setTimeout(() => { void saveDrawings(job.id, drawings); }, 700); return () => clearTimeout(h); }, [drawings, job.id]);
  const [report, setReport] = useState(false);
  const [half, setHalf] = useState<number | null>(job.halftimeSec);
  const [period, setPeriod] = useState<"all" | "first" | "second">("all");
  const [lead, setLead] = useState(5);
  const [toast, setToast] = useState("");
  const [shared, setShared] = useState<string | null>(null);
  const [own, setOwn] = useState<number | null>(job.ownTeam);
  const [mapping, setMapping] = useState(job.mapping);
  const [showReady, setShowReady] = useState(false);
  const [loop, setLoop] = useState<{ a: number; b: number } | null>(null);
  const [form, setForm] = useState({ label: "", note: "", a: 0, b: 5 });
  const [formError, setFormError] = useState("");

  useEffect(() => {
    let live = true;
    fetch(`/api/analysis/${job.id}/data`).then((r) => (r.ok ? r.json() : Promise.reject(new Error("not ready")))).then((d) => live && setDoc(d)).catch(() => live && setLoadError("The analysis could not be loaded yet."));
    return () => { live = false; };
  }, [job.id, job.status]);
  useEffect(() => { const v = videoRef.current; if (v && Number.isFinite(v.duration) && v.duration > 0) setDuration(v.duration); }, [doc]);

  const times = useMemo(() => Float64Array.from((doc?.frames ?? []).map((f) => f.t)), [doc]);
  const metres = !!doc?.pitch;
  // Whether the numbers will reach the players, kept live as figures are linked and the team is picked.
  const ready = useMemo(() => readinessText(readiness(figuresOf(doc), own, mapping, new Set(squad.map((p) => p.id)))), [doc, own, mapping, squad]);
  const nameOf = useCallback((id: number) => {
    const p = squad.find((s) => s.id === mapping[String(id)]);
    return p ? (p.shirt ? `${p.shirt} ${p.name.split(" ").slice(-1)[0]}` : p.name) : `#${id}`;
  }, [squad, mapping]);
  const mapped = useCallback((id: number) => !!mapping[String(id)], [mapping]);
  const getVideo = useCallback(() => videoRef.current, []);
  const toggle = (id: string) => setLenses((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  // ---- drawing -----------------------------------------------------------------------------------------------
  useEffect(() => {
    if (!doc) return;
    let raf = 0;
    const family = getComputedStyle(document.body).getPropertyValue("--font-display") || "system-ui";
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const v = videoRef.current, oc = overlay.current, box = wrap.current;
      if (!v || !oc || !box) return;
      const time = v.currentTime;
      if (loop && time >= loop.b) v.currentTime = loop.a;
      setT((p) => (Math.abs(p - time) > 0.15 ? time : p));
      const idx = frameAt(times, time);
      if (idx < 0) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = Math.round(box.clientWidth * dpr), ch = Math.round(box.clientHeight * dpr);
      if (oc.width !== cw || oc.height !== ch) { oc.width = cw; oc.height = ch; }
      const g = oc.getContext("2d")!;
      g.clearRect(0, 0, cw, ch);
      const k = cw / doc.video.width;
      const fr = doc.frames[idx], pf = doc.pitch?.frames[idx];
      const info = (id: number) => doc.tracks[String(id)];
      const teamOf = (id: number) => doc.pitch?.teams[String(id)] ?? info(id)?.team ?? null;
      const colour = (id: number) => (info(id)?.role === "referee" ? "#facc15" : teamOf(id) === null ? NEUTRAL : TEAM_COLOR[teamOf(id)!]);
      const feet = new Map(fr.tracks.map((r) => [r[0], { x: ((r[2] + r[4]) / 2) * k, y: r[5] * k, w: (r[4] - r[2]) * k, top: r[3] * k }]));
      const pill = (text: string, x: number, y: number, col: string, strong = false) => {
        g.font = `700 ${(strong ? 13 : 11.5) * dpr}px ${family}, system-ui, sans-serif`; g.textBaseline = "middle";
        const w = g.measureText(text).width + 18 * dpr, h = 18 * dpr;
        g.shadowBlur = 0; g.fillStyle = "rgba(8,10,15,.82)"; g.beginPath(); g.roundRect(x - w / 2, y, w, h, h / 2); g.fill();
        g.fillStyle = col; g.beginPath(); g.arc(x - w / 2 + 9 * dpr, y + h / 2, 3 * dpr, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#fff"; g.fillText(text, x - w / 2 + 16 * dpr, y + h / 2 + dpr * 0.5);
      };
      const ring = (x: number, y: number, rx: number, col: string, width: number, glow = 10) => {
        g.save(); g.shadowColor = col; g.shadowBlur = glow * dpr; g.strokeStyle = col; g.lineWidth = width * dpr;
        g.beginPath(); g.ellipse(x, y, rx, rx * 0.38, 0, 0, Math.PI * 2); g.stroke();
        g.globalAlpha = 0.16; g.fillStyle = col; g.fill(); g.restore();
      };

      if (lenses.has("trails")) {
        const dt = doc.video.stride / doc.video.fps; const back = Math.max(1, Math.round(3 / dt));
        for (const r of fr.tracks) {
          const col = colour(r[0]); let prev: [number, number] | null = null;
          for (let i = Math.max(0, idx - back); i <= idx; i++) {
            const row = doc.frames[i].tracks.find((q) => q[0] === r[0]); if (!row) continue;
            const p: [number, number] = [((row[2] + row[4]) / 2) * k, row[5] * k];
            if (prev) { g.strokeStyle = col; g.globalAlpha = 0.15 + 0.7 * ((i - (idx - back)) / back); g.lineWidth = 2.4 * dpr; g.lineCap = "round"; g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(p[0], p[1]); g.stroke(); }
            prev = p;
          }
          g.globalAlpha = 1;
        }
      }
      if (lenses.has("boxes")) for (const r of fr.tracks) { g.strokeStyle = colour(r[0]); g.lineWidth = (r[0] === sel ? 3 : 1.5) * dpr; g.strokeRect(r[2] * k, r[3] * k, (r[4] - r[2]) * k, (r[5] - r[3]) * k); }
      if (lenses.has("players") || lenses.has("speed")) {
        for (const r of fr.tracks) {
          const f = feet.get(r[0])!; const sp = pf?.p.find((q) => q[0] === r[0])?.[3];
          const col = lenses.has("speed") && sp !== undefined ? speedColor(sp) : colour(r[0]);
          ring(f.x, f.y, Math.max(8 * dpr, f.w * 0.62), r[0] === sel ? LIME : col, r[0] === sel ? 3.5 : 2.2, r[0] === sel ? 16 : 9);
        }
      }
      for (const r of fr.tracks) {
        const f = feet.get(r[0])!; const sp = pf?.p.find((q) => q[0] === r[0])?.[3]; const isSel = r[0] === sel;
        const parts = [lenses.has("labels") || isSel || mapped(r[0]) ? nameOf(r[0]) : "", lenses.has("speed") && sp !== undefined ? `${sp.toFixed(0)} km/h` : ""].filter(Boolean);
        if (parts.length) pill(parts.join("  "), f.x, f.y + 6 * dpr, isSel ? LIME : colour(r[0]), isSel);
        if (isSel) { g.save(); g.fillStyle = LIME; g.shadowColor = LIME; g.shadowBlur = 12 * dpr; g.beginPath(); const tx = f.x, ty = f.top - 10 * dpr; g.moveTo(tx - 7 * dpr, ty - 12 * dpr); g.lineTo(tx + 7 * dpr, ty - 12 * dpr); g.lineTo(tx, ty); g.closePath(); g.fill(); g.restore(); }
      }
      if (lenses.has("pressing") && pf && pf.c != null && feet.has(pf.c)) {
        const c = feet.get(pf.c)!; const ps = pf.p.map(([id, x, y]) => ({ id, x, y, team: teamOf(id) ?? -1 }));
        for (const l of pressers(ps, pf.c)) {
          const a = feet.get(l.id); if (!a) continue;
          const grd = g.createLinearGradient(a.x, a.y, c.x, c.y); grd.addColorStop(0, "rgba(244,63,94,.15)"); grd.addColorStop(1, "rgba(244,63,94,1)");
          g.save(); g.strokeStyle = grd; g.lineWidth = 3 * dpr; g.setLineDash([8 * dpr, 6 * dpr]); g.shadowColor = "#f43f5e"; g.shadowBlur = 8 * dpr; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(c.x, c.y); g.stroke(); g.restore();
          pill(`${l.dist.toFixed(1)} m`, (a.x + c.x) / 2, (a.y + c.y) / 2 - 9 * dpr, "#f43f5e");
        }
      }
      if (fr.ball) {
        const bx = fr.ball[0] * k, by = fr.ball[1] * k;
        if (lenses.has("possession") && pf?.c != null && feet.has(pf.c)) {
          const c = feet.get(pf.c)!; const pulse = 1 + 0.12 * Math.sin(performance.now() / 180);
          ring(c.x, c.y, Math.max(11 * dpr, c.w * 0.85) * pulse, LIME, 3.5, 22);
          g.save(); g.strokeStyle = LIME; g.globalAlpha = 0.7; g.lineWidth = 2 * dpr; g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(bx, by); g.stroke(); g.restore();
        }
        g.save(); g.shadowColor = "#fff"; g.shadowBlur = 14 * dpr; g.fillStyle = "#fff"; g.beginPath(); g.arc(bx, by, 5 * dpr, 0, Math.PI * 2); g.fill(); g.restore();
        if (fr.ball[2] === 0) { g.save(); g.strokeStyle = "rgba(255,255,255,.7)"; g.setLineDash([3 * dpr, 3 * dpr]); g.lineWidth = dpr; g.beginPath(); g.arc(bx, by, 10 * dpr, 0, Math.PI * 2); g.stroke(); g.restore(); }
      }
      if (lenses.has("recoveries") && doc.pitch) {
        const ev = doc.pitch.events.find((e) => e.kind === "recovery" && time >= e.t && time - e.t < 2.2);
        if (ev) { const a = Math.min(1, (2.2 - (time - ev.t)) * 2); g.save(); g.globalAlpha = a; g.fillStyle = "rgba(16,185,129,.95)"; g.beginPath(); g.roundRect(14 * dpr, 14 * dpr, 230 * dpr, 34 * dpr, 17 * dpr); g.fill(); g.fillStyle = "#fff"; g.font = `800 ${16 * dpr}px ${family}, system-ui`; g.textBaseline = "middle"; g.fillText(`BALL WON  ${nameOf(ev.track)}`, 30 * dpr, 31 * dpr); g.restore(); }
      }

      {
        const live = draft.current ? [{ id: "draft", kind: draft.current.kind === "zone" && draft.current.pts.length < 3 ? "free" : draft.current.kind, t: time - 1, dur: 60, color: colorRef.current, pts: draft.current.pts, ids: draft.current.ids } as Draw] : [];
        drawAll(g, { k, dpr, time, doc, idx, drawings: [...drawingsRef.current, ...live], font: family });
      }
      // ---- broadcast chrome (drawn into the canvas so exported video carries it) ----
      {
        const u = cw / 1000, f = (px: number, w = 700) => `${w} ${px * u}px ${family}, system-ui`;
        const tp = Math.round(14 * u), left = Math.round(14 * u);
        const label = lenses.size ? [...lenses].filter((x) => x !== "players").slice(0, 3).join(" · ").toUpperCase() : "";
        g.save(); g.textBaseline = "middle";
        g.font = f(15); const t1 = "MATCH ANALYSIS"; g.font = f(17, 800);
        const w1 = g.measureText(t1).width + 26 * u, h1 = 30 * u;
        g.fillStyle = "#c9f53b"; g.beginPath(); g.moveTo(left, tp); g.lineTo(left + w1 + 10 * u, tp); g.lineTo(left + w1, tp + h1); g.lineTo(left, tp + h1); g.closePath(); g.fill();
        g.fillStyle = "#0a0d12"; g.fillText(t1, left + 13 * u, tp + h1 / 2 + 1);
        g.font = f(16, 600); const t2 = job.title.toUpperCase().slice(0, 34); const w2 = g.measureText(t2).width + 24 * u;
        g.fillStyle = "rgba(8,10,14,.82)"; g.fillRect(left + w1 + 10 * u, tp, w2, h1); g.fillStyle = "#fff"; g.fillText(t2, left + w1 + 22 * u, tp + h1 / 2 + 1);
        const bh = 44 * u, by = ch - bh - 14 * u, bw = cw - 2 * left;
        const gr = g.createLinearGradient(left, 0, left + bw, 0); gr.addColorStop(0, "rgba(8,10,14,.92)"); gr.addColorStop(1, "rgba(8,10,14,.6)");
        g.fillStyle = gr; g.fillRect(left, by, bw, bh);
        g.fillStyle = "#c9f53b"; g.fillRect(left, by, 4 * u, bh);
        g.font = f(24, 700); g.fillStyle = "#fff"; g.textAlign = "left"; g.fillText(fmtClock(time), left + 18 * u, by + bh / 2 + 1);
        if (label) { g.font = f(13, 600); g.fillStyle = "rgba(255,255,255,.6)"; g.fillText(label, left + 100 * u, by + bh / 2 + 1); }
        const pp = doc.pitch?.possession;
        if (pp) {
          const bx = left + bw - 260 * u, bwid = 190 * u, by2 = by + bh / 2 - 4 * u;
          g.fillStyle = TEAM_COLOR[1]; g.fillRect(bx, by2, bwid, 8 * u); g.fillStyle = TEAM_COLOR[0]; g.fillRect(bx, by2, bwid * pp[0], 8 * u);
          g.font = f(15, 800); g.textAlign = "right"; g.fillStyle = "#fff"; g.fillText(`${Math.round(pp[0] * 100)}`, bx - 8 * u, by + bh / 2 + 1);
          g.textAlign = "left"; g.fillText(`${Math.round(pp[1] * 100)}`, bx + bwid + 8 * u, by + bh / 2 + 1);
          g.font = f(10, 700); g.textAlign = "center"; g.fillStyle = "rgba(255,255,255,.55)"; g.fillText("POSSESSION %", bx + bwid / 2, by + 8 * u);
        }
        g.restore();
      }
      const rc = radar.current;
      if (rc && doc.pitch) {
        const rw = Math.round(rc.clientWidth * dpr), rh = Math.round(rw * 70 / 120);
        if (rc.width !== rw || rc.height !== rh) { rc.width = rw; rc.height = rh; }
        const r = rc.getContext("2d")!; const m = 10 * dpr; const w = rw - 2 * m, h = rh - 2 * m;
        const X = (x: number) => m + (x / 120) * w, Y = (y: number) => m + (y / 70) * h;
        r.clearRect(0, 0, rw, rh); r.fillStyle = "#0a0d12"; r.fillRect(0, 0, rw, rh); drawPitch(r, m, m, w, h);
        const pl = (pf?.p ?? []).map(([id, x, y]) => ({ id, x, y, team: teamOf(id) ?? -1 })).filter((p) => p.team >= 0);
        if (lenses.has("spaces")) { const [gx, gy] = doc.pitch.grid; const cells = controlGrid(pl, doc.pitch.grid, 120, 70); for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { const tm = cells[j * gx + i]; if (tm < 0) continue; r.fillStyle = TEAM_COLOR[tm] + "45"; r.fillRect(X((i / gx) * 120), Y((j / gy) * 70), w / gx + 1, h / gy + 1); } }
        if (lenses.has("heat") && sel !== null && doc.pitch.stats[String(sel)]) { const heat = doc.pitch.stats[String(sel)].heat; const mx = Math.max(1, ...heat.flat()); heat.forEach((row, j) => row.forEach((n, i) => { if (n) { r.fillStyle = `rgba(250,204,21,${0.1 + 0.8 * (n / mx)})`; r.fillRect(X((i / row.length) * 120), Y((j / heat.length) * 70), w / row.length + 1, h / heat.length + 1); } })); }
        if (lenses.has("shape")) for (const tm of [0, 1]) { const s = teamShape(pl, tm, attackDirection(doc, tm)); if (!s || s.hull.length < 3) continue; r.strokeStyle = TEAM_COLOR[tm]; r.fillStyle = TEAM_COLOR[tm] + "1a"; r.lineWidth = 2 * dpr; r.beginPath(); s.hull.forEach(([x, y], n) => (n ? r.lineTo(X(x), Y(y)) : r.moveTo(X(x), Y(y)))); r.closePath(); r.fill(); r.stroke(); r.setLineDash([5 * dpr, 4 * dpr]); r.beginPath(); r.moveTo(X(s.line), m); r.lineTo(X(s.line), m + h); r.stroke(); r.setLineDash([]); }
        if (lenses.has("pressing") && pf?.c != null) { r.strokeStyle = "#f43f5e"; r.lineWidth = 2 * dpr; for (const l of pressers(pl, pf.c)) { r.beginPath(); r.moveTo(X(l.from[0]), Y(l.from[1])); r.lineTo(X(l.to[0]), Y(l.to[1])); r.stroke(); } }
        if (lenses.has("trails")) { const dt = doc.video.stride / doc.video.fps; for (const p of pl) { const path = trail(doc.pitch.frames, p.id, idx, 3, dt); r.strokeStyle = TEAM_COLOR[p.team] + "aa"; r.lineWidth = 1.5 * dpr; r.beginPath(); path.forEach(([x, y], n) => (n ? r.lineTo(X(x), Y(y)) : r.moveTo(X(x), Y(y)))); r.stroke(); } }
        for (const p of pl) { r.save(); r.shadowColor = TEAM_COLOR[p.team]; r.shadowBlur = (p.id === sel ? 14 : 7) * dpr; r.fillStyle = TEAM_COLOR[p.team]; r.beginPath(); r.arc(X(p.x), Y(p.y), (p.id === sel ? 6.5 : 4.8) * dpr, 0, Math.PI * 2); r.fill(); r.restore(); if (p.id === sel) { r.strokeStyle = LIME; r.lineWidth = 2.5 * dpr; r.beginPath(); r.arc(X(p.x), Y(p.y), 9 * dpr, 0, Math.PI * 2); r.stroke(); } }
        if (lenses.has("recoveries")) for (const e of doc.pitch.events) if (e.kind === "recovery") { r.fillStyle = "#10b981"; r.beginPath(); r.arc(X(e.x), Y(e.y), 3 * dpr, 0, Math.PI * 2); r.fill(); }
        if (pf?.b) { r.save(); r.shadowColor = "#fff"; r.shadowBlur = 10 * dpr; r.fillStyle = "#fff"; r.beginPath(); r.arc(X(pf.b[0]), Y(pf.b[1]), 3.6 * dpr, 0, Math.PI * 2); r.fill(); r.restore(); }
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [doc, lenses, sel, times, nameOf, mapped, loop, job.title]);

  // ---- controls ----------------------------------------------------------------------------------------------
  const seek = useCallback((s: number) => { const v = videoRef.current; if (v) { v.currentTime = Math.max(0, Math.min(v.duration || s, s)); setT(v.currentTime); } }, []);
  const toggleBtn = useCallback(() => { const v = videoRef.current; if (!v) return; if (v.paused) void v.play(); else v.pause(); }, []);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) || calibrating) return;
      const v = videoRef.current; if (!v) return;
      if (e.code === "Escape" && keyApi.current.on) { keyApi.current.toggle(); return; }
      if (e.code === "Enter" && keyApi.current.on) { keyApi.current.finish(); return; }
      if (e.code === "Space") { e.preventDefault(); toggleBtn(); }
      if (e.code === "ArrowRight") seek(v.currentTime + (e.shiftKey ? 0.2 : 5));
      if (e.code === "ArrowLeft") seek(v.currentTime - (e.shiftKey ? 0.2 : 5));
    };
    window.addEventListener("keydown", on); return () => window.removeEventListener("keydown", on);
  }, [calibrating, seek, toggleBtn]);

  function pickOnVideo(e: React.MouseEvent) {
    if (!doc) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const k = doc.video.width / rect.width, x = (e.clientX - rect.left) * k, y = (e.clientY - rect.top) * k;
    const fr = doc.frames[Math.max(0, frameAt(times, videoRef.current?.currentTime ?? 0))];
    const hit = fr?.tracks.find((r) => x >= r[2] - 8 && x <= r[4] + 8 && y >= r[3] - 8 && y <= r[5] + 8);
    if (hit) { setSel(hit[0]); setTab("players"); } else toggleBtn();
  }
  const scrub = (e: React.PointerEvent) => {
    const el = lane.current; if (!el) return;
    const go = (cx: number) => { const r = el.getBoundingClientRect(); seek(Math.max(0, Math.min(1, (cx - r.left) / r.width)) * duration); };
    go(e.clientX); const mv = (ev: PointerEvent) => go(ev.clientX); const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };

  const idx = doc ? Math.max(0, frameAt(times, t)) : 0;
  const pf = doc?.pitch?.frames[idx];
  const ownTeam = own ?? 0;
  const roster = useMemo(() => {
    if (!doc) return [];
    return Object.entries(doc.tracks).filter(([, v]) => v.role !== "referee").map(([id]) => ({ id: Number(id), team: doc.pitch?.teams[id] ?? doc.tracks[id].team, frames: doc.tracks[id].frames, st: doc.pitch?.stats[id] }))
      .sort((a, b) => (b.st?.distance_m ?? b.frames / 1000) - (a.st?.distance_m ?? a.frames / 1000));
  }, [doc]);
  const summaryLines = useMemo(() => {
    if (!doc?.pitch) return [] as string[];
    const out: string[] = [];
    const me = ownTeam, them = 1 - me, pp = doc.pitch.possession;
    const mine = Math.round(pp[me] * 100);
    out.push(mine >= 55 ? `Your team had most of the ball (${mine}%).` : mine <= 45 ? `The opponents had more of the ball; yours was ${mine}%.` : `The ball was shared fairly evenly (${mine}% yours).`);
    const ev = doc.pitch.events;
    const won = ev.filter((e) => e.kind === "recovery" && e.team === me).length, lost = ev.filter((e) => e.kind === "recovery" && e.team === them).length;
    if (won + lost > 0) out.push(`You won the ball back ${won} time${won === 1 ? "" : "s"}; the opponents did ${lost}.`);
    const rows = Object.entries(doc.pitch.stats).map(([id, st]) => ({ id: Number(id), st, team: doc.pitch!.teams[id] })).filter((r) => r.team === me);
    const top = [...rows].sort((a, b) => b.st.top_speed_kmh - a.st.top_speed_kmh)[0], far = [...rows].sort((a, b) => b.st.distance_m - a.st.distance_m)[0];
    if (top && top.st.top_speed_kmh > 0) out.push(`Fastest on your side: ${nameOf(top.id)} at ${Math.round(top.st.top_speed_kmh)} km/h.`);
    if (far && far.st.distance_m > 0) out.push(`Covered the most ground: ${nameOf(far.id)}, ${(far.st.distance_m / 1000).toFixed(2)} km.`);
    return out;
  }, [doc, ownTeam, nameOf]);
  const maxDist = Math.max(1, ...roster.map((r) => r.st?.distance_m ?? 0));
  const events = doc?.pitch?.events ?? [];
  const dir = doc && metres ? attackDirection(doc, ownTeam) : 1;
  const shape = doc && pf ? teamShape(pf.p.map(([id, x, y]) => ({ id, x, y, team: doc.pitch!.teams[String(id)] ?? -1 })).filter((p) => p.team >= 0), ownTeam, dir) : null;
  const poss = doc?.pitch?.possession;
  const pos0 = poss ? Math.round(poss[0] * 100) : 50;
  const spaceNow = pf?.sp == null ? null : Math.round((ownTeam === 0 ? pf.sp : 1 - pf.sp) * 100);

  async function saveTag() {
    setFormError("");
    const label = form.label.trim();
    if (!label) { setFormError("Pick or type a label."); return; }
    const res = await addTag(job.id, { startSec: form.a, endSec: form.b, label, note: form.note, trackId: sel });
    if (!res.ok) { setFormError(res.error); return; }
    setTags((l) => [...l, { id: res.id ?? crypto.randomUUID(), startSec: form.a, endSec: form.b, label, note: form.note, trackId: sel, shareToken: null }].sort((x, y) => x.startSec - y.startSec));
    setForm({ label: "", note: "", a: form.b, b: form.b + 5 });
  }
  const [exp, setExp] = useState<{ pct: number } | null>(null);
  async function exportVideo() {
    const v = videoRef.current, oc = overlay.current;
    if (!v || !oc || exp || typeof MediaRecorder === "undefined") { if (typeof MediaRecorder === "undefined") setFormError("This browser cannot record video. Try Chrome or Edge."); return; }
    const a = loop?.a ?? 0, b = loop?.b ?? (v.duration || duration);
    const W = Math.min(1280, v.videoWidth || 1280), H = Math.round(W * (v.videoHeight || 720) / (v.videoWidth || 1280));
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const c = cv.getContext("2d")!;
    const mime = ["video/mp4;codecs=avc1", "video/webm;codecs=vp9", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
    const rec = new MediaRecorder(cv.captureStream(30), { mimeType: mime || undefined, videoBitsPerSecond: 6_000_000 });
    const chunks: Blob[] = []; rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const wasLoop = loop; setLoop(null); v.pause(); v.muted = true; v.currentTime = a;
    await new Promise((r) => { v.onseeked = () => r(null); });
    setExp({ pct: 0 }); rec.start(); void v.play();
    let raf = 0;
    const done = new Promise<void>((res) => {
      const step = () => {
        c.drawImage(v, 0, 0, W, H); c.drawImage(oc, 0, 0, W, H);
        setExp({ pct: Math.min(1, (v.currentTime - a) / Math.max(0.1, b - a)) });
        if (v.currentTime >= b - 0.05 || v.ended) { res(); return; }
        raf = requestAnimationFrame(step);
      }; step();
    });
    await done; cancelAnimationFrame(raf); v.pause(); v.muted = false;
    const stopped = new Promise((r) => { rec.onstop = () => r(null); }); rec.stop(); await stopped;
    const blob = new Blob(chunks, { type: mime.split(";")[0] || "video/webm" });
    const link = document.createElement("a"); link.href = URL.createObjectURL(blob);
    link.download = `${job.title.replace(/[^\w-]+/g, "-")}-analysis.${blob.type.includes("mp4") ? "mp4" : "webm"}`; link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    setExp(null); if (wasLoop) setLoop(wasLoop);
  }
  const range: [number, number] = period === "first" && half ? [0, half] : period === "second" && half ? [half, Infinity] : [0, Infinity];
  const all = useMemo(() => (doc ? readGame(doc, 0, Infinity, dismissed) : null), [doc, dismissed]);
  const found = useMemo(() => (doc ? detectEvents(doc).filter((e) => !dismissed.includes(e.id)) : []), [doc, dismissed]);
  const moments = useMemo(() => found.filter((e) => e.kind === "shot" || e.kind === "goal"), [found]);
  const keyPasses = useMemo(() => (all ? found.filter((e) => e.kind === "shot").flatMap((e) => { const p = setUpPass(e, all.passes); return p ? [{ id: e.id, by: p.by, to: p.rcv, t: p.t, shotT: e.t, team: p.team, goal: found.some((g) => g.kind === "goal" && g.t === e.t && g.team === e.team) }] : []; }) : []), [found, all]);
  const setPieces = useMemo(() => found.filter((e) => e.kind !== "shot" && e.kind !== "goal"), [found]);
  const tagCounts = useMemo(() => tags.reduce<Record<string, number>>((m, g) => { m[g.label] = (m[g.label] ?? 0) + 1; return m; }, {}), [tags]);
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2500); };
  const addClip = useCallback(async (label: string, a: number, b: number, note: string) => {
    const res = await addTag(job.id, { startSec: Math.max(0, a), endSec: b, label: label.slice(0, 60), note, trackId: null });
    if (res.ok) setTags((l) => [...l, { id: res.id ?? crypto.randomUUID(), startSec: Math.max(0, a), endSec: b, label: label.slice(0, 60), note, trackId: null, shareToken: null }].sort((x, y) => x.startSec - y.startSec));
    return res.ok;
  }, [job.id]);
  const quickTag = useCallback(async (item: TagBoardItem) => {
    const at = videoRef.current?.currentTime ?? 0;
    if (await addClip(item.label, at - lead, at + lead, "")) say(`${item.label} saved at ${fmtClock(at)}`);
  }, [addClip, lead]);
  /** Saves a clip and makes its player link in one go, then copies the link. */
  const shareClip = useCallback(async (label: string, a: number, b: number, note: string, forTrack?: number) => {
    const start = Math.max(0, a);
    const res = await addTag(job.id, { startSec: start, endSec: b, label: label.slice(0, 60), note, trackId: null });
    if (!res.ok || !res.id) { say("Could not save the clip"); return; }
    const sh = await shareTag(job.id, res.id, forTrack);
    if (!sh.ok || !sh.token) { say("Could not make the link"); return; }
    setTags((l) => [...l, { id: res.id!, startSec: start, endSec: b, label: label.slice(0, 60), note, trackId: null, shareToken: sh.token! }].sort((x, y) => x.startSec - y.startSec));
    const url = `${location.origin}/clip/${sh.token}`;
    const copied = await navigator.clipboard.writeText(url).then(() => true, () => false);
    say(copied ? "Link copied. It is also in Clips." : "Link made. Copy it from Clips.");
  }, [job.id]);
  /** Saves every key pass and assist as a clip, skipping ones already in Clips. */
  const saveKeyPasses = useCallback(async (list: { t: number; shotT: number; goal: boolean; note: string }[]) => {
    let n = 0;
    for (const k of list) {
      const label = k.goal ? "Assist" : "Key pass", start = Math.max(0, k.t - 3);
      if (tags.some((g) => g.label === label && Math.abs(g.startSec - start) < 0.5)) continue;
      if (await addClip(label, k.t - 3, k.shotT + 5, k.note)) n++;
    }
    say(n ? `${n} clip${n === 1 ? "" : "s"} added to Clips` : "They are all in Clips already");
  }, [addClip, tags]);
  /** Saves a player's clips (reusing any already saved) and makes one link that plays them in a row. */
  const sharePlayerClips = useCallback(async (items: { label: string; a: number; b: number; note: string }[], forTrack?: number) => {
    const ids: string[] = [], made: Tag[] = [];
    for (const it of items) {
      const start = Math.max(0, it.a), have = tags.find((g) => g.label === it.label && Math.abs(g.startSec - start) < 0.5);
      if (have) { ids.push(have.id); continue; }
      const res = await addTag(job.id, { startSec: start, endSec: it.b, label: it.label, note: it.note, trackId: null });
      if (!res.ok || !res.id) { say("Could not save the clips"); return; }
      ids.push(res.id); made.push({ id: res.id, startSec: start, endSec: it.b, label: it.label, note: it.note, trackId: null, shareToken: null });
    }
    const pl = await sharePlaylist(job.id, ids, forTrack);
    if (!pl.ok || !pl.token) { say("Could not make the link"); return; }
    const token = pl.token;
    setTags((l) => [...l, ...made].map((g) => (ids.includes(g.id) ? { ...g, playlistToken: token } : g)).sort((x, y) => x.startSec - y.startSec));
    const copied = await navigator.clipboard.writeText(`${location.origin}/clip/p/${token}`).then(() => true, () => false);
    say(copied ? `Link copied. It plays ${ids.length} clip${ids.length === 1 ? "" : "s"} in a row.` : "Link made. Copy it from the Clips tab.");
  }, [job.id, tags]);
  const playlists = useMemo(() => { const m = new Map<string, number>(); for (const g of tags) if (g.playlistToken) m.set(g.playlistToken, (m.get(g.playlistToken) ?? 0) + 1); return [...m]; }, [tags]);
  const seekLoop = useCallback((a: number, b: number) => { setLoop({ a, b }); seek(a); void videoRef.current?.play(); }, [seek]);
  const clipsFrom = useCallback(async (label: string, at: number[], note: string) => {
    let n = 0; for (const t of at) if (await addClip(label, t - 3, t + 7, note)) n++;
    say(n ? `${n} clip${n === 1 ? "" : "s"} saved to Clips` : "Could not save the clips");
  }, [addClip]);
  const mutate = (fn: (l: Draw[]) => Draw[]) => { dirty.current = true; setDrawings(fn); };
  const idxNow = doc ? Math.max(0, frameAt(times, t)) : 0;
  const suggestions = useMemo(() => (doc ? suggest(doc, idxNow, ownTeam) : []), [doc, idxNow, ownTeam]);
  const liveCount = drawings.filter((d) => t >= d.t && t <= d.t + d.dur).length;
  const newId = () => `d${Math.random().toString(36).slice(2, 10)}`;
  const addDraw = (d: Omit<Draw, "id" | "t" | "dur" | "color"> & Partial<Pick<Draw, "color" | "dur">>) => mutate((l) => [...l, { id: newId(), t: videoRef.current?.currentTime ?? 0, dur, color, ...d } as Draw]);
  const applySuggestion = (sg: Suggestion) => { const at = videoRef.current?.currentTime ?? 0; mutate((l) => [...l, ...sg.make(at)]); };
  const applyAuto = () => { if (!doc) return; const at = videoRef.current?.currentTime ?? 0; mutate((l) => [...l, ...autoMoment(doc, idxNow, ownTeam, at)]); };
  const toVid = (e: React.PointerEvent | React.MouseEvent): [number, number] => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * doc!.video.width, ((e.clientY - r.top) / r.height) * doc!.video.height];
  };
  const finishZone = () => { const d = draft.current; if (d?.kind === "zone" && d.pts.length >= 3) addDraw({ kind: "zone", pts: d.pts }); draft.current = null; };
  function drawDown(e: React.PointerEvent) {
    if (!doc) return;
    const p = toVid(e), i = Math.max(0, frameAt(times, videoRef.current?.currentTime ?? 0));
    if (tool === "ring") { const id = playerAt(doc, i, p[0], p[1]); if (id !== null) addDraw({ kind: "ring", pts: [], ids: [id] }); return; }
    if (tool === "link") {
      const id = playerAt(doc, i, p[0], p[1]); if (id === null) return;
      const d = draft.current;
      if (d?.kind === "link" && d.ids?.[0] !== undefined && d.ids[0] !== id) { addDraw({ kind: "link", pts: [], ids: [d.ids[0], id] }); draft.current = null; } else draft.current = { kind: "link", pts: [], ids: [id] };
      return;
    }
    if (tool === "spot") { addDraw({ kind: "spot", pts: [p] }); return; }
    if (tool === "text") { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setTextBox({ x: p[0], y: p[1], px: e.clientX - r.left, py: e.clientY - r.top }); return; }
    if (tool === "zone") { const d = draft.current; if (d?.kind === "zone") d.pts.push(p); else draft.current = { kind: "zone", pts: [p] }; return; }
    draft.current = { kind: tool, pts: tool === "free" ? [p] : [p, p] };
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* the surface still gets moves while the button is down */ }
  }
  function drawMove(e: React.PointerEvent) {
    const d = draft.current; if (!d || !doc || d.kind === "link" || d.kind === "zone") return;
    if (!(e.buttons & 1)) return;
    const p = toVid(e);
    if (d.kind === "free") d.pts.push(p); else d.pts[1] = p;
  }
  function drawUp() {
    const d = draft.current; if (!d || d.kind === "link" || d.kind === "zone") return;
    const long = d.pts.length >= 2 && Math.hypot(d.pts[d.pts.length - 1][0] - d.pts[0][0], d.pts[d.pts.length - 1][1] - d.pts[0][1]) > 10;
    if (long) addDraw({ kind: d.kind, pts: d.kind === "free" ? d.pts.filter((_, i) => i % 2 === 0 || i === d.pts.length - 1) : d.pts });
    draft.current = null;
  }
  const toggleDraw = () => { setDrawMode((m) => { const next = !m; if (next) videoRef.current?.pause(); else draft.current = null; return next; }); };
  useEffect(() => { keyApi.current = { on: drawMode, toggle: toggleDraw, finish: finishZone }; });
  const pct = (s: number) => `${(s / (duration || 1)) * 100}%`;
  return (
    <div className="fixed inset-0 z-40 overflow-auto bg-[#04060a] text-white" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.025) 1px, transparent 1px), radial-gradient(1400px 600px at 15% -15%, rgba(201,245,59,.10), transparent 60%)", backgroundSize: "48px 48px, 48px 48px, auto" }}>
      <header className="sticky top-0 z-30 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-white/10 bg-[#04060a]/90 px-4 py-3 backdrop-blur lg:px-6">
        <Link href={backHref} className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[.16em] text-white/55 hover:text-white"><ArrowLeft className="size-4" />Exit</Link>
        <span className="h-6 w-px bg-white/15" />
        <span className="inline-block -skew-x-12 bg-[#c9f53b] px-3 py-1 font-[family-name:var(--font-display)] text-sm font-extrabold uppercase tracking-[.14em] text-black">Match analysis</span>
        <h1 className="min-w-0 flex-1 truncate font-[family-name:var(--font-display)] text-[28px] font-bold uppercase leading-none tracking-wide sm:text-[34px]">{job.title}</h1>
        <div className="flex items-center gap-4 text-[11px] font-bold uppercase tracking-[.16em]">
          <span className="flex items-center gap-1.5 text-white/60"><span className={`size-2 rounded-full ${metres ? "bg-[#c9f53b] shadow-[0_0_10px_#c9f53b]" : "bg-amber-400"}`} />{metres ? "Pitch locked" : "Pitch not set"}</span>
          {doc && <span className="hidden text-white/40 sm:inline">{doc.frames.length} frames · {Object.keys(doc.tracks).length} figures</span>}
        </div>
      </header>
    <div className="mx-auto w-full max-w-[1760px] p-3 sm:p-4 lg:p-6">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_390px]">
        <div className="min-w-0 space-y-3">
          {doc && !metres && (
            <div className="flex flex-wrap items-center gap-3 rounded-none border border-[#c9f53b]/30 bg-[#c9f53b]/[.08] p-3.5">
              <div className="min-w-0 flex-1"><p className="text-[15px] font-bold text-[#c9f53b]">One quick step to unlock speed, space and pressing</p>
                <p className="text-[13px] text-white/70">Show the system where the pitch is by tapping a few known spots on the video. It takes about two minutes and you only do it once.</p></div>
              <button type="button" className={lime} onClick={() => setCalibrating(true)}>Show the pitch</button>
            </div>
          )}
          <div ref={wrap} onClick={drawMode ? undefined : pickOnVideo} className="group relative w-full cursor-pointer overflow-hidden rounded-none bg-black shadow-[0_20px_60px_-20px_rgba(0,0,0,.9)] ring-1 ring-white/10" style={{ aspectRatio: doc ? `${doc.video.width} / ${doc.video.height}` : "16 / 9" }}>
            <video ref={videoRef} src={`/api/analysis/${job.id}/video`} preload="auto" playsInline className="absolute inset-0 size-full"
              onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)} onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)} />
            <canvas ref={overlay} className="pointer-events-none absolute inset-0 size-full" />
            {drawMode && (
              <div className="absolute inset-0 z-10 cursor-crosshair touch-none" onPointerDown={drawDown} onPointerMove={drawMove} onPointerUp={drawUp} onDoubleClick={finishZone} role="application" aria-label="Drawing surface">
                {textBox && <input autoFocus aria-label="Text to write on the video" maxLength={60} placeholder="Type, then press Enter" className="absolute w-60 rounded-[2px] border !border-[#c9f53b] !bg-[#0a0e14] px-2 py-1.5 text-sm font-semibold !text-white [color-scheme:dark]" style={{ left: textBox.px, top: textBox.py }}
                  onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter" && e.currentTarget.value.trim()) { addDraw({ kind: "text", pts: [[textBox.x, textBox.y]], text: e.currentTarget.value.trim() }); setTextBox(null); } if (e.key === "Escape") setTextBox(null); }} />}
              </div>
            )}
            {!playing && doc && <span className="pointer-events-none absolute inset-0 grid place-items-center"><span className="grid size-20 place-items-center rounded-full bg-black/55 ring-1 ring-white/25 backdrop-blur-sm"><Play className="size-8 translate-x-0.5 fill-white text-white" /></span></span>}
            {sel !== null && <span className="pointer-events-none absolute right-3 top-3 rounded-[2px] bg-[#c9f53b] px-3 py-1 text-xs font-bold text-black">Following {nameOf(sel)}</span>}
            {!doc && <p className="absolute inset-0 grid place-items-center text-sm text-white/70">{loadError || "Loading analysis…"}</p>}
          </div>

          {drawMode && <DrawBar tool={tool} setTool={(t2) => { draft.current = null; setTool(t2); }} color={color} setColor={setColor} dur={dur} setDur={setDur} onUndo={() => mutate((l) => l.slice(0, -1))} onClear={() => mutate(() => [])} count={drawings.length} live={liveCount} suggestions={suggestions} onSuggest={applySuggestion} onAuto={applyAuto} onClose={toggleDraw} />}
          <div className={`${card} p-3`}>
            <div className="flex items-center gap-3">
              <button type="button" onClick={toggleBtn} aria-label={playing ? "Pause" : "Play"} className="grid size-11 shrink-0 place-items-center rounded-full bg-[#c9f53b] text-black transition hover:bg-[#d8ff55] focus-visible:outline-2 focus-visible:outline-white">{playing ? <Pause className="size-5 fill-black" /> : <Play className="size-5 translate-x-px fill-black" />}</button>
              <div ref={lane} onPointerDown={scrub} role="slider" aria-label="Timeline" aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(t)} tabIndex={0} className="relative h-[182px] flex-1 cursor-pointer touch-none select-none">
                {[["Clips", 4], ["Won", 26], ["Lost", 48], ["Counter", 70], ["Press", 92], ["Shots", 114], ["Set pieces", 136], ["Key passes", 158]].map(([n, top]) => (
                  <div key={n as string} className="absolute inset-x-0 h-4 rounded bg-white/[.05]" style={{ top: top as number }}><span className="absolute -top-px left-1.5 text-[9px] font-semibold uppercase tracking-widest text-white/30">{n as string}</span></div>))}
                {tags.map((g) => <span key={g.id} title={g.label} className="absolute top-1 h-4 rounded" style={{ background: colourOfTag(g.label), left: pct(g.startSec), width: `max(6px, ${pct(g.endSec - g.startSec)})` }} />)}
                {events.filter((e) => e.kind === "recovery").map((e, i) => <span key={i} className="absolute top-[26px] h-4 w-1.5 -translate-x-1/2 rounded bg-emerald-400" style={{ left: pct(e.t) }} />)}
                {all?.turnovers.map((o, i) => <span key={`l${i}`} className="absolute top-[48px] h-4 w-1.5 -translate-x-1/2 rounded bg-red-500/90" style={{ left: pct(o.t) }} />)}
                {all?.counters.map((c, i) => <span key={`c${i}`} className="absolute top-[70px] h-4 w-2 -translate-x-1/2 rounded bg-amber-400" style={{ left: pct(c.t) }} />)}
                {events.filter((e) => e.kind === "press").map((e, i) => <span key={i} className="absolute top-[92px] h-4 w-1.5 -translate-x-1/2 rounded bg-rose-400" style={{ left: pct(e.t) }} />)}
                {moments.map((m) => <span key={m.id} title={`${m.kind === "goal" ? "Goal" : "Shot"} ${fmtClock(m.t)}`} className={`absolute top-[114px] -translate-x-1/2 rounded ${m.kind === "goal" ? "h-4 w-2.5 ring-2 ring-white" : "h-4 w-1.5"}`} style={{ left: pct(m.t), background: m.team === null ? "#94a3b8" : TEAM_COLOR[m.team] }} />)}
                {setPieces.map((m) => <span key={m.id} title={`${EVENT_LABEL[m.kind]} ${fmtClock(m.t)}`} className={`absolute top-[136px] h-4 w-1.5 -translate-x-1/2 rounded ${m.kind === "penalty" ? "w-2.5 ring-2 ring-white" : ""}`} style={{ left: pct(m.t), background: m.team === null ? "#94a3b8" : TEAM_COLOR[m.team] }} />)}
                {keyPasses.map((k) => <span key={k.id} title={`${k.goal ? "Assist" : "Key pass"} ${fmtClock(k.t)}`} className={`absolute top-[158px] h-4 w-1.5 -translate-x-1/2 rounded ${k.goal ? "w-2.5 ring-2 ring-white" : ""}`} style={{ left: pct(k.t), background: TEAM_COLOR[k.team] }} />)}
                <span className="absolute inset-y-0 w-px bg-white" style={{ left: pct(t) }}><span className="absolute -top-1 left-1/2 size-2.5 -translate-x-1/2 rounded-full bg-white" /></span>
              </div>
              <button type="button" onClick={toggleDraw} aria-pressed={drawMode} className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[2px] px-3 text-[13px] font-bold transition focus-visible:outline-2 focus-visible:outline-[#c9f53b] ${drawMode ? "bg-white text-black" : "bg-white/10 text-white hover:bg-white/20"}`}><PenTool className="size-4" />Draw</button>
              <button type="button" onClick={() => setReport(true)} disabled={!metres} title={metres ? "Halftime report" : "Set up the pitch first"} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[2px] bg-[#c9f53b] px-3 text-[13px] font-bold text-black transition hover:bg-[#d8ff55] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-white"><ClipboardList className="size-4" />Halftime</button>
              {!job.matchId && <span className="hidden shrink-0 text-[12px] text-white/55 xl:inline" title="Not tied to a match, so this is training. Its numbers stay inside your club and never appear on a public page.">Training: club only</span>}
              {doc && (
                <span className="relative shrink-0">
                  <button type="button" onClick={() => setShowReady((v) => !v)} aria-expanded={showReady} className={`inline-flex h-9 items-center gap-1.5 rounded-[2px] border px-3 text-[12px] font-bold focus-visible:outline-2 focus-visible:outline-[#c9f53b] ${ready.level === "ok" ? "border-white/15 text-white/70" : "border-amber-300/70 bg-amber-300/10 text-amber-200"}`}>{ready.level === "ok" ? "Shared automatically · " : ""}{ready.short}</button>
                  {showReady && (
                    <div role="dialog" aria-label="Who gets their numbers" className="absolute right-0 top-11 z-40 w-[22rem] max-w-[85vw] border border-white/15 bg-[#0b0e14] p-3 text-[13px] text-white shadow-2xl">
                      <ul className="grid gap-1.5">{ready.lines.map((l, i) => <li key={i} className={i === 0 ? "font-semibold" : "text-white/70"}>{l}</li>)}</ul>
                      <button type="button" onClick={() => setShowReady(false)} className="mt-3 text-[12px] font-bold uppercase tracking-wider text-[#c9f53b]">Close</button>
                    </div>
                  )}
                </span>
              )}
              <button type="button" onClick={exportVideo} disabled={!doc || !!exp} title={loop ? "Export the looped clip with the overlays" : "Export the whole video with the overlays"} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[2px] bg-white/10 px-3 text-[13px] font-semibold text-white transition hover:bg-white/20 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#c9f53b]"><Download className="size-4" />{exp ? `${Math.round(exp.pct * 100)}%` : "Export"}</button>
              <select aria-label="Playback speed" className="h-9 rounded-[2px] border !bg-[#10141b] !text-white !border-white/15 px-2 text-sm font-semibold text-white [color-scheme:dark]" defaultValue="1" onChange={(e) => { if (videoRef.current) videoRef.current.playbackRate = Number(e.target.value); }}>{[0.25, 0.5, 1, 2].map((s) => <option key={s} value={s} className="text-black">{s}x</option>)}</select>
            </div>
          </div>

          <div className={`${card} p-3`}>
            <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[.14em] text-white/50">What do you want to see?</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{SCENES.map((sc) => {
              const off = sc.metres && !metres, on = sc.lenses.length === lenses.size && sc.lenses.every((x) => lenses.has(x));
              return <button key={sc.id} type="button" aria-pressed={on} onClick={() => (off ? setCalibrating(true) : setLenses(new Set(sc.lenses)))}
                className={`rounded-none p-3 text-left transition focus-visible:outline-2 focus-visible:outline-[#c9f53b] ${on ? "bg-[#c9f53b] text-black shadow-[0_0_24px_-6px_#c9f53b]" : "bg-white/[.06] text-white hover:bg-white/[.11]"}`}>
                <span className="flex items-center gap-1.5 text-[15px] font-bold">{off && <Lock className="size-3.5" />}{sc.q}</span>
                <span className={`mt-0.5 block text-[12.5px] ${on ? "text-black/65" : "text-white/55"}`}>{off ? "Tap to set up the pitch first" : sc.sub}</span>
              </button>;
            })}</div>
            <details className="group mt-3">
              <summary className="cursor-pointer select-none px-1 text-[13px] font-semibold text-white/60 hover:text-white">Fine-tune what is drawn</summary>
              <div className="mt-2.5 flex flex-wrap gap-2">{LENSES.map((l) => {
                const off = l.metres && !metres, on = lenses.has(l.id); const Icon = l.icon;
                return <button key={l.id} type="button" disabled={off} title={off ? "Set up the pitch first to unlock this" : l.hint} aria-pressed={on} onClick={() => toggle(l.id)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-[2px] px-3.5 text-[13px] font-semibold transition focus-visible:outline-2 focus-visible:outline-[#c9f53b] ${on ? "bg-[#c9f53b] text-black" : "bg-white/[.07] text-white/85 hover:bg-white/[.12] disabled:opacity-40"}`}>
                  {off ? <Lock className="size-3.5" /> : <Icon className="size-4" />}{l.label}</button>;
              })}</div>
              <p className="mt-2 min-h-5 px-1 text-[13px] text-white/55">{LENSES.filter((l) => lenses.has(l.id)).map((l) => l.hint).join("  ·  ")}</p>
            </details>
          </div>
          <p className="px-1 text-xs text-white/35">Tip: click any player on the video to follow them. Space plays or pauses, arrow keys skip 5 seconds.</p>
        </div>

        <aside className="min-w-0 space-y-3">
          {doc && metres && summaryLines.length > 0 && (
            <div className={`${card} p-4`}>
              <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-[#c9f53b]">The match in plain words</p>
              <ul className="mt-2 space-y-1.5 text-[14px] leading-snug text-white/85">{summaryLines.map((l, i) => <li key={i} className="flex gap-2"><span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[#c9f53b]" /><span>{l}</span></li>)}</ul>
            </div>
          )}
          <div className={`${card} overflow-hidden`}>
            <div className="flex items-center justify-between px-4 pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-white/50">Tactical view</p>
              <div className="flex items-center gap-1" role="group" aria-label="Our side">{[0, 1].map((tm) => <button key={tm} type="button" aria-pressed={own === tm || (own === null && tm === 0)} onClick={async () => { setOwn(tm); await setOwnTeam(job.id, tm as 0 | 1); }} className="flex items-center gap-1.5 rounded-[2px] px-2.5 py-1 text-xs font-semibold text-white/60 ring-1 ring-white/10 aria-pressed:bg-white/12 aria-pressed:text-white aria-pressed:ring-white/30"><span className="size-2.5 rounded-full" style={{ background: TEAM_COLOR[tm] }} />{tm === 0 ? "Blue" : "Orange"}{(own === tm || (own === null && tm === 0)) && <span className="text-[10px] text-white/50">us</span>}</button>)}</div>
            </div>
            {metres ? (
              <div className="p-3 pt-2"><canvas ref={radar} className="block w-full rounded-none" aria-label="Pitch radar" />
                <div className="mt-3 flex items-center gap-3"><span className={`${num} w-10 text-right text-lg font-bold`} style={{ color: TEAM_COLOR[0] }}>{pos0}</span>
                  <div className="flex h-2 flex-1 overflow-hidden rounded-full bg-white/10"><span style={{ width: `${pos0}%`, background: TEAM_COLOR[0] }} /><span className="flex-1" style={{ background: TEAM_COLOR[1] }} /></div>
                  <span className={`${num} w-10 text-lg font-bold`} style={{ color: TEAM_COLOR[1] }}>{100 - pos0}</span></div>
                <p className="mt-1 text-center text-[10.5px] font-semibold uppercase tracking-[.14em] text-white/40">Possession %</p>
              </div>
            ) : (
              <div className="p-4 pt-3 text-center">
                <div className="mx-auto grid aspect-[12/7] w-full place-items-center rounded-none border border-dashed border-white/20 bg-white/[.03]"><div><p className="font-semibold">Measure in metres</p><p className="mx-auto mt-1 max-w-[260px] text-[13px] text-white/55">Click a few pitch landmarks on one frame. This unlocks speed, distance, space, pressing, shape and the radar.</p></div></div>
                <button type="button" className={`${lime} mt-3 w-full`} onClick={() => setCalibrating(true)} disabled={!doc}>Show the pitch</button>
              </div>
            )}
          </div>

          {metres && pf && (
            <div className="grid grid-cols-3 gap-2">
              <Kpi label="Space now" value={spaceNow ?? "-"} unit={spaceNow === null ? undefined : "%"} col={TEAM_COLOR[ownTeam]} />
              <Kpi label="Pressers" value={pf.pr} col={pf.pr >= 2 ? "#fb7185" : undefined} />
              <Kpi label="Our line" value={shape ? Math.round(dir === 1 ? shape.line : 120 - shape.line) : "-"} unit={shape ? "m" : undefined} />
              <Kpi label="Depth" value={shape ? Math.round(shape.depth) : "-"} unit={shape ? "m" : undefined} />
              <Kpi label="Width" value={shape ? Math.round(shape.width) : "-"} unit={shape ? "m" : undefined} />
              <Kpi label="Won back" value={events.filter((e) => e.kind === "recovery" && e.team === ownTeam).length} />
            </div>
          )}

          <div className={`${card} overflow-hidden`}>
            <div className="flex border-b border-white/[.08]"><Tab id="moments" label="Moments" n={events.length} cur={tab} set={setTab} /><Tab id="players" label="Players" cur={tab} set={setTab} /><Tab id="clips" label="Clips" n={tags.length} cur={tab} set={setTab} /></div>
            <div className="p-3">
              {tab === "moments" && (
                <div className="space-y-3">
                  {!metres ? <p className="text-sm text-white/55">Ball recoveries and pressing spells appear here once the pitch is marked.</p> : (
                    <ul className="max-h-[300px] space-y-1 overflow-auto">{events.length === 0 && <li className="text-sm text-white/50">No moments found in this video.</li>}{events.map((e, i) => (
                      <li key={i}><button type="button" onClick={() => seek(Math.max(0, e.t - 2))} className="flex w-full items-center gap-3 rounded-none px-2.5 py-2 text-left transition hover:bg-white/10">
                        <span className={`grid size-8 place-items-center rounded-[2px] ${e.kind === "recovery" ? "bg-emerald-400/15 text-emerald-300" : "bg-rose-400/15 text-rose-300"}`}>{e.kind === "recovery" ? <Repeat2 className="size-4" /> : <Zap className="size-4" />}</span>
                        <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{e.kind === "recovery" ? "Ball won" : `Pressed by ${e.n}`}</span><span className="block truncate text-xs text-white/50">{nameOf(e.track)} · {e.team === ownTeam ? "us" : "them"}</span></span>
                        <span className={`${num} text-lg text-white/60`}>{fmtClock(e.t)}</span></button></li>))}</ul>)}
                  {metres && <button type="button" className={ghost} onClick={() => setCalibrating(true)}>Redo the pitch marks</button>}
                </div>
              )}
              {tab === "players" && (
                <div className="space-y-3">
                  <ul className="max-h-[360px] space-y-1 overflow-auto">{roster.slice(0, 40).map((r) => (
                    <li key={r.id}><button type="button" onClick={() => setSel(r.id)} className={`flex w-full items-center gap-3 rounded-none px-2.5 py-2 text-left transition ${sel === r.id ? "bg-[#c9f53b]/15 ring-1 ring-[#c9f53b]/60" : "hover:bg-white/10"}`}>
                      <span className={`${num} grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold text-black`} style={{ background: r.team === null ? NEUTRAL : TEAM_COLOR[r.team] }}>{squad.find((s) => s.id === mapping[String(r.id)])?.shirt ?? r.id}</span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{nameOf(r.id)}</span>
                        <span className="mt-1 block h-1 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full" style={{ width: `${r.st ? (r.st.distance_m / maxDist) * 100 : 0}%`, background: r.team === null ? NEUTRAL : TEAM_COLOR[r.team] }} /></span></span>
                      <span className="text-right"><span className={`${num} block text-lg font-bold leading-none`}>{r.st ? (r.st.distance_m / 1000).toFixed(2) : "-"}<span className="ml-0.5 text-[11px] font-semibold text-white/45">km</span></span>
                        <span className="text-[11px] text-white/45">top {r.st ? r.st.top_speed_kmh.toFixed(0) : "-"} · {r.st?.sprints ?? "-"} sprints</span></span></button></li>))}</ul>
                  {sel !== null && doc && (
                    <div className="flex items-center justify-between gap-2 text-xs text-white/60">
                      <span>Check the picture before you link: the highlighted figure is {nameOf(sel)}.</span>
                      <button type="button" className="shrink-0 font-semibold text-[#c9f53b] hover:underline" onClick={() => { const f = doc.frames.find((x) => x.tracks.some((r) => r[0] === sel)); if (f) { seek(f.t); setLoop(null); } }}>Show me where</button>
                    </div>)}
                  {sel !== null && (
                    <label className="block text-[13px] font-semibold text-white/70">Who is {nameOf(sel)}?
                      <select className="mt-1.5 h-10 w-full rounded-[2px] border !bg-[#10141b] !text-white !border-white/15 px-2 text-sm text-white [color-scheme:dark]" value={mapping[String(sel)] ?? ""} onChange={async (e) => {
                        const v = e.target.value || null; const next = { ...mapping };
                        for (const k of Object.keys(next)) if (next[k] === v) delete next[k];
                        if (v) next[String(sel)] = v; else delete next[String(sel)];
                        setMapping(next); await mapTrack(job.id, sel, v);
                      }}><option value="">Not linked</option>{squad.map((p) => <option key={p.id} value={p.id}>{p.shirt ? `${p.shirt}. ` : ""}{p.name}</option>)}</select></label>)}
                  <p className="text-xs text-white/40">Numbers belong to the figure the system followed. Link each to a squad player once and the stats carry your names. A figure that leaves the picture and returns can get a new number.</p>
                </div>
              )}
              {tab === "clips" && (
                <div className="space-y-3">
                  {playlists.length > 0 && <div className="space-y-1.5 rounded-none bg-white/[.04] p-3 ring-1 ring-white/[.07]"><p className="text-[11px] font-bold uppercase tracking-[.14em] text-white/50">Player links that play several clips</p>
                    {playlists.map(([tok, n]) => <div key={tok} className="flex items-center justify-between gap-2 text-sm"><span className="text-white/75">{n} clip{n === 1 ? "" : "s"} in a row</span>
                      <span className="flex gap-3"><button type="button" className="text-xs font-semibold text-[#c9f53b] hover:underline" onClick={async () => { await navigator.clipboard.writeText(`${location.origin}/clip/p/${tok}`).catch(() => {}); say("Link copied"); }}>Copy link</button>
                        <button type="button" className="text-xs font-semibold text-white/50 hover:underline" onClick={async () => { setTags((l) => l.map((x) => (x.playlistToken === tok ? { ...x, playlistToken: null } : x))); await unsharePlaylist(job.id, tok); say("Link stopped"); }}>Stop sharing</button></span></div>)}</div>}
                  {keyPasses.length > 0 && <button type="button" className={`${ghost} w-full !text-[#c9f53b]`} onClick={() => saveKeyPasses(keyPasses.map((k) => ({ t: k.t, shotT: k.shotT, goal: k.goal, note: `${nameOf(k.by)} found ${nameOf(k.to)}, who ${k.goal ? "scored" : "took a shot"} soon after.` })))}>Add all key passes ({keyPasses.length}) to Clips</button>}
                  <div className="space-y-2.5 rounded-none bg-white/[.04] p-3 ring-1 ring-white/[.07]">
                    <div className="flex flex-wrap gap-1.5">{TAG_PRESETS.map((p) => <button key={p} type="button" onClick={() => setForm((f) => ({ ...f, label: p }))} aria-pressed={form.label === p} className="rounded-[2px] px-3 py-1 text-xs font-semibold text-white/75 ring-1 ring-white/15 transition hover:bg-white/10 aria-pressed:bg-[#c9f53b] aria-pressed:text-black aria-pressed:ring-[#c9f53b]">{p}</button>)}</div>
                    <input className="h-10 w-full rounded-[2px] border !bg-[#10141b] !text-white !border-white/15 px-3 text-sm text-white placeholder:text-white/35" placeholder="Label" value={form.label} maxLength={60} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} />
                    <textarea className="w-full rounded-[2px] border !bg-[#10141b] !text-white !border-white/15 p-3 text-sm text-white placeholder:text-white/35" rows={2} placeholder="Coaching note (optional)" value={form.note} maxLength={600} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button" className={ghost} onClick={() => setForm((f) => ({ ...f, a: Math.max(0, t - 5), b: t + 5 }))}>±5 s</button>
                      <button type="button" className={ghost} onClick={() => setForm((f) => ({ ...f, a: t, b: Math.max(t, f.b) }))}>Start here</button>
                      <button type="button" className={ghost} onClick={() => setForm((f) => ({ ...f, b: Math.max(f.a, t) }))}>End here</button>
                      <span className={`${num} text-base text-white/70`}>{fmtClock(form.a)} – {fmtClock(form.b)}{sel !== null ? ` · ${nameOf(sel)}` : ""}</span>
                    </div>
                    {formError && <p role="alert" className="text-sm text-rose-300">{formError}</p>}
                    <button type="button" className={`${lime} w-full`} onClick={saveTag}>Save clip</button>
                  </div>
                  <ul className="space-y-2">{tags.length === 0 && <li className="text-sm text-white/50">No clips yet. Tag a moment to build a teaching playlist.</li>}{tags.map((g) => (
                    <li key={g.id} className="rounded-none bg-white/[.04] p-3 ring-1 ring-white/[.07]">
                      <div className="flex items-center justify-between gap-2"><button type="button" className="flex items-center gap-2 text-left font-semibold hover:text-[#c9f53b]" onClick={() => { setLoop({ a: g.startSec, b: g.endSec }); seek(g.startSec); void videoRef.current?.play(); }}><span className="grid size-7 place-items-center rounded-full bg-sky-400/20 text-sky-300"><Play className="size-3.5 translate-x-px fill-current" /></span>{g.label}</button>
                        <span className={`${num} text-base text-white/55`}>{fmtClock(g.startSec)} – {fmtClock(g.endSec)}</span></div>
                      {g.note && <p className="mt-1.5 text-sm text-white/70">{g.note}</p>}
                      {g.trackId !== null && <p className="mt-0.5 text-xs text-white/45">About {nameOf(g.trackId)}</p>}
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                        {g.shareToken ? (<>
                          <button type="button" className="text-xs font-semibold text-[#c9f53b] hover:underline" onClick={async () => { await navigator.clipboard.writeText(`${location.origin}/clip/${g.shareToken}`).catch(() => {}); setShared(g.id); setTimeout(() => setShared(null), 2000); }}>{shared === g.id ? "Link copied" : "Copy player link"}</button>
                          <a className="text-xs font-semibold text-emerald-300 hover:underline" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${g.label}: ${typeof location === "undefined" ? "" : location.origin}/clip/${g.shareToken}`)}`}>Send on WhatsApp</a>
                          <button type="button" className="text-xs font-semibold text-white/50 hover:underline" onClick={async () => { setTags((l) => l.map((x) => (x.id === g.id ? { ...x, shareToken: null } : x))); await unshareTag(job.id, g.id); }}>Stop sharing</button>
                        </>) : <button type="button" className="inline-flex items-center gap-1 text-xs font-semibold text-[#c9f53b] hover:underline" onClick={async () => { const r = await shareTag(job.id, g.id); if (r.ok && r.token) setTags((l) => l.map((x) => (x.id === g.id ? { ...x, shareToken: r.token! } : x))); }}><Share2 className="size-3" />Share with players</button>}
                        <button type="button" className="text-xs font-semibold text-rose-300 hover:underline" onClick={async () => { setTags((l) => l.filter((x) => x.id !== g.id)); await deleteTag(job.id, g.id); }}>Delete</button></div></li>))}</ul>
                  {loop && <button type="button" className={ghost} onClick={() => setLoop(null)}>Stop looping the clip</button>}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
      {doc && (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Period">
            <span className={`text-[11px] font-bold uppercase tracking-[.16em] text-white/55`}>Period</span>
            {([["all", "Whole match"], ["first", "1st half"], ["second", "2nd half"]] as const).map(([k, text]) => <button key={k} type="button" aria-pressed={period === k} disabled={k !== "all" && !half} onClick={() => setPeriod(k)} className={`h-8 rounded-[2px] px-3 text-[12px] font-bold uppercase tracking-wider transition disabled:opacity-35 ${period === k ? "bg-[#c9f53b] text-black" : "border border-white/15 bg-white/[.06] text-white/85 hover:bg-white/15"}`}>{text}</button>)}
            {!half && <span className="text-[12px] text-white/40">Mark where the second half starts (Halftime button) to compare halves.</span>}
          </div>
          <AnalystPanel dismissed={dismissed} onDismiss={dismiss} onRestore={restore} onShare={shareClip} onSharePlaylist={sharePlayerClips} doc={doc} own={ownTeam} period={range} name={nameOf} mapped={mapped} nameOf={nameOf} onSeek={seekLoop} onClip={clipsFrom} onTag={quickTag} tagCounts={tagCounts} lead={lead} setLead={setLead} />
        </>
      )}
      {toast && <div role="status" className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 bg-[#c9f53b] px-4 py-2 text-sm font-bold text-black shadow-xl">{toast}</div>}
      {report && doc && <HalftimeReport reportToken={job.reportToken ?? null} dismissed={dismissed} jobId={job.id} doc={doc} own={ownTeam} name={nameOf} split={half} now={t} onSplit={setHalf} onClose={() => setReport(false)} />}
      {calibrating && doc && <Calibrate jobId={job.id} getVideo={getVideo} fps={doc.video.fps} size={{ width: doc.video.width, height: doc.video.height }} initial={job.calibration?.keyframes ?? []} onClose={() => setCalibrating(false)} />}
    </div>
    </div>
  );
}
