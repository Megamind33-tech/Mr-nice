"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, Loader2, RotateCcw, Undo2, Brush, X } from "lucide-react";
import { Slider, btn, btnBlue, checker, label } from "./graphics-ui";

const MAX = 1400;
const BACKS = [["Checker", ""], ["White", "#ffffff"], ["Red", "#d01030"], ["Black", "#000000"]] as const;

const load = (url: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Could not load the picture.")); i.src = url; });

/**
 * Touch up a cut-out by hand: Erase rubs away what should not be there (a leftover bit of background),
 * Restore paints back what was cut by mistake, taken from the original photo when we still have it.
 */
export function CutoutEditor({ cutUrl, origUrl, onSave, onClose }: { cutUrl: string; origUrl?: string; onSave: (png: Blob) => Promise<void>; onClose: () => void }) {
  const view = useRef<HTMLCanvasElement>(null);
  const edit = useRef<HTMLCanvasElement | null>(null), orig = useRef<HTMLCanvasElement | null>(null), base = useRef<HTMLCanvasElement | null>(null);
  const undo = useRef<ImageData[]>([]);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [ready, setReady] = useState(false), [error, setError] = useState(""), [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<"erase" | "restore">("erase"), [size, setSize] = useState(0.04), [soft, setSoft] = useState(0.4), [back, setBack] = useState(0), [steps, setSteps] = useState(0);

  const paint = useCallback(() => {
    const v = view.current, e = edit.current; if (!v || !e) return;
    const x = v.getContext("2d")!; x.clearRect(0, 0, v.width, v.height);
    if (BACKS[back][1]) { x.fillStyle = BACKS[back][1]; x.fillRect(0, 0, v.width, v.height); }
    x.drawImage(e, 0, 0);
  }, [back]);

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const cut = await load(cutUrl), k = Math.min(1, MAX / Math.max(cut.naturalWidth, cut.naturalHeight));
        const w = Math.round(cut.naturalWidth * k), h = Math.round(cut.naturalHeight * k);
        const mk = () => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
        const ed = mk(), bs = mk(), og = mk();
        ed.getContext("2d")!.drawImage(cut, 0, 0, w, h); bs.getContext("2d")!.drawImage(cut, 0, 0, w, h);
        const src = origUrl ? await load(origUrl).catch(() => null) : null;
        og.getContext("2d")!.drawImage(src ?? cut, 0, 0, w, h);
        if (dead) return;
        edit.current = ed; base.current = bs; orig.current = og;
        if (view.current) { view.current.width = w; view.current.height = h; }
        setReady(true);
      } catch (e) { if (!dead) setError((e as Error).message); }
    })();
    return () => { dead = true; };
  }, [cutUrl, origUrl]);
  useEffect(() => { if (ready) paint(); }, [ready, paint]);

  const at = (ev: React.PointerEvent) => { const r = view.current!.getBoundingClientRect(); return { x: ((ev.clientX - r.left) / r.width) * view.current!.width, y: ((ev.clientY - r.top) / r.height) * view.current!.height }; };
  const stamp = (p: { x: number; y: number }) => {
    const e = edit.current!, x = e.getContext("2d")!, r = size * Math.max(e.width, e.height) / 2;
    x.save();
    const g = x.createRadialGradient(p.x, p.y, r * (1 - soft), p.x, p.y, r);
    if (mode === "erase") { g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.globalCompositeOperation = "destination-out"; x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, r, 0, 7); x.fill(); }
    else {
      // Draw the original through a soft round window onto a scratch canvas, then lay it over the edit.
      const t = document.createElement("canvas"); t.width = e.width; t.height = e.height; const tx = t.getContext("2d")!;
      tx.drawImage(orig.current!, 0, 0); g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(1, "rgba(0,0,0,0)"); tx.globalCompositeOperation = "destination-in"; tx.fillStyle = g; tx.beginPath(); tx.arc(p.x, p.y, r, 0, 7); tx.fill();
      x.drawImage(t, 0, 0);
    }
    x.restore();
  };
  const down = (ev: React.PointerEvent) => {
    if (!ready) return; (ev.target as Element).setPointerCapture(ev.pointerId);
    const e = edit.current!; undo.current.push(e.getContext("2d")!.getImageData(0, 0, e.width, e.height)); if (undo.current.length > 12) undo.current.shift(); setSteps(undo.current.length);
    const p = at(ev); last.current = p; stamp(p); paint();
  };
  const move = (ev: React.PointerEvent) => {
    if (!last.current) return; const p = at(ev), l = last.current, r = (size * Math.max(edit.current!.width, edit.current!.height)) / 6;
    const d = Math.hypot(p.x - l.x, p.y - l.y), n = Math.max(1, Math.ceil(d / Math.max(2, r)));
    for (let i = 1; i <= n; i++) stamp({ x: l.x + ((p.x - l.x) * i) / n, y: l.y + ((p.y - l.y) * i) / n });
    last.current = p; paint();
  };
  const up = () => { last.current = null; };
  const undoStep = () => { const s = undo.current.pop(); if (!s) return; edit.current!.getContext("2d")!.putImageData(s, 0, 0); setSteps(undo.current.length); paint(); };
  const reset = () => { const e = edit.current!, x = e.getContext("2d")!; undo.current.push(x.getImageData(0, 0, e.width, e.height)); x.clearRect(0, 0, e.width, e.height); x.drawImage(base.current!, 0, 0); setSteps(undo.current.length); paint(); };
  const save = async () => {
    setSaving(true);
    try { const blob = await new Promise<Blob | null>((r) => edit.current!.toBlob(r, "image/png")); if (!blob) throw new Error("Could not save the picture."); await onSave(blob); }
    catch (e) { setError((e as Error).message); setSaving(false); }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Touch up the cut-out" className="fixed inset-0 z-50 flex flex-col bg-[#1b1b1b] text-[#e0e0e0]">
      <header className="flex flex-wrap items-center gap-2 border-b border-black bg-[#2b2b2b] px-3 py-2">
        <p className="mr-auto text-sm font-semibold text-white">Touch up the cut-out</p>
        <button type="button" onClick={undoStep} disabled={!steps} className={btn}><Undo2 className="size-4" />Undo</button>
        <button type="button" onClick={reset} className={btn}><RotateCcw className="size-4" />Start again</button>
        <button type="button" onClick={onClose} className={btn}><X className="size-4" />Cancel</button>
        <button type="button" onClick={save} disabled={!ready || saving} className={btnBlue}>{saving ? <Loader2 className="size-4 animate-spin" /> : null}Use this cut-out</button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="relative grid min-h-0 flex-1 place-items-center overflow-auto p-3" style={back === 0 ? checker : { background: "#2a2a2a" }}>
          {!ready && !error && <Loader2 className="size-6 animate-spin" aria-label="Loading" />}
          {error && <p role="alert" className="rounded bg-[#5a1f1f] px-3 py-2 text-sm">{error}</p>}
          <canvas ref={view} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Cut-out canvas: drag to erase or restore" className={`max-h-full max-w-full touch-none ${ready ? "" : "hidden"}`} style={{ maxHeight: "calc(100dvh - 7rem)", cursor: "crosshair", background: back === 0 ? "transparent" : undefined }} />
        </div>
        <aside className="grid shrink-0 content-start gap-4 border-t border-black bg-[#323232] p-4 lg:w-72 lg:border-l lg:border-t-0">
          <div role="group" aria-label="Brush" className="flex gap-1">
            <button type="button" aria-pressed={mode === "erase"} onClick={() => setMode("erase")} className={`${btn} flex-1 ${mode === "erase" ? "!bg-[#2680eb] !text-white" : ""}`}><Eraser className="size-4" />Erase</button>
            <button type="button" aria-pressed={mode === "restore"} onClick={() => setMode("restore")} className={`${btn} flex-1 ${mode === "restore" ? "!bg-[#2680eb] !text-white" : ""}`}><Brush className="size-4" />Restore</button>
          </div>
          <p className="text-xs text-[#a8a8a8]">{mode === "erase" ? "Rub over any leftover background to remove it." : origUrl ? "Paint over a part that was cut by mistake. It comes back from your original photo." : "Paint back anything you erased."}</p>
          <Slider name="Brush size" value={size} min={0.01} max={0.2} step={0.005} onChange={setSize} fmt={(v) => `${Math.round(v * 500)}`} />
          <Slider name="Soft edge" value={soft} min={0} max={1} onChange={setSoft} fmt={(v) => `${Math.round(v * 100)}%`} />
          <div className="grid gap-1.5"><span className={label}>Show it on</span>
            <div className="flex gap-1">{BACKS.map(([n, c], i) => <button key={n} type="button" aria-pressed={back === i} onClick={() => setBack(i)} className={`h-7 flex-1 rounded-[3px] bg-[#4a4a4a] text-[11px] hover:bg-[#5a5a5a] ${back === i ? "!bg-[#2680eb]/50" : ""}`} style={c ? { borderBottom: `3px solid ${c}` } : undefined}>{n}</button>)}</div>
            <p className="text-xs text-[#9a9a9a]">A dark or red backdrop shows leftover halos clearly.</p></div>
        </aside>
      </div>
    </div>
  );
}
