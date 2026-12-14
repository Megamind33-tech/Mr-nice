"use client";
/* eslint-disable @next/next/no-img-element -- previews and thumbnails are server-composited PNGs */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Crop, Download, Eye, EyeOff, ImagePlus, LayoutGrid, Loader2, Lock, Minus, Move, Palette, Plus, Save, Send, Shapes, Sun, Trash2, Type, Wand2, X, Copy, ChevronUp, ChevronDown } from "lucide-react";
import { deleteGraphic, postGraphic, saveGraphic } from "@/app/actions/graphics";
import { ELEMENTS, FORMATS, MAX_ELEMENTS, TEMPLATES, elementDef, formatById, normalizeSpec, templateById, type DesignElement, type ElementDef, type GraphicSpec } from "@/lib/graphics/spec";

type Player = { id: string; name: string; position: string; number: number | null; photoKey: string | null };
type Props = {
  id: string; name: string; spec: GraphicSpec; posted: string | null;
  club: { name: string; slug: string; accent: string; crestKey: string };
  players: Player[]; last: { opponent: string; us: number; them: number; venue: string | null; competition: string | null } | null;
};
type Tool = "move" | "elements" | "template" | "text" | "photo" | "light" | "colour" | "size";
type Fx = keyof GraphicSpec["fx"];

/** A Photoshop-style dark workspace: neutral greys with one blue for selection. */
const field = "h-8 w-full rounded-[3px] border border-[#1a1a1a] !bg-[#1f1f1f] px-2 text-[13px] !text-[#e0e0e0] placeholder:text-[#777] focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-[#4a9eff]";
const btn = "inline-flex h-8 items-center justify-center gap-1.5 rounded-[3px] border border-[#1a1a1a] bg-[#4a4a4a] px-3 text-[13px] text-[#e8e8e8] hover:bg-[#555] disabled:opacity-50 focus-visible:outline-1 focus-visible:outline-[#4a9eff]";
const btnBlue = "inline-flex h-8 items-center justify-center gap-1.5 rounded-[3px] bg-[#2680eb] px-3 text-[13px] font-semibold text-white hover:bg-[#1473e6] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white";
const label = "text-[11px] uppercase tracking-wide text-[#9a9a9a]";

const TOOLS: { id: Tool; name: string; icon: typeof Move; key: string }[] = [
  { id: "move", name: "Move", icon: Move, key: "V" },
  { id: "template", name: "Templates", icon: LayoutGrid, key: "T" },
  { id: "elements", name: "Elements", icon: Shapes, key: "E" },
  { id: "text", name: "Text", icon: Type, key: "X" },
  { id: "photo", name: "Photo", icon: ImagePlus, key: "P" },
  { id: "light", name: "Lighting", icon: Sun, key: "L" },
  { id: "colour", name: "Colour", icon: Palette, key: "C" },
  { id: "size", name: "Size", icon: Crop, key: "S" },
];
const FX: [Fx, string][] = [["beams", "Light beams"], ["embers", "Sparks and dust"], ["smoke", "Smoke"], ["grain", "Film grain"]];
const FX_DEFAULT: Record<Fx, number> = { smoke: 0.55, embers: 0.9, beams: 0.6, grain: 0.5 };

const newId = () => Math.random().toString(36).slice(2, 8);

