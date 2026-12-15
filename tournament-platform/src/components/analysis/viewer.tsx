"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addTag, deleteTag, mapTrack, setOwnTeam } from "@/app/actions/analysis";
import { TAG_PRESETS, frameAt, fmtClock } from "@/lib/analysis";
import { NEUTRAL, TEAM_COLOR, attackDirection, controlGrid, pressers, speedColor, teamShape, trail, type AnalysisDoc } from "@/lib/analysis-lenses";
import { btnGhost, btnLime } from "@/components/workspace/ui";
import { Calibrate } from "./calibrate";
import { drawPitch } from "./pitch-draw";

type Tag = { id: string; startSec: number; endSec: number; label: string; note: string; trackId: number | null };
type Squad = { id: string; name: string; shirt: number | null };
type Job = { id: string; title: string; ownTeam: number | null; mapping: Record<string, string>; calibration: { keyframes: { frame: number; points: { v: number; x: number; y: number }[] }[] } | null; status: string };

const LENSES = [
  { id: "players", label: "Players", metres: false, hint: "Boxes and shirt names on the video" },
  { id: "trails", label: "Trails", metres: false, hint: "Where everyone has just run" },
  { id: "speed", label: "Speed", metres: true, hint: "Running speed in km/h, coloured cool to hot" },
  { id: "possession", label: "Possession", metres: true, hint: "Who has the ball" },
  { id: "pressing", label: "Pressing", metres: true, hint: "Opponents closing down the ball carrier" },
  { id: "spaces", label: "Spaces", metres: true, hint: "Which team controls which part of the pitch" },
  { id: "shape", label: "Shape", metres: true, hint: "Team outline and defensive line" },
  { id: "recoveries", label: "Recoveries", metres: true, hint: "Where the ball was won back" },
  { id: "heat", label: "Heatmap", metres: true, hint: "Where the selected player spent the game" },
] as const;
type LensId = (typeof LENSES)[number]["id"];
const ROLE_COLOR = { referee: "#facc15", goalkeeper: "#a3e635" } as const;

