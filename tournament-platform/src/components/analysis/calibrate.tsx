"use client";
import { useEffect, useRef, useState } from "react";
import { EASY_POINTS, PITCH_POINTS, checkCalibration } from "@/lib/analysis";
import { saveCalibration } from "@/app/actions/analysis";
import { drawPitch } from "./pitch-draw";

type Pt = { v: number; x: number; y: number };
type Key = { frame: number; points: Pt[] };

/**
 * Marks known pitch landmarks on a still of the video so the worker can convert pixels to metres.
 * Pick a landmark on the pitch diagram, then click where it is in the frame. Four or more points per frame.
 * A fixed camera needs one frame; a panning camera needs a new frame every few seconds.
 */
const ghost = "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[.06] px-3.5 text-sm font-semibold text-white/90 transition hover:bg-white/15";
const lime = "inline-flex h-11 items-center justify-center rounded-lg bg-[#c9f53b] px-4 text-sm font-bold text-black transition hover:bg-[#d8ff55] disabled:opacity-50";

export function Calibrate({ jobId, getVideo, fps, size, initial, onClose }: { jobId: string; getVideo: () => HTMLVideoElement | null; fps: number; size: { width: number; height: number }; initial: Key[]; onClose: () => void }) {
  const frameRef = useRef<HTMLCanvasElement>(null);
  const diagRef = useRef<HTMLCanvasElement>(null);
  // Snapshot the paused video once, when the panel opens (lazy state: runs a single time).
  const [snap] = useState(() => {
    const video = getVideo();
    if (!video) return null;
    video.pause();
    const c = document.createElement("canvas");
    c.width = size.width; c.height = size.height;
    c.getContext("2d")!.drawImage(video, 0, 0, size.width, size.height);
    return { still: c, frame: Math.round(video.currentTime * fps) };
  });
  const still = snap?.still ?? null;

  const [keys, setKeys] = useState<Key[]>(initial);
  const [cur, setCur] = useState<Key | null>(() => (snap ? initial.find((k) => k.frame === snap.frame) ?? { frame: snap.frame, points: [] } : null));
  const [pick, setPick] = useState<number>(EASY_POINTS[0]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const c = frameRef.current;
    if (!c || !still) return;
    c.width = still.width; c.height = still.height;
    const g = c.getContext("2d")!;
    g.drawImage(still, 0, 0);
    const r = Math.max(6, still.width / 160);
    for (const p of cur?.points ?? []) {
      g.fillStyle = "#c9f53b"; g.strokeStyle = "#000"; g.lineWidth = r / 4;
      g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = "#000"; g.font = `bold ${r * 2}px sans-serif`; g.fillText(String(p.v), p.x + r * 1.3, p.y - r * 0.6);
    }
  }, [still, cur]);

  useEffect(() => {
    const c = diagRef.current;
    if (!c) return;
    const w = c.width, h = c.height, m = 14;
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, w, h);
    drawPitch(g, m, m, w - 2 * m, h - 2 * m);
    const done = new Set((cur?.points ?? []).map((p) => p.v));
    for (const p of PITCH_POINTS) {
      const x = m + (p.x / 120) * (w - 2 * m), y = m + (p.y / 70) * (h - 2 * m);
      g.beginPath(); g.arc(x, y, p.v === pick ? 8 : 5.5, 0, Math.PI * 2);
      g.fillStyle = p.v === pick ? "#c9f53b" : done.has(p.v) ? "#38bdf8" : EASY_POINTS.includes(p.v as never) ? "#fff" : "rgba(255,255,255,.45)";
      g.fill(); g.strokeStyle = "#000"; g.lineWidth = 1; g.stroke();
    }
  }, [pick, cur]);

  function onDiagram(e: React.MouseEvent<HTMLCanvasElement>) {
    const c = e.currentTarget, rect = c.getBoundingClientRect(), m = 14;
    const px = ((e.clientX - rect.left) / rect.width) * c.width, py = ((e.clientY - rect.top) / rect.height) * c.height;
    let best = 14 * 14, hit = 0;
    for (const p of PITCH_POINTS) {
      const d = (m + (p.x / 120) * (c.width - 2 * m) - px) ** 2 + (m + (p.y / 70) * (c.height - 2 * m) - py) ** 2;
      if (d < best) { best = d; hit = p.v; }
    }
    if (hit) setPick(hit);
  }

  function onFrame(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!cur) return;
    const c = e.currentTarget, rect = c.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * c.width), y = Math.round(((e.clientY - rect.top) / rect.height) * c.height);
    const points = [...cur.points.filter((p) => p.v !== pick), { v: pick, x, y }];
    setCur({ ...cur, points });
    const next = EASY_POINTS.find((v) => !points.some((p) => p.v === v));
    if (next) setPick(next);
  }

  function commit(): Key[] | null {
    if (!cur) return keys;
    if (cur.points.length === 0) return keys;
    if (cur.points.length < 4) { setError("Mark at least 4 points on this frame, or clear it."); return null; }
    const next = [...keys.filter((k) => k.frame !== cur.frame), cur].sort((a, b) => a.frame - b.frame);
    setKeys(next);
    return next;
  }

  async function save() {
    setError("");
    const all = commit();
    if (!all) return;
    const check = checkCalibration({ keyframes: all });
    if (!check.ok) { setError(check.error); return; }
    setBusy(true);
    const res = await saveCalibration(jobId, check.value);
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/85 p-3 backdrop-blur-sm sm:p-6" role="dialog" aria-modal="true" aria-label="Mark the pitch">
      <div className="mx-auto flex min-h-0 w-full max-w-[1400px] flex-1 flex-col gap-3 rounded-2xl bg-[#0b0e13] p-5 text-white ring-1 ring-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-3xl font-bold uppercase tracking-wide">Mark the pitch</h2>
            <p className="text-sm text-white/60">1. Pick a landmark on the diagram. 2. Click where it is in the video frame. Four or more points. Use lines and corners you can see clearly.</p>
          </div>
          <button type="button" onClick={onClose} className={ghost}>Close</button>
        </div>
        <div className="grid min-h-0 flex-1 gap-4 overflow-auto lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            <canvas ref={frameRef} onClick={onFrame} className="w-full cursor-crosshair rounded-xl bg-black ring-1 ring-white/10" aria-label="Video frame. Click to place the selected landmark." />
            <p className="mt-1.5 text-xs text-white/45">Frame {cur?.frame ?? 0} ({((cur?.frame ?? 0) / fps).toFixed(1)} s). Pause the video on a clear shot, then reopen this panel to mark a different moment.</p>
          </div>
          <div className="space-y-3">
            <canvas ref={diagRef} width={600} height={360} onClick={onDiagram} className="w-full cursor-pointer rounded-xl ring-1 ring-white/10" aria-label="Pitch diagram. Click a numbered point to select it." />
            <p className="text-sm text-white/85"><b className="text-[#c9f53b]">Selected:</b> {pick}. {PITCH_POINTS[pick - 1].label}</p>
            <p className="text-xs text-white/45">White dots are easy to see. Blue dots are placed on this frame. {cur?.points.length ?? 0} placed.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={ghost} onClick={() => cur && setCur({ ...cur, points: [] })}>Clear this frame</button>
              <button type="button" className={ghost} onClick={() => cur && setCur({ ...cur, points: cur.points.slice(0, -1) })}>Undo last</button>
            </div>
            {keys.length > 0 && <p className="text-xs text-white/50">Saved frames: {keys.map((k) => `${(k.frame / fps).toFixed(0)}s (${k.points.length} pts)`).join(", ")}</p>}
            {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
            <button type="button" onClick={save} disabled={busy} className={`${lime} w-full`}>{busy ? "Saving…" : "Save and measure"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