function Slider({ name, value, min, max, step = 0.05, onChange, fmt }: { name: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; fmt?: (v: number) => string }) {
  return (
    <label className="grid gap-0.5 text-[13px] text-[#d4d4d4]">
      <span className="flex justify-between"><span>{name}</span><span className="tabular-nums text-[#9a9a9a]">{fmt ? fmt(value) : value.toFixed(2)}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-5 w-full accent-[#4a9eff]" />
    </label>
  );
}
function Panel({ title, children, grow }: { title: string; children: React.ReactNode; grow?: boolean }) {
  return (
    <section className={`flex min-h-0 flex-col border-b border-[#1a1a1a] bg-[#323232] ${grow ? "flex-1" : ""}`}>
      <header className="flex h-7 shrink-0 items-center border-b border-[#1a1a1a] bg-[#2b2b2b] px-3 text-[11px] font-semibold uppercase tracking-wider text-[#b8b8b8]">{title}</header>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
    </section>
  );
}

export function GraphicsStudio({ id, name: initialName, spec: initial, posted: initialPosted, club, players, last }: Props) {
  const [spec, setSpec] = useState<GraphicSpec>(initial);
  const [name, setName] = useState(initialName);
  const [tool, setTool] = useState<Tool>("move");
  const [slot, setSlot] = useState<1 | 2>(1);
  const [preview, setPreview] = useState<string | null>(null);
  const [rendering, setRendering] = useState(true);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [cutting, setCutting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [posted, setPosted] = useState(initialPosted);
  const [postOpen, setPostOpen] = useState(false);
  const [headline, setHeadline] = useState("");
  const [story, setStory] = useState("");
  const [posting, setPosting] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [stash, setStash] = useState<Partial<Record<Fx, number>>>({});
  const [area, setArea] = useState({ w: 800, h: 600 });
  const tpl = templateById(spec.template)!, fmt = formatById(spec.format);
  const patch = useCallback((fn: (s: GraphicSpec) => GraphicSpec) => { setSpec((s) => normalizeSpec(fn(s))); setDirty(true); }, []);

  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = stage.current; if (!el) return;
    const ro = new ResizeObserver(() => setArea({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el);
    setArea({ w: el.clientWidth, h: el.clientHeight }); return () => ro.disconnect();
  }, []);
  const fit = Math.max(0.05, Math.min((area.w - 72) / fmt.w, (area.h - 72) / fmt.h));
  const shownW = Math.round(fmt.w * fit * zoom), shownH = Math.round(fmt.h * fit * zoom), pct = Math.round(fit * zoom * 100);
  const renderW = shownW > 900 ? 1500 : 900;

  useEffect(() => {
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setRendering(true);
      try {
        const res = await fetch(`/api/graphics/render?w=${renderW}`, { method: "POST", body: JSON.stringify(spec), headers: { "Content-Type": "application/json" }, signal: ctl.signal });
        if (!res.ok) throw new Error();
        const url = URL.createObjectURL(await res.blob());
        setPreview((old) => { if (old) URL.revokeObjectURL(old); return url; });
        setRendering(false);
      } catch (e) { if ((e as Error).name !== "AbortError") { setRendering(false); setMsg({ kind: "error", text: "The preview could not be drawn. Check your connection." }); } }
    }, 320);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [spec, renderW]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => { if (!msg || msg.kind === "error") return; const t = setTimeout(() => setMsg(null), 4500); return () => clearTimeout(t); }, [msg]);

  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; which: 1 | 2 | "el"; id?: string } | null>(null);
  const placement = (which: 1 | 2) => (which === 1 ? spec.photo : spec.photo2);
  /** Topmost element under the pointer (rotation taken into account), or null. */
  const hit = (e: React.PointerEvent) => {
    const r = frame.current!.getBoundingClientRect();
    for (const el of [...spec.elements].reverse()) {
      const d = elementDef(el.kind)!, w = (el.w / 1000) * r.width, h = Math.max(w * d.aspect, 14);
      const dx = e.clientX - r.left - (el.x / 1000) * r.width, dy = e.clientY - r.top - (el.y / 1000) * r.height, a = (-el.rot * Math.PI) / 180;
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) <= w / 2 && Math.abs(ly) <= h / 2) return el.id;
    }
    return null;
  };
  const onDown = (e: React.PointerEvent) => {
    const r = frame.current!.getBoundingClientRect();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const id = hit(e);
    if (id) { drag.current = { x: e.clientX, y: e.clientY, which: "el", id }; setSel(id); setTool("elements"); return; }
    setSel(null);
    const which: 1 | 2 = tpl.players === 2 && (e.clientX - r.left) / r.width > 0.5 ? 2 : 1;
    drag.current = { x: e.clientX, y: e.clientY, which }; setSlot(which);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const r = frame.current!.getBoundingClientRect();
    const dx = ((e.clientX - d.x) / r.width) * 1000, dy = ((e.clientY - d.y) / r.height) * 1000;
    d.x = e.clientX; d.y = e.clientY;
    if (d.which === "el") { patchEl(d.id!, (o) => ({ x: o.x + dx, y: o.y + dy })); return; }
    const w = d.which;
    patch((s) => { const k = w === 1 ? "photo" : "photo2"; return { ...s, [k]: { ...s[k], dx: s[k].dx + dx, dy: s[k].dy + dy } }; });
  };
  const onUp = () => { drag.current = null; };

  const patchEl = (eid: string, fn: (o: DesignElement) => Partial<DesignElement>) => patch((s) => ({ ...s, elements: s.elements.map((o) => (o.id === eid ? { ...o, ...fn(o) } : o)) }));
  const addEl = (d: ElementDef) => {
    if (spec.elements.length >= MAX_ELEMENTS) { setMsg({ kind: "error", text: `You can place up to ${MAX_ELEMENTS} elements. Remove one first.` }); return; }
    const id = newId();
    patch((s) => ({ ...s, elements: [...s.elements, { id, kind: d.kind, x: 500, y: 500, w: d.w, rot: 0, color: s.colors.primary, text: d.text ?? "", text2: d.text2 ?? "", a: 1 }] }));
    setSel(id);
  };
  const delEl = (eid: string) => { patch((s) => ({ ...s, elements: s.elements.filter((o) => o.id !== eid) })); setSel(null); };
  const dupEl = (eid: string) => {
    const id = newId();
    patch((s) => { const o = s.elements.find((q) => q.id === eid); return o && s.elements.length < MAX_ELEMENTS ? { ...s, elements: [...s.elements, { ...o, id, x: o.x + 30, y: o.y + 30 }] } : s; });
    setSel(id);
  };
  const moveEl = (eid: string, dir: 1 | -1) => patch((s) => {
    const i = s.elements.findIndex((o) => o.id === eid), j = i + dir; if (i < 0 || j < 0 || j >= s.elements.length) return s;
    const a = [...s.elements]; [a[i], a[j]] = [a[j], a[i]]; return { ...s, elements: a };
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (!sel || !(e.key === "Delete" || e.key === "Backspace") || /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
      e.preventDefault(); delEl(sel);
    };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  });
  const selEl = spec.elements.find((o) => o.id === sel) ?? null;

  const cut = async (res: Response) => {
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error ?? "The cut-out failed. Try another photo.");
    return body as { key: string; engine: string };
  };
  const setPhotoKey = (key: string) => patch((s) => ({ ...s, [slot === 1 ? "photo" : "photo2"]: { key, dx: 0, dy: 0, scale: 1 } }));
  const upload = async (file: File) => {
    setCutting(true); setMsg(null);
    try { setPhotoKey((await cut(await fetch("/api/graphics/cutout", { method: "POST", body: file }))).key); setMsg({ kind: "ok", text: "Background removed. Drag the player on the picture to place them." }); setTool("move"); }
    catch (e) { setMsg({ kind: "error", text: (e as Error).message }); } finally { setCutting(false); }
  };
  const pickPlayer = async (pid: string) => {
    const p = players.find((x) => x.id === pid); if (!p) return;
    const line = [p.number != null ? `#${p.number}` : "", p.position].filter(Boolean).join(" · ").toUpperCase();
    patch((s) => ({ ...s, text: { ...s.text, ...(tpl.fields.some((f) => f.key === "name") ? { name: p.name } : {}), ...(line && tpl.fields.some((f) => f.key === "line") ? { line } : {}) } }));
    if (!p.photoKey) { setMsg({ kind: "error", text: `${p.name} has no photo yet. Add one on the squad page, or upload a photo here.` }); return; }
    setCutting(true); setMsg(null);
    try { setPhotoKey((await cut(await fetch(`/api/graphics/cutout?from=${p.photoKey}`, { method: "POST" }))).key); }
    catch (e) { setMsg({ kind: "error", text: (e as Error).message }); } finally { setCutting(false); }
  };
  const fillResult = () => {
    if (!last) return;
    patch((s) => ({ ...s, text: { ...s.text, ...(s.text.home !== undefined ? { home: club.name.toUpperCase(), away: last.opponent, mid: tpl.id === "full-time" ? `${last.us} – ${last.them}` : s.text.mid, sub: [last.competition, last.venue].filter(Boolean).join(" · ") || s.text.sub } : {}) } }));
  };

  const save = async () => {
    setSaving(true); setMsg(null);
    const r = await saveGraphic(id, name, spec);
    setSaving(false);
    if (r.ok) { setDirty(false); setMsg({ kind: "ok", text: "Saved." }); } else setMsg({ kind: "error", text: r.error });
  };
  const download = async () => {
    setMsg(null);
    const res = await fetch(`/api/graphics/render?w=${fmt.w}`, { method: "POST", body: JSON.stringify(spec), headers: { "Content-Type": "application/json" } });
    if (!res.ok) { setMsg({ kind: "error", text: "The download could not be made. Try again." }); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(await res.blob()); a.download = `${name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "graphic"}.png`; a.click(); URL.revokeObjectURL(a.href);
  };
  const post = async () => {
    setPosting(true); setMsg(null);
    const r = await postGraphic(id, name, spec, { title: headline, body: story });
    setPosting(false);
    if (r.ok) { setDirty(false); setPosted(r.postId ?? "yes"); setPostOpen(false); setMsg({ kind: "ok", text: "Posted to your website's news." }); } else setMsg({ kind: "error", text: r.error });
  };
  const switchTemplate = (tid: string) => patch((s) => {
    const next = templateById(tid)!, text: Record<string, string> = {};
    for (const f of next.fields) text[f.key] = s.text[f.key] !== undefined && ["name", "club", "home", "away", "sub"].includes(f.key) ? s.text[f.key] : next.sample[f.key];
    return { ...s, template: tid, text, colors: { primary: next.colors[0], secondary: next.colors[1] } };
  });
  const toggleFx = (k: Fx) => {
    if (spec.fx[k] > 0) { setStash((o) => ({ ...o, [k]: spec.fx[k] })); patch((s) => ({ ...s, fx: { ...s.fx, [k]: 0 } })); }
    else patch((s) => ({ ...s, fx: { ...s.fx, [k]: stash[k] ?? FX_DEFAULT[k] } }));
  };
  const leave = (e: React.MouseEvent) => { if (dirty && !window.confirm("You have unsaved changes. Leave without saving?")) e.preventDefault(); };

  const slotKey = slot === 1 ? "photo" : "photo2", cur = placement(slot);
  const thumb = (key: string, n: 1 | 2) => (key && !key.startsWith("sample") ? `/media/${key}` : `/graphics/samples/player-${key.startsWith("sample-") ? key.slice(7) : n}.webp`);
  const toolName = TOOLS.find((t) => t.id === tool)!.name;

  return (
    <div style={{ colorScheme: "dark" }} className="fixed inset-x-0 top-0 z-[80] flex h-dvh flex-col bg-[#1e1e1e] font-sans text-[#d4d4d4]" role="application" aria-label="Graphics studio">
      <header className="flex h-10 shrink-0 items-center gap-2 border-b border-black bg-[#2b2b2b] px-2">
        <Link href="/dashboard/graphics" onClick={leave} className="inline-flex h-8 items-center gap-1 rounded-[3px] px-2 text-[13px] text-[#cfcfcf] hover:bg-[#3a3a3a]" aria-label="Back to all graphics"><ArrowLeft className="size-4" /><span className="hidden sm:inline">Graphics</span></Link>
        <span className="hidden text-[13px] font-semibold text-white md:inline">Graphics Studio</span>
        <label className="sr-only" htmlFor="gname">Name</label>
        <input id="gname" value={name} maxLength={80} onChange={(e) => { setName(e.target.value); setDirty(true); }} className={`${field} mx-auto min-w-0 max-w-[18rem] text-center`} />
        <button type="button" onClick={save} disabled={saving} className={btn} aria-label="Save">{saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}<span className="hidden sm:inline">Save</span></button>
        <button type="button" onClick={download} className={btn} aria-label="Download"><Download className="size-4" /><span className="hidden sm:inline">Download</span></button>
        <button type="button" onClick={() => setPostOpen(true)} className={btnBlue} aria-label="Post to website"><Send className="size-4" /><span className="hidden sm:inline">{posted ? "Post again" : "Post to website"}</span></button>
      </header>

      <div className="flex h-9 shrink-0 items-center gap-3 overflow-x-auto border-b border-black bg-[#3c3c3c] px-3 text-[13px]">
        <span className="shrink-0 font-semibold text-white">{toolName}</span>
        <span className="h-4 w-px shrink-0 bg-[#555]" />
        {tpl.players === 2 && (
          <span role="group" aria-label="Which player" className="flex shrink-0 items-center gap-1"><span className={label}>Layer</span>
            {([1, 2] as const).map((n) => <button key={n} type="button" aria-pressed={slot === n} onClick={() => setSlot(n)} className={`h-6 rounded-[3px] px-2 text-xs ${slot === n ? "bg-[#2680eb] text-white" : "bg-[#4a4a4a] hover:bg-[#555]"}`}>Player {n}</button>)}</span>)}
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          <label className="sr-only" htmlFor="docsize">Document size</label>
          <select id="docsize" value={spec.format} onChange={(e) => patch((s) => ({ ...s, format: e.target.value as GraphicSpec["format"] }))} className="h-6 max-w-40 rounded-[3px] border border-[#1a1a1a] !bg-[#1f1f1f] px-1.5 text-xs !text-[#e0e0e0]">{FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label} · {f.w}×{f.h}</option>)}</select>
          <button type="button" onClick={() => setZoom((z) => Math.max(0.25, +(z - 0.25).toFixed(2)))} aria-label="Zoom out" className="grid size-6 place-items-center rounded-[3px] bg-[#4a4a4a] hover:bg-[#555]"><Minus className="size-3.5" /></button>
          <button type="button" onClick={() => setZoom(1)} className="h-6 min-w-14 rounded-[3px] bg-[#4a4a4a] px-2 text-xs tabular-nums hover:bg-[#555]" aria-label="Fit on screen">{pct}%</button>
          <button type="button" onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))} aria-label="Zoom in" className="grid size-6 place-items-center rounded-[3px] bg-[#4a4a4a] hover:bg-[#555]"><Plus className="size-3.5" /></button>
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div role="toolbar" aria-label="Tools" aria-orientation="vertical" className="order-2 flex shrink-0 gap-0.5 overflow-x-auto border-t border-black bg-[#323232] p-1 lg:order-1 lg:w-12 lg:flex-col lg:overflow-visible lg:border-r lg:border-t-0 lg:p-1.5">
          {TOOLS.map(({ id: tid, name: tn, icon: Icon, key }) => (
            <button key={tid} type="button" aria-label={tn} aria-pressed={tool === tid} title={`${tn} (${key})`} onClick={() => setTool(tid)}
              className={`grid size-10 shrink-0 place-items-center rounded-[3px] lg:size-9 ${tool === tid ? "bg-[#2680eb] text-white" : "text-[#c4c4c4] hover:bg-[#444]"}`}><Icon className="size-[18px]" /></button>))}
        </div>

        <div className="relative order-1 min-h-0 min-w-0 flex-1 lg:order-2">
          <div aria-hidden className="pointer-events-none absolute left-0 right-0 top-0 z-10 hidden h-4 border-b border-black bg-[#2b2b2b] lg:block" style={{ backgroundImage: "repeating-linear-gradient(90deg,#6a6a6a 0 1px,transparent 1px 50px)", backgroundSize: "50px 6px", backgroundRepeat: "repeat-x", backgroundPosition: "16px bottom" }} />
          <div aria-hidden className="pointer-events-none absolute bottom-0 left-0 top-0 z-10 hidden w-4 border-r border-black bg-[#2b2b2b] lg:block" style={{ backgroundImage: "repeating-linear-gradient(0deg,#6a6a6a 0 1px,transparent 1px 50px)", backgroundSize: "6px 50px", backgroundRepeat: "repeat-y", backgroundPosition: "right 16px" }} />
          <div ref={stage} className="absolute inset-0 overflow-auto bg-[#282828] lg:left-4 lg:top-4">
            <div className="grid min-h-full min-w-full place-items-center p-9">
              <div ref={frame} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
                className="relative shrink-0 cursor-move touch-none select-none bg-black shadow-[0_0_0_1px_#000,0_8px_40px_rgba(0,0,0,0.7)]" style={{ width: shownW, height: shownH }}>
                {preview && (
                  <img src={preview} alt={`${tpl.name} preview`} draggable={false} className={`block size-full transition-opacity ${rendering ? "opacity-70" : ""}`} />)}
                {selEl && (() => { const d = elementDef(selEl.kind)!; return (
                  <span aria-hidden className="pointer-events-none absolute border border-[#4a9eff] shadow-[0_0_0_1px_rgba(0,0,0,0.5)]" style={{ left: `${selEl.x / 10}%`, top: `${selEl.y / 10}%`, width: `${selEl.w / 10}%`, height: `${(selEl.w / 10) * d.aspect * (fmt.w / fmt.h)}%`, minHeight: 14, transform: `translate(-50%,-50%) rotate(${selEl.rot}deg)` }} />); })()}
                {(rendering || cutting) && <span className="pointer-events-none absolute right-2 top-2 inline-flex items-center gap-1.5 rounded-[3px] bg-black/75 px-2 py-1 text-xs text-white"><Loader2 className="size-3.5 animate-spin" />{cutting ? "Removing the background…" : "Drawing…"}</span>}
              </div>
            </div>
          </div>
          {msg && (
            <p role={msg.kind === "error" ? "alert" : "status"} className={`absolute bottom-3 left-1/2 z-20 flex max-w-[92%] -translate-x-1/2 items-center gap-2 rounded-[3px] border px-3 py-2 text-[13px] shadow-xl ${msg.kind === "error" ? "border-[#7a2a2a] bg-[#3d1f1f] text-[#ffb4b4]" : "border-[#2a5a3a] bg-[#1f3326] text-[#b9f0c8]"}`}>
              {msg.text}<button type="button" onClick={() => setMsg(null)} aria-label="Dismiss" className="grid size-5 place-items-center rounded hover:bg-white/10"><X className="size-3.5" /></button></p>)}
        </div>

        <aside aria-label="Panels" className="order-3 flex max-h-[30dvh] min-h-0 shrink-0 flex-col border-t border-black bg-[#323232] lg:max-h-none lg:w-80 lg:border-l lg:border-t-0">
          <Panel title={`Properties · ${toolName}`} grow>
            {tool === "move" && (
              <div className="grid gap-3">
                <p className="text-[13px] text-[#a8a8a8]">Drag the player on the picture to move them{tpl.players === 2 ? ". The left half moves player 1, the right half player 2" : ""}.</p>
                <Slider name="Size" value={cur.scale} min={0.5} max={1.8} step={0.01} onChange={(v) => patch((s) => ({ ...s, [slotKey]: { ...s[slotKey], scale: v } }))} fmt={(v) => `${Math.round(v * 100)}%`} />
                <Slider name="Across" value={cur.dx} min={-400} max={400} step={1} onChange={(v) => patch((s) => ({ ...s, [slotKey]: { ...s[slotKey], dx: v } }))} fmt={(v) => `${Math.round(v / 10)}`} />
                <Slider name="Up and down" value={cur.dy} min={-400} max={400} step={1} onChange={(v) => patch((s) => ({ ...s, [slotKey]: { ...s[slotKey], dy: v } }))} fmt={(v) => `${Math.round(v / 10)}`} />
                <button type="button" className={btn} onClick={() => patch((s) => ({ ...s, [slotKey]: { ...s[slotKey], dx: 0, dy: 0, scale: 1 } }))}>Reset position</button>
              </div>)}

            {tool === "elements" && (
              <div className="grid gap-4">
                {selEl && (() => { const d = elementDef(selEl.kind)!; return (
                  <div className="grid gap-3 rounded-[3px] border border-[#1a1a1a] bg-[#2b2b2b] p-3">
                    <p className="flex items-center justify-between text-[13px] font-semibold text-white">{d.label}
                      <span className="flex gap-1">
                        <button type="button" aria-label="Bring forward" onClick={() => moveEl(selEl.id, 1)} className="grid size-7 place-items-center rounded-[3px] bg-[#4a4a4a] hover:bg-[#555]"><ChevronUp className="size-4" /></button>
                        <button type="button" aria-label="Send back" onClick={() => moveEl(selEl.id, -1)} className="grid size-7 place-items-center rounded-[3px] bg-[#4a4a4a] hover:bg-[#555]"><ChevronDown className="size-4" /></button>
                        <button type="button" aria-label="Duplicate element" onClick={() => dupEl(selEl.id)} className="grid size-7 place-items-center rounded-[3px] bg-[#4a4a4a] hover:bg-[#555]"><Copy className="size-4" /></button>
                        <button type="button" aria-label="Delete element" onClick={() => delEl(selEl.id)} className="grid size-7 place-items-center rounded-[3px] bg-[#4a4a4a] hover:bg-[#7a2a2a]"><Trash2 className="size-4" /></button></span></p>
                    {d.labels?.map((l, i) => l && (
                      <label key={i} className="grid gap-1"><span className={label}>{l}</span>
                        <input value={i === 0 ? selEl.text : selEl.text2} maxLength={40} onChange={(e) => patchEl(selEl.id, () => (i === 0 ? { text: e.target.value.toUpperCase() } : { text2: e.target.value.toUpperCase() }))} className={field} /></label>))}
                    <label className="grid gap-1"><span className={label}>Colour</span><input type="color" value={selEl.color} onChange={(e) => patchEl(selEl.id, () => ({ color: e.target.value }))} className="h-8 w-full rounded-[3px] border border-[#1a1a1a] bg-[#1f1f1f] p-0.5" /></label>
                    <Slider name="Size" value={selEl.w} min={60} max={1200} step={5} onChange={(v) => patchEl(selEl.id, () => ({ w: v }))} fmt={(v) => `${Math.round(v / 10)}%`} />
                    <Slider name="Turn" value={selEl.rot} min={-180} max={180} step={1} onChange={(v) => patchEl(selEl.id, () => ({ rot: v }))} fmt={(v) => `${Math.round(v)}°`} />
                    <Slider name="See-through" value={selEl.a} min={0.1} max={1} onChange={(v) => patchEl(selEl.id, () => ({ a: v }))} fmt={(v) => `${Math.round(v * 100)}%`} />
                  </div>); })()}
                {(["Cards", "Shapes", "Badges"] as const).map((g) => (
                  <div key={g}><p className={`${label} mb-1.5`}>{g}</p>
                    <ul className="grid grid-cols-3 gap-2">{ELEMENTS.filter((d) => d.group === g).map((d) => (
                      <li key={d.kind}><button type="button" onClick={() => addEl(d)} aria-label={`Add ${d.label}`} className="block w-full overflow-hidden rounded-[3px] bg-[#1f1f1f] outline outline-2 outline-transparent hover:outline-[#666]">
                        <img src={`/graphic-art/element/${d.kind}?c=${encodeURIComponent(spec.colors.primary.slice(1))}`} alt="" loading="lazy" className="block aspect-[3/2] w-full object-contain p-1.5" />
                        <span className="block truncate px-1.5 pb-1 text-[11px] text-[#d0d0d0]">{d.label}</span></button></li>))}</ul></div>))}
                <p className="text-xs text-[#9a9a9a]">Click one to add it, then drag it on the picture. Press Delete to remove the selected one.</p>
              </div>)}

            {tool === "template" && (
              <ul className="grid grid-cols-3 gap-2">{TEMPLATES.map((t) => (
                <li key={t.id}><button type="button" onClick={() => switchTemplate(t.id)} aria-label={t.name} aria-pressed={t.id === spec.template} className={`block w-full overflow-hidden rounded-[3px] bg-[#1f1f1f] text-left outline outline-2 ${t.id === spec.template ? "outline-[#4a9eff]" : "outline-transparent hover:outline-[#666]"}`}>
                                    <img src={`/graphic-art/template/${t.id}?w=240`} alt="" loading="lazy" className="block aspect-[4/5] w-full object-cover" />
                  <span className="block truncate px-1.5 py-1 text-[11px] text-[#d0d0d0]">{t.name}</span></button></li>))}</ul>)}

            {tool === "text" && (
              <div className="grid gap-3">
                {tpl.fields.map((f) => (
                  <label key={f.key} className="grid gap-1"><span className={label}>{f.label}</span>
                    <input value={spec.text[f.key] ?? ""} maxLength={f.max} onChange={(e) => patch((s) => ({ ...s, text: { ...s.text, [f.key]: e.target.value } }))} className={field} /></label>))}
                {last && tpl.family === "broadcast" && <button type="button" onClick={fillResult} className={btn}><Wand2 className="size-4" />Fill from my last match ({last.us}–{last.them} v {last.opponent})</button>}
              </div>)}

            {tool === "photo" && (
              <div className="grid gap-3">
                <label className={`${btn} cursor-pointer`}>
                  {cutting ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}Upload a photo
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={cutting} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
                </label>
                <p className="text-xs text-[#9a9a9a]">The background is removed for you on our server (about 10 to 20 seconds). A photo with the player fully in view, in good light, cuts out best.</p>
                {!!players.length && (
                  <label className="grid gap-1"><span className={label}>Or choose from your squad</span>
                    <select defaultValue="" disabled={cutting} onChange={(e) => { if (e.target.value) void pickPlayer(e.target.value); }} className={field}>
                      <option value="">Choose a player…</option>
                      {players.map((p) => <option key={p.id} value={p.id}>{p.number != null ? `${p.number} · ` : ""}{p.name}{p.photoKey ? "" : " (no photo)"}</option>)}
                    </select></label>)}
                {cur.key && !cur.key.startsWith("sample") && <button type="button" className={btn} onClick={() => patch((s) => ({ ...s, [slotKey]: { key: "", dx: 0, dy: 0, scale: 1 } }))}><Trash2 className="size-4" />Use the sample player instead</button>}
              </div>)}

            {tool === "light" && (
              <div className="grid gap-3">
                <p className={label}>Lighting</p>
                <Slider name="Light direction" value={spec.light.angle} min={-90} max={90} step={1} onChange={(v) => patch((s) => ({ ...s, light: { ...s.light, angle: v } }))} fmt={(v) => (v < -5 ? `left ${Math.abs(Math.round(v))}°` : v > 5 ? `right ${Math.round(v)}°` : "front")} />
                <Slider name="Main light" value={spec.light.key} min={0} max={1.5} onChange={(v) => patch((s) => ({ ...s, light: { ...s.light, key: v } }))} />
                <Slider name="Edge light" value={spec.light.rim} min={0} max={1.5} onChange={(v) => patch((s) => ({ ...s, light: { ...s.light, rim: v } }))} />
                <Slider name="Glow behind" value={spec.light.glow} min={0} max={1.5} onChange={(v) => patch((s) => ({ ...s, light: { ...s.light, glow: v } }))} />
                <p className={`${label} border-t border-[#1a1a1a] pt-3`}>Atmosphere</p>
                {FX.map(([k, n]) => <Slider key={k} name={n} value={spec.fx[k]} min={0} max={1} onChange={(v) => patch((s) => ({ ...s, fx: { ...s.fx, [k]: v } }))} />)}
              </div>)}

            {tool === "colour" && (
              <div className="grid gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="grid gap-1"><span className={label}>Main colour</span><input type="color" value={spec.colors.primary} onChange={(e) => patch((s) => ({ ...s, colors: { ...s.colors, primary: e.target.value } }))} className="h-9 w-full rounded-[3px] border border-[#1a1a1a] bg-[#1f1f1f] p-0.5" /></label>
                  <label className="grid gap-1"><span className={label}>Second colour</span><input type="color" value={spec.colors.secondary} onChange={(e) => patch((s) => ({ ...s, colors: { ...s.colors, secondary: e.target.value } }))} className="h-9 w-full rounded-[3px] border border-[#1a1a1a] bg-[#1f1f1f] p-0.5" /></label>
                </div>
                <button type="button" className={btn} onClick={() => patch((s) => ({ ...s, colors: { ...s.colors, primary: club.accent } }))}>Use my club colour</button>
                {club.crestKey && <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={!!spec.crest} onChange={(e) => patch((s) => ({ ...s, crest: e.target.checked ? club.crestKey : "" }))} className="size-4 accent-[#4a9eff]" />Show my club crest in the corner</label>}
              </div>)}

            {tool === "size" && (
              <ul className="grid gap-1.5">{FORMATS.map((f) => (
                <li key={f.id}><button type="button" aria-pressed={f.id === spec.format} onClick={() => patch((s) => ({ ...s, format: f.id }))} className={`flex w-full items-center justify-between rounded-[3px] border px-3 py-2 text-left text-[13px] ${f.id === spec.format ? "border-[#2680eb] bg-[#2680eb]/25 text-white" : "border-[#1a1a1a] bg-[#3c3c3c] hover:bg-[#484848]"}`}>
                  <span><span className="block font-semibold">{f.label}</span><span className="block text-[11px] text-[#a0a0a0]">{f.use}</span></span>
                  <span className="text-[11px] tabular-nums text-[#a0a0a0]">{f.w}×{f.h}</span></button></li>))}
                <li><form action={deleteGraphic.bind(null, id)} className="pt-2"><button className="h-8 text-xs text-[#9a9a9a] underline hover:text-[#ff8a8a]">Delete this graphic</button></form></li>
              </ul>)}
          </Panel>

          <Panel title="Layers">
            <ul className="-m-1 grid gap-px text-[13px]" aria-label="Layers">
              {[...spec.elements].reverse().map((o) => (
                <li key={o.id}><button type="button" onClick={() => { setSel(o.id); setTool("elements"); }} aria-pressed={sel === o.id} className={`flex w-full items-center gap-2 rounded-[3px] px-1.5 py-1 text-left ${sel === o.id ? "bg-[#2680eb]/35" : "hover:bg-[#3d3d3d]"}`}>
                  <Eye className="size-4 shrink-0 text-[#c4c4c4]" aria-hidden /><span className="grid size-7 shrink-0 place-items-center rounded-[2px] bg-[#1f1f1f] text-[#9a9a9a]"><Shapes className="size-3.5" /></span>
                  <span className="min-w-0"><span className="block truncate">{o.text || elementDef(o.kind)!.label}</span><span className="block truncate text-[11px] text-[#8a8a8a]">{elementDef(o.kind)!.label}</span></span></button></li>))}
              {!!club.crestKey && <li className="flex items-center gap-2 rounded-[3px] px-1.5 py-1 hover:bg-[#3d3d3d]">
                <button type="button" aria-label={spec.crest ? "Hide crest" : "Show crest"} onClick={() => patch((s) => ({ ...s, crest: s.crest ? "" : club.crestKey }))} className="grid size-5 place-items-center text-[#c4c4c4]">{spec.crest ? <Eye className="size-4" /> : <EyeOff className="size-4 opacity-50" />}</button>
                <span className="size-7 shrink-0 overflow-hidden rounded-[2px] bg-[#1f1f1f]"><img src={`/media/${club.crestKey}`} alt="" className="size-full object-contain" /></span><span className="truncate">Club crest</span></li>}
              {tpl.fields.map((f) => (
                <li key={f.key}><button type="button" onClick={() => setTool("text")} className="flex w-full items-center gap-2 rounded-[3px] px-1.5 py-1 text-left hover:bg-[#3d3d3d]">
                  <Eye className="size-4 shrink-0 text-[#c4c4c4]" aria-hidden /><span className="grid size-7 shrink-0 place-items-center rounded-[2px] bg-[#1f1f1f] text-[#9a9a9a]"><Type className="size-3.5" /></span>
                  <span className="min-w-0"><span className="block truncate">{spec.text[f.key] || f.label}</span><span className="block truncate text-[11px] text-[#8a8a8a]">{f.label}</span></span></button></li>))}
              {([1, 2] as const).slice(0, tpl.players).map((n) => (
                <li key={n}><button type="button" onClick={() => { setSlot(n); setTool("move"); }} aria-pressed={slot === n && tool === "move"} className={`flex w-full items-center gap-2 rounded-[3px] px-1.5 py-1 text-left ${slot === n && tool === "move" ? "bg-[#2680eb]/35" : "hover:bg-[#3d3d3d]"}`}>
                  <Eye className="size-4 shrink-0 text-[#c4c4c4]" aria-hidden /><img src={thumb(placement(n).key, n)} alt="" className="size-7 shrink-0 rounded-[2px] bg-[#1f1f1f] object-contain" /><span className="truncate">{tpl.players === 2 ? `Player ${n}` : "Player"} (cut-out)</span></button></li>))}
              {FX.map(([k, n]) => (
                <li key={k} className="flex items-center gap-2 rounded-[3px] px-1.5 py-1 hover:bg-[#3d3d3d]">
                  <button type="button" aria-label={`${spec.fx[k] > 0 ? "Hide" : "Show"} ${n}`} onClick={() => toggleFx(k)} className="grid size-5 place-items-center text-[#c4c4c4]">{spec.fx[k] > 0 ? <Eye className="size-4" /> : <EyeOff className="size-4 opacity-50" />}</button>
                  <button type="button" onClick={() => setTool("light")} className="flex min-w-0 flex-1 items-center gap-2 text-left"><span className="grid size-7 shrink-0 place-items-center rounded-[2px] bg-[#1f1f1f] text-[#9a9a9a]"><Sun className="size-3.5" /></span><span className={`truncate ${spec.fx[k] > 0 ? "" : "text-[#7a7a7a]"}`}>{n}</span></button></li>))}
              <li className="flex items-center gap-2 rounded-[3px] px-1.5 py-1"><Lock className="size-4 shrink-0 text-[#8a8a8a]" aria-hidden /><span className="size-7 shrink-0 rounded-[2px]" style={{ background: `linear-gradient(135deg, ${spec.colors.secondary}, #0a0a0a)` }} /><span className="truncate text-[#a8a8a8]">Background</span></li>
            </ul>
          </Panel>
        </aside>
      </div>

      <footer className="flex h-6 shrink-0 items-center gap-4 border-t border-black bg-[#2b2b2b] px-3 text-[11px] text-[#9a9a9a]">
        <span className="tabular-nums">{pct}%</span><span>{fmt.w} × {fmt.h} px</span><span className="hidden truncate sm:inline">{tpl.name}</span>
        <span className="ml-auto" aria-live="polite">{dirty ? "Unsaved changes" : "All changes saved"}</span>
      </footer>

      {postOpen && (
        <div className="absolute inset-0 z-30 grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Post to website">
          <div className="grid w-full max-w-md gap-3 rounded-[4px] border border-black bg-[#323232] p-4 shadow-2xl">
            <div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-white">Post to website</h2><button type="button" onClick={() => setPostOpen(false)} aria-label="Close" className="grid size-7 place-items-center rounded hover:bg-white/10"><X className="size-4" /></button></div>
            <p className="text-[13px] text-[#a8a8a8]">This publishes the picture as a news story on your club website and tells your followers.</p>
            <label className="grid gap-1"><span className={label}>Headline</span><input value={headline} maxLength={140} onChange={(e) => setHeadline(e.target.value)} className={field} placeholder="e.g. Chanda Mwale signs for the Lions" autoFocus /></label>
            <label className="grid gap-1"><span className={label}>A sentence or two</span><textarea value={story} maxLength={8000} onChange={(e) => setStory(e.target.value)} rows={3} className="rounded-[3px] border border-[#1a1a1a] !bg-[#1f1f1f] p-2 text-[13px] !text-[#e0e0e0] focus-visible:outline-1 focus-visible:outline-[#4a9eff]" /></label>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setPostOpen(false)} className={btn}>Cancel</button><button type="button" onClick={post} disabled={posting} className={btnBlue}>{posting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}Publish</button></div>
          </div>
        </div>)}
    </div>
  );
}