export function AnalysisViewer({ job, tags: initialTags, squad }: { job: Job; tags: Tag[]; squad: Squad[] }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const radar = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<AnalysisDoc | null>(null);
  const [loadError, setLoadError] = useState("");
  const [lenses, setLenses] = useState<Set<LensId>>(new Set(["players"]));
  const [sel, setSel] = useState<number | null>(null);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [tab, setTab] = useState<"lenses" | "players" | "clips">("lenses");
  const [tags, setTags] = useState(initialTags);
  const [calibrating, setCalibrating] = useState(false);
  const [own, setOwn] = useState<number | null>(job.ownTeam);
  const [mapping, setMapping] = useState(job.mapping);
  const [loop, setLoop] = useState<{ a: number; b: number } | null>(null);
  const [form, setForm] = useState({ label: "", note: "", a: 0, b: 5 });
  const [formError, setFormError] = useState("");

  useEffect(() => {
    let live = true;
    fetch(`/api/analysis/${job.id}/data`).then((r) => (r.ok ? r.json() : Promise.reject(new Error("not ready")))).then((d) => live && setDoc(d)).catch(() => live && setLoadError("The analysis could not be loaded yet."));
    return () => { live = false; };
  }, [job.id, job.status]);

  const times = useMemo(() => Float64Array.from((doc?.frames ?? []).map((f) => f.t)), [doc]);
  const metres = !!doc?.pitch;
  const nameOf = useCallback((id: number) => {
    const p = squad.find((s) => s.id === mapping[String(id)]);
    return p ? (p.shirt ? `${p.shirt} ${p.name.split(" ").slice(-1)[0]}` : p.name) : `#${id}`;
  }, [squad, mapping]);

  useEffect(() => { const v = videoRef.current; if (v && Number.isFinite(v.duration) && v.duration > 0) setDuration(v.duration); }, [doc]);
  const getVideo = useCallback(() => videoRef.current, []);
  const toggle = (id: LensId) => setLenses((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  // ---- drawing -----------------------------------------------------------------------------------------------
  useEffect(() => {
    if (!doc) return;
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const v = videoRef.current, oc = overlay.current, rc = radar.current, box = wrap.current;
      if (!v || !oc || !box) return;
      const time = v.currentTime;
      if (loop && time >= loop.b) { v.currentTime = loop.a; }
      setT((p) => (Math.abs(p - time) > 0.2 ? time : p));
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
      const colour = (id: number) => { const i = info(id); return i?.role === "referee" ? ROLE_COLOR.referee : teamOf(id) === null ? NEUTRAL : TEAM_COLOR[teamOf(id)!]; };
      const feet = new Map(fr.tracks.map((r) => [r[0], [((r[2] + r[4]) / 2) * k, r[5] * k] as [number, number]]));
      g.lineWidth = Math.max(1.5, 2 * dpr); g.font = `600 ${11 * dpr}px system-ui, sans-serif`; g.textBaseline = "bottom";

      if (lenses.has("trails")) {
        const dt = doc.video.stride / doc.video.fps;
        for (const r of fr.tracks) {
          g.strokeStyle = colour(r[0]); g.globalAlpha = 0.7; g.beginPath(); let first = true;
          for (let i = Math.max(0, idx - Math.round(3 / dt)); i <= idx; i++) {
            const row = doc.frames[i].tracks.find((q) => q[0] === r[0]);
            if (!row) continue;
            const x = ((row[2] + row[4]) / 2) * k, y = row[5] * k;
            if (first) { g.moveTo(x, y); first = false; } else g.lineTo(x, y);
          }
          g.stroke(); g.globalAlpha = 1;
        }
      }
      if (lenses.has("players") || lenses.has("speed")) {
        for (const r of fr.tracks) {
          const [id, , x1, y1, x2, y2] = r;
          const speed = pf?.p.find((q) => q[0] === id)?.[3];
          const col = lenses.has("speed") && speed !== undefined ? speedColor(speed) : colour(id);
          g.strokeStyle = col; g.lineWidth = (id === sel ? 3.5 : 1.75) * dpr;
          if (lenses.has("players")) g.strokeRect(x1 * k, y1 * k, (x2 - x1) * k, (y2 - y1) * k);
          else { g.beginPath(); g.ellipse(((x1 + x2) / 2) * k, y2 * k, ((x2 - x1) / 2) * k, ((x2 - x1) / 5) * k, 0, 0, Math.PI * 2); g.stroke(); }
          const label = [lenses.has("players") || id === sel ? nameOf(id) : "", lenses.has("speed") && speed !== undefined ? `${speed.toFixed(0)} km/h` : ""].filter(Boolean).join("  ");
          if (label) { const w = g.measureText(label).width + 8 * dpr; g.fillStyle = "rgba(0,0,0,.72)"; g.fillRect(x1 * k, y1 * k - 16 * dpr, w, 15 * dpr); g.fillStyle = "#fff"; g.fillText(label, x1 * k + 4 * dpr, y1 * k - 3 * dpr); }
        }
      }
      if (fr.ball) { g.fillStyle = "#fff"; g.strokeStyle = "#000"; g.lineWidth = 2 * dpr; g.beginPath(); g.arc(fr.ball[0] * k, fr.ball[1] * k, 5 * dpr, 0, Math.PI * 2); g.fill(); g.stroke(); if (fr.ball[2] === 0) { g.setLineDash([3 * dpr, 3 * dpr]); g.beginPath(); g.arc(fr.ball[0] * k, fr.ball[1] * k, 9 * dpr, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); } }
      if (lenses.has("possession") && pf?.c != null && feet.has(pf.c)) { const [x, y] = feet.get(pf.c)!; g.strokeStyle = "#c9f53b"; g.lineWidth = 3 * dpr; g.beginPath(); g.arc(x, y, 18 * dpr, 0, Math.PI * 2); g.stroke(); }
      if (lenses.has("pressing") && pf && pf.c != null) {
        const ps = pf.p.map(([id, x, y]) => ({ id, x, y, team: teamOf(id) ?? -1 }));
        g.strokeStyle = "#f43f5e"; g.lineWidth = 2 * dpr;
        for (const l of pressers(ps, pf.c)) { const a = feet.get(l.id), b = feet.get(pf.c); if (a && b) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }
      }
      if (lenses.has("recoveries") && doc.pitch) {
        const ev = doc.pitch.events.find((e) => e.kind === "recovery" && time >= e.t && time - e.t < 2);
        if (ev) { g.fillStyle = "rgba(16,185,129,.9)"; g.fillRect(12 * dpr, 12 * dpr, 190 * dpr, 28 * dpr); g.fillStyle = "#fff"; g.font = `700 ${14 * dpr}px system-ui`; g.textBaseline = "middle"; g.fillText(`Recovery ${nameOf(ev.track)}`, 20 * dpr, 27 * dpr); }
      }

      // Radar
      if (rc && doc.pitch) {
        const rw = Math.round(rc.clientWidth * dpr), rh = Math.round(rw * 70 / 120);
        if (rc.width !== rw || rc.height !== rh) { rc.width = rw; rc.height = rh; }
        const r = rc.getContext("2d")!; const m = 8 * dpr; const w = rw - 2 * m, h = rh - 2 * m;
        const X = (x: number) => m + (x / 120) * w, Y = (y: number) => m + (y / 70) * h;
        r.clearRect(0, 0, rw, rh); drawPitch(r, m, m, w, h);
        const pl = (pf?.p ?? []).map(([id, x, y]) => ({ id, x, y, team: teamOf(id) ?? -1 })).filter((p) => p.team >= 0);
        if (lenses.has("spaces")) {
          const [gx, gy] = doc.pitch.grid; const cells = controlGrid(pl, doc.pitch.grid, 120, 70);
          for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { const tm = cells[j * gx + i]; if (tm < 0) continue; r.fillStyle = TEAM_COLOR[tm] + "66"; r.fillRect(X((i / gx) * 120), Y((j / gy) * 70), w / gx + 1, h / gy + 1); }
        }
        if (lenses.has("heat") && sel !== null && doc.pitch.stats[String(sel)]) {
          const heat = doc.pitch.stats[String(sel)].heat; const mx = Math.max(1, ...heat.flat());
          heat.forEach((row, j) => row.forEach((n, i) => { if (n) { r.fillStyle = `rgba(250,204,21,${0.12 + 0.75 * (n / mx)})`; r.fillRect(X((i / row.length) * 120), Y((j / heat.length) * 70), w / row.length + 1, h / heat.length + 1); } }));
        }
        if (lenses.has("shape")) for (const tm of [0, 1]) {
          const s = teamShape(pl, tm, attackDirection(doc, tm)); if (!s || s.hull.length < 3) continue;
          r.strokeStyle = TEAM_COLOR[tm]; r.lineWidth = 2 * dpr; r.beginPath(); s.hull.forEach(([x, y], n) => (n ? r.lineTo(X(x), Y(y)) : r.moveTo(X(x), Y(y)))); r.closePath(); r.stroke();
          r.setLineDash([5 * dpr, 4 * dpr]); r.beginPath(); r.moveTo(X(s.line), m); r.lineTo(X(s.line), m + h); r.stroke(); r.setLineDash([]);
        }
        if (lenses.has("pressing") && pf?.c != null) { r.strokeStyle = "#f43f5e"; r.lineWidth = 2 * dpr; for (const l of pressers(pl, pf.c)) { r.beginPath(); r.moveTo(X(l.from[0]), Y(l.from[1])); r.lineTo(X(l.to[0]), Y(l.to[1])); r.stroke(); } }
        if (lenses.has("trails")) { const dt = doc.video.stride / doc.video.fps; for (const p of pl) { const path = trail(doc.pitch.frames, p.id, idx, 3, dt); r.strokeStyle = TEAM_COLOR[p.team] + "aa"; r.lineWidth = 1.5 * dpr; r.beginPath(); path.forEach(([x, y], n) => (n ? r.lineTo(X(x), Y(y)) : r.moveTo(X(x), Y(y)))); r.stroke(); } }
        for (const p of pl) { r.fillStyle = TEAM_COLOR[p.team]; r.strokeStyle = p.id === sel ? "#fff" : "#000"; r.lineWidth = (p.id === sel ? 3 : 1) * dpr; r.beginPath(); r.arc(X(p.x), Y(p.y), (p.id === sel ? 6 : 4.5) * dpr, 0, Math.PI * 2); r.fill(); r.stroke(); }
        if (lenses.has("recoveries")) for (const e of doc.pitch.events) if (e.kind === "recovery") { r.fillStyle = "#10b981"; r.beginPath(); r.arc(X(e.x), Y(e.y), 3 * dpr, 0, Math.PI * 2); r.fill(); }
        if (pf?.b) { r.fillStyle = "#fff"; r.strokeStyle = "#000"; r.lineWidth = dpr; r.beginPath(); r.arc(X(pf.b[0]), Y(pf.b[1]), 3.5 * dpr, 0, Math.PI * 2); r.fill(); r.stroke(); }
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [doc, lenses, sel, times, nameOf, loop]);

  // ---- controls ----------------------------------------------------------------------------------------------
  const seek = (s: number) => { const v = videoRef.current; if (v) { v.currentTime = Math.max(0, Math.min(v.duration || s, s)); setT(v.currentTime); } };
  const toggleBtn = () => { const v = videoRef.current; if (!v) return; if (v.paused) void v.play(); else v.pause(); };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) || calibrating) return;
      const v = videoRef.current; if (!v) return;
      if (e.code === "Space") { e.preventDefault(); toggleBtn(); }
      if (e.code === "ArrowRight") seek(v.currentTime + (e.shiftKey ? 0.2 : 5));
      if (e.code === "ArrowLeft") seek(v.currentTime - (e.shiftKey ? 0.2 : 5));
    };
    window.addEventListener("keydown", on); return () => window.removeEventListener("keydown", on);
  }, [calibrating]);

  function pickOnVideo(e: React.MouseEvent) {
    if (!doc) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const k = doc.video.width / rect.width, x = (e.clientX - rect.left) * k, y = (e.clientY - rect.top) * k;
    const fr = doc.frames[Math.max(0, frameAt(times, videoRef.current?.currentTime ?? 0))];
    const hit = fr?.tracks.find((r) => x >= r[2] && x <= r[4] && y >= r[3] && y <= r[5]);
    if (hit) { setSel(hit[0]); setTab("players"); } else toggleBtn();
  }

  const idx = doc ? Math.max(0, frameAt(times, t)) : 0;
  const pf = doc?.pitch?.frames[idx];
  const ownTeam = own ?? 0;
  const roster = useMemo(() => {
    if (!doc) return [];
    return Object.entries(doc.tracks).filter(([, v]) => v.role !== "referee").map(([id]) => {
      const n = Number(id); const st = doc.pitch?.stats[id];
      return { id: n, team: doc.pitch?.teams[id] ?? doc.tracks[id].team, frames: doc.tracks[id].frames, st };
    }).sort((a, b) => (b.st?.distance_m ?? b.frames / 1000) - (a.st?.distance_m ?? a.frames / 1000));
  }, [doc]);
  const events = doc?.pitch?.events ?? [];
  const dir = doc && metres ? attackDirection(doc, ownTeam) : 1;
  const shape = doc && pf ? teamShape(pf.p.map(([id, x, y]) => ({ id, x, y, team: doc.pitch!.teams[String(id)] ?? -1 })).filter((p) => p.team >= 0), ownTeam, dir) : null;

  async function saveTag() {
    setFormError("");
    const label = form.label.trim();
    if (!label) { setFormError("Pick or type a label."); return; }
    const res = await addTag(job.id, { startSec: form.a, endSec: form.b, label, note: form.note, trackId: sel });
    if (!res.ok) { setFormError(res.error); return; }
    setTags((l) => [...l, { id: res.id ?? crypto.randomUUID(), startSec: form.a, endSec: form.b, label, note: form.note, trackId: sel }].sort((x, y) => x.startSec - y.startSec));
    setForm({ label: "", note: "", a: form.b, b: form.b + 5 });
  }

  const tabBtn = (id: typeof tab, label: string) => <button type="button" onClick={() => setTab(id)} aria-pressed={tab === id} className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === id ? "border-[#14160f] font-semibold" : "border-transparent text-black/55 hover:text-black"}`}>{label}</button>;

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-3">
        <div ref={wrap} onClick={pickOnVideo} className="relative w-full cursor-pointer overflow-hidden rounded-lg bg-black" style={{ aspectRatio: doc ? `${doc.video.width} / ${doc.video.height}` : "16 / 9" }}>
          <video ref={videoRef} src={`/api/analysis/${job.id}/video`} preload="auto" playsInline className="absolute inset-0 size-full"
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)} onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)} />
          <canvas ref={overlay} className="pointer-events-none absolute inset-0 size-full" />
          {!doc && <p className="absolute inset-0 grid place-items-center text-sm text-white/80">{loadError || "Loading analysis…"}</p>}
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-black/10 bg-white px-3 py-2">
          <button type="button" onClick={toggleBtn} className={btnGhost} aria-label={playing ? "Pause" : "Play"}>{playing ? "Pause" : "Play"}</button>
          <span className="w-24 text-sm tabular-nums text-black/70">{fmtClock(t)} / {fmtClock(duration)}</span>
          <div className="relative h-8 flex-1 cursor-pointer" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * duration); }} role="slider" aria-label="Timeline" aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(t)} tabIndex={0}>
            <div className="absolute inset-x-0 top-3.5 h-1.5 rounded-full bg-black/10"><div className="h-full rounded-full bg-[#14160f]" style={{ width: `${duration ? (t / duration) * 100 : 0}%` }} /></div>
            {tags.map((g) => <span key={g.id} title={g.label} className="absolute top-1.5 h-2 rounded-sm bg-sky-500" style={{ left: `${(g.startSec / (duration || 1)) * 100}%`, width: `${Math.max(0.6, ((g.endSec - g.startSec) / (duration || 1)) * 100)}%` }} />)}
            {events.map((e, i) => <span key={i} title={`${e.kind === "recovery" ? "Recovery" : "Press"} ${fmtClock(e.t)}`} className={`absolute top-6 size-2 -translate-x-1/2 rounded-full ${e.kind === "recovery" ? "bg-emerald-500" : "bg-rose-500"}`} style={{ left: `${(e.t / (duration || 1)) * 100}%` }} />)}
          </div>
          <select aria-label="Playback speed" className="h-9 rounded-md border border-black/15 px-2 text-sm" defaultValue="1" onChange={(e) => { if (videoRef.current) videoRef.current.playbackRate = Number(e.target.value); }}>{[0.25, 0.5, 1, 2].map((s) => <option key={s} value={s}>{s}x</option>)}</select>
        </div>
        <p className="text-xs text-black/50">Space plays or pauses. Arrow keys jump 5 s, with Shift 0.2 s. Click a player on the video to follow them.</p>
      </div>

      <aside className="min-w-0 space-y-3">
        <div className="overflow-hidden rounded-lg border border-black/10 bg-white">
          {metres ? <canvas ref={radar} className="block w-full" aria-label="Pitch radar" /> : (
            <div className="p-4 text-sm">
              <p className="font-semibold">Mark the pitch to measure in metres</p>
              <p className="mt-1 text-black/60">Click a few landmarks (corners, penalty box, centre circle) on one frame. This unlocks speed, distance, space, pressing, shape and the radar.</p>
              <button type="button" className={`${btnLime} mt-3`} onClick={() => setCalibrating(true)} disabled={!doc}>Mark the pitch</button>
            </div>
          )}
        </div>
        {metres && pf && (
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg border border-black/10 bg-white p-2"><p className="text-black/55">Possession</p><p className="mt-0.5 text-sm font-bold tabular-nums">{Math.round((doc!.pitch!.possession[ownTeam]) * 100)}%</p></div>
            <div className="rounded-lg border border-black/10 bg-white p-2"><p className="text-black/55">Space now</p><p className="mt-0.5 text-sm font-bold tabular-nums">{pf.sp === null ? "-" : `${Math.round((ownTeam === 0 ? pf.sp : 1 - pf.sp) * 100)}%`}</p></div>
            <div className="rounded-lg border border-black/10 bg-white p-2"><p className="text-black/55">Pressers</p><p className="mt-0.5 text-sm font-bold tabular-nums">{pf.pr}</p></div>
            {shape && <>
              <div className="rounded-lg border border-black/10 bg-white p-2"><p className="text-black/55">Our line</p><p className="mt-0.5 text-sm font-bold tabular-nums">{Math.round(dir === 1 ? shape.line : 120 - shape.line)} m</p></div>
              <div className="rounded-lg border border-black/10 bg-white p-2"><p className="text-black/55">Our depth</p><p className="mt-0.5 text-sm font-bold tabular-nums">{Math.round(shape.depth)} m</p></div>
              <div className="rounded-lg border border-black/10 bg-white p-2"><p className="text-black/55">Our width</p><p className="mt-0.5 text-sm font-bold tabular-nums">{Math.round(shape.width)} m</p></div>
            </>}
          </div>
        )}

        <div className="rounded-lg border border-black/10 bg-white">
          <div className="flex border-b border-black/10 px-2">{tabBtn("lenses", "Lenses")}{tabBtn("players", "Players")}{tabBtn("clips", `Clips (${tags.length})`)}</div>
          <div className="p-3">
            {tab === "lenses" && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">{LENSES.map((l) => {
                  const off = l.metres && !metres, on = lenses.has(l.id);
                  return <button key={l.id} type="button" disabled={off} title={off ? "Needs the pitch marked first" : l.hint} aria-pressed={on} onClick={() => toggle(l.id)}
                    className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 ${on ? "bg-[#14160f] text-white ring-[#14160f]" : "bg-white text-black/75 ring-black/15 hover:ring-black/40"} disabled:opacity-40`}>{l.label}</button>;
                })}</div>
                <p className="text-xs text-black/55">{LENSES.filter((l) => lenses.has(l.id)).map((l) => l.hint).join(". ") || "Pick a lens."}</p>
                <div className="flex items-center gap-2 text-sm"><span className="text-black/60">Our side</span>
                  {[0, 1].map((tm) => <button key={tm} type="button" aria-pressed={own === tm} onClick={async () => { setOwn(tm); await setOwnTeam(job.id, tm as 0 | 1); }} className="flex items-center gap-1.5 rounded-md px-2 py-1 ring-1 ring-black/15 aria-pressed:ring-2 aria-pressed:ring-black"><span className="size-3 rounded-full" style={{ background: TEAM_COLOR[tm] }} />{tm === 0 ? "Blue" : "Orange"}</button>)}</div>
                {metres && <div className="space-y-1"><p className="text-xs font-semibold text-black/60">Moments</p>
                  <ul className="max-h-40 space-y-1 overflow-auto text-sm">{events.length === 0 && <li className="text-black/50">None found yet.</li>}{events.map((e, i) => (
                    <li key={i}><button type="button" onClick={() => seek(Math.max(0, e.t - 2))} className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-black/5"><span className={`size-2 rounded-full ${e.kind === "recovery" ? "bg-emerald-500" : "bg-rose-500"}`} /><span className="tabular-nums text-black/55">{fmtClock(e.t)}</span><span>{e.kind === "recovery" ? "Ball won" : `Pressed by ${e.n}`}</span><span className="text-black/50">{nameOf(e.track)}</span></button></li>))}</ul></div>}
                {metres && <button type="button" className={btnGhost} onClick={() => setCalibrating(true)}>Adjust pitch marks</button>}
              </div>
            )}
            {tab === "players" && (
              <div className="max-h-[420px] overflow-auto">
                <table className="w-full text-sm"><thead className="text-left text-xs text-black/55"><tr><th className="py-1 font-medium">Who</th><th className="font-medium">Dist</th><th className="font-medium">Top</th><th className="font-medium">Sprints</th></tr></thead>
                  <tbody>{roster.slice(0, 40).map((r) => (
                    <tr key={r.id} onClick={() => setSel(r.id)} className={`cursor-pointer border-t border-black/5 ${sel === r.id ? "bg-[#c9f53b]/30" : "hover:bg-black/5"}`}>
                      <td className="py-1.5"><span className="mr-1.5 inline-block size-2.5 rounded-full align-middle" style={{ background: r.team === null ? NEUTRAL : TEAM_COLOR[r.team] }} />{nameOf(r.id)}</td>
                      <td className="tabular-nums">{r.st ? `${(r.st.distance_m / 1000).toFixed(2)} km` : "-"}</td><td className="tabular-nums">{r.st ? `${r.st.top_speed_kmh.toFixed(0)}` : "-"}</td><td className="tabular-nums">{r.st?.sprints ?? "-"}</td></tr>))}</tbody></table>
                {sel !== null && (
                  <label className="mt-3 block text-sm font-medium">Who is {nameOf(sel)}?
                    <select className="mt-1 h-9 w-full rounded-md border border-black/15 bg-white px-2 text-sm" value={mapping[String(sel)] ?? ""} onChange={async (e) => {
                      const v = e.target.value || null; const next = { ...mapping };
                      for (const k of Object.keys(next)) if (next[k] === v) delete next[k];
                      if (v) next[String(sel)] = v; else delete next[String(sel)];
                      setMapping(next); await mapTrack(job.id, sel, v);
                    }}><option value="">Not linked</option>{squad.map((p) => <option key={p.id} value={p.id}>{p.shirt ? `${p.shirt}. ` : ""}{p.name}</option>)}</select></label>)}
                <p className="mt-2 text-xs text-black/50">Numbers belong to the figure the system followed. Link each to a squad player once and their stats carry your names. A figure that leaves the picture and returns can get a new number.</p>
              </div>
            )}
            {tab === "clips" && (
              <div className="space-y-3">
                <div className="space-y-2 rounded-md bg-black/[.03] p-2.5">
                  <div className="flex flex-wrap gap-1.5">{TAG_PRESETS.map((p) => <button key={p} type="button" onClick={() => setForm((f) => ({ ...f, label: p }))} aria-pressed={form.label === p} className="rounded-full px-2.5 py-1 text-xs ring-1 ring-black/15 aria-pressed:bg-[#14160f] aria-pressed:text-white">{p}</button>)}</div>
                  <input className="h-9 w-full rounded-md border border-black/15 px-2 text-sm" placeholder="Label" value={form.label} maxLength={60} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} />
                  <textarea className="w-full rounded-md border border-black/15 p-2 text-sm" rows={2} placeholder="Coaching note (optional)" value={form.note} maxLength={600} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <button type="button" className={btnGhost} onClick={() => setForm((f) => ({ ...f, a: Math.max(0, t - 5), b: t + 5 }))}>Last 5 s to next 5 s</button>
                    <button type="button" className={btnGhost} onClick={() => setForm((f) => ({ ...f, a: t, b: Math.max(t, f.b) }))}>Start here</button>
                    <button type="button" className={btnGhost} onClick={() => setForm((f) => ({ ...f, b: Math.max(f.a, t) }))}>End here</button>
                    <span className="tabular-nums text-black/60">{fmtClock(form.a)} to {fmtClock(form.b)}{sel !== null ? `, about ${nameOf(sel)}` : ""}</span>
                  </div>
                  {formError && <p role="alert" className="text-sm text-red-700">{formError}</p>}
                  <button type="button" className={btnLime} onClick={saveTag}>Save clip</button>
                </div>
                <ul className="space-y-1.5">{tags.length === 0 && <li className="text-sm text-black/50">No clips yet. Tag a moment to build a teaching playlist.</li>}{tags.map((g) => (
                  <li key={g.id} className="rounded-md border border-black/10 p-2 text-sm">
                    <div className="flex items-center justify-between gap-2"><button type="button" className="font-semibold hover:underline" onClick={() => { setLoop({ a: g.startSec, b: g.endSec }); seek(g.startSec); void videoRef.current?.play(); }}>{g.label}</button>
                      <span className="tabular-nums text-xs text-black/55">{fmtClock(g.startSec)} to {fmtClock(g.endSec)}</span></div>
                    {g.note && <p className="mt-1 text-black/70">{g.note}</p>}
                    {g.trackId !== null && <p className="mt-0.5 text-xs text-black/50">About {nameOf(g.trackId)}</p>}
                    <button type="button" className="mt-1 text-xs text-red-700 hover:underline" onClick={async () => { setTags((l) => l.filter((x) => x.id !== g.id)); await deleteTag(job.id, g.id); }}>Delete</button></li>))}</ul>
                {loop && <button type="button" className={btnGhost} onClick={() => setLoop(null)}>Stop looping the clip</button>}
              </div>
            )}
          </div>
        </div>
      </aside>
      {calibrating && doc && <Calibrate jobId={job.id} getVideo={getVideo} fps={doc.video.fps} size={{ width: doc.video.width, height: doc.video.height }} initial={job.calibration?.keyframes ?? []} onClose={() => setCalibrating(false)} />}
    </div>
  );
}
