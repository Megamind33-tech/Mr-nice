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
const ghost = "inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] border border-white/15 bg-white/[.06] px-3.5 text-sm font-semibold text-white/90 transition hover:bg-white/15";
const lime = "inline-flex h-11 items-center justify-center rounded-[2px] bg-[#c9f53b] px-4 text-sm font-bold text-black transition hover:bg-[#d8ff55] disabled:opacity-50";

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
  const [skipped, setSkipped] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const placed = new Set((cur?.points ?? []).map((p) => p.v));
  const target = EASY_POINTS.find((v) => !placed.has(v) && !skipped.includes(v)) ?? null;
  const pick = target ?? 0;
  const count = cur?.points.length ?? 0;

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

  function onFrame(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!cur || target === null) return;
    const c = e.currentTarget, rect = c.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * c.width), y = Math.round(((e.clientY - rect.top) / rect.height) * c.height);
    setCur({ ...cur, points: [...cur.points.filter((p) => p.v !== target), { v: target, x, y }] });
  }

  function commit(): Key[] | null {
    if (!cur) return keys;
    if (cur.points.length === 0) return keys;
    if (cur.points.length < 4) { setError("Please tap at least 4 spots first. Skip any you cannot see."); return null; }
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

  const enough = count >= 4;
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#04060a] p-3 sm:p-5" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.025) 1px, transparent 1px)", backgroundSize: "48px 48px" }} role="dialog" aria-modal="true" aria-label="Show the pitch">
      <div className="mx-auto flex min-h-0 w-full max-w-[1500px] flex-1 flex-col gap-4 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-4"><span className="inline-block -skew-x-12 bg-[#c9f53b] px-3 py-1 font-[family-name:var(--font-display)] text-sm font-extrabold uppercase tracking-[.14em] text-black">Pitch setup</span><h2 className="font-[family-name:var(--font-display)] text-[34px] font-bold uppercase leading-none tracking-wide">Show us the pitch</h2></div>
            <p className="mt-2 text-sm text-white/60">We will point to a spot on the pitch diagram. Tap the same spot on the video. Skip any you cannot see. You only need 4.</p>
          </div>
          <button type="button" onClick={onClose} className={ghost}>Close</button>
        </div>
        <div className="grid min-h-0 flex-1 gap-4 overflow-auto lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0">
            <canvas ref={frameRef} onClick={onFrame} className="w-full cursor-crosshair bg-black ring-1 ring-white/15" aria-label="Video frame. Tap where the highlighted spot is." />
            <p className="mt-1.5 text-xs text-white/45">This is the video paused at {((cur?.frame ?? 0) / fps).toFixed(1)} s. If the pitch lines are hard to see here, close this, pause the video on a clearer moment and open it again.</p>
          </div>
          <div className="space-y-3">
            <div className="border border-[#c9f53b]/30 bg-[#c9f53b]/[.08] p-3.5 shadow-[inset_0_2px_0_rgba(201,245,59,.7)] [clip-path:polygon(0_0,calc(100%-18px)_0,100%_18px,100%_100%,0_100%)]">
              {target !== null ? (<>
                <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-[#c9f53b]">Next spot</p>
                <p className="mt-0.5 text-lg font-bold leading-tight">{PITCH_POINTS[target - 1].label}</p>
                <p className="mt-1 text-[13px] text-white/65">It is the glowing green dot on the diagram below. Tap that spot on the video.</p>
              </>) : (<>
                <p className="text-lg font-bold">{enough ? "That is enough. Well done." : "No spots left to try."}</p>
                <p className="mt-1 text-[13px] text-white/65">{enough ? "Press the green button to finish." : "Use Start again to try more spots."}</p>
              </>)}
            </div>
            <canvas ref={diagRef} width={600} height={360} className="w-full ring-1 ring-white/15" aria-label="Pitch diagram. The highlighted dot is the spot to tap." />
            <div className="flex items-center gap-2" aria-label={`${count} of 4 spots placed`}>
              {[0, 1, 2, 3].map((i) => <span key={i} className={`h-2 flex-1 ${i < count ? "bg-[#c9f53b]" : "bg-white/15"}`} />)}
              <span className="text-xs font-semibold text-white/60">{Math.min(count, 4)}/4{count > 4 ? ` (+${count - 4})` : ""}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {target !== null && <button type="button" className={ghost} onClick={() => setSkipped((x) => [...x, target])}>I cannot see this one</button>}
              <button type="button" className={ghost} onClick={() => cur && setCur({ ...cur, points: cur.points.slice(0, -1) })} disabled={count === 0}>Undo</button>
              <button type="button" className={ghost} onClick={() => { if (cur) setCur({ ...cur, points: [] }); setSkipped([]); }}>Start again</button>
            </div>
            {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
            <button type="button" onClick={save} disabled={busy || !enough} className={`${lime} w-full`}>{busy ? "Saving…" : enough ? "Done, measure the match" : `Tap ${4 - count} more spot${4 - count === 1 ? "" : "s"}`}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
