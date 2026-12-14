"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, Bold, CalendarDays, Clock, Copy, CopyPlus, ExternalLink, Hash, Heading, Image as ImageIcon,
  KeyRound, Loader2, MapPin, Minus, QrCode, Redo2, Shield, Square, Swords, Tag, Ticket, Trash2, Type, Undo2, User, Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { TicketArt } from "./ticket-art";
import { btnGhost, btnLime, btnPrimary } from "@/components/workspace/ui";
import {
  blockElement, CARD, FIELDS, FONTS, newId, parseDesign, publishProblem, template, TEMPLATES,
  type BlockKey, type FieldKey, type FontKey, type TemplateKey, type TicketDesign, type TicketEl,
} from "@/lib/ticket-design";
import { deleteClubDesign, publishTicketEvent, saveClubDesign, saveTicketDesign, unpublishTicketEvent, type DesignResult } from "@/app/actions/ticket-studio";

type Props = {
  eventId: string; initial: TicketDesign; values: Record<FieldKey, string>; crestKey: string | null; clubName: string; accent: string;
  status: "draft" | "published"; publicHref: string; clubTemplates: { id: string; name: string; design: unknown }[];
};

const BLOCKS: { label: string; items: { key: BlockKey; label: string; icon: LucideIcon }[] }[] = [
  { label: "Event details", items: [
    { key: "fixture", label: FIELDS.fixture, icon: Swords }, { key: "event", label: FIELDS.event, icon: Ticket }, { key: "date", label: FIELDS.date, icon: CalendarDays },
    { key: "time", label: FIELDS.time, icon: Clock }, { key: "venue", label: FIELDS.venue, icon: MapPin }, { key: "price", label: FIELDS.price, icon: Wallet },
    { key: "club", label: FIELDS.club, icon: Shield }, { key: "opponent", label: FIELDS.opponent, icon: Swords },
  ] },
  { label: "On each ticket", items: [
    { key: "qr", label: "QR code", icon: QrCode }, { key: "code", label: FIELDS.code, icon: KeyRound }, { key: "seat", label: FIELDS.seat, icon: Hash }, { key: "holder", label: FIELDS.holder, icon: User },
  ] },
  { label: "Design", items: [
    { key: "heading", label: "Headline", icon: Heading }, { key: "text", label: "Text", icon: Type }, { key: "crest", label: "Club crest", icon: Shield },
    { key: "image", label: "Photo or logo", icon: ImageIcon }, { key: "shape", label: "Shape", icon: Square }, { key: "line", label: "Tear line", icon: Minus },
  ] },
];
const DRAG_TYPE = "application/x-gsn-ticket-block";
const SNAP = 6;
type Drag = { mode: "move" | "nw" | "ne" | "sw" | "se"; id: string; px: number; py: number; box: { x: number; y: number; w: number; h: number }; before: TicketDesign; moved: boolean };
type Guide = { x?: number; y?: number };

async function upload(file: File) {
  const r = await fetch("/api/images", { method: "POST", body: file });
  const j = (await r.json().catch(() => ({}))) as { key?: string; error?: string };
  if (!r.ok || !j.key) throw new Error(j.error ?? "Upload failed. Try a JPG, PNG or WebP under 6 MB.");
  return j.key;
}

export function TicketEditor(p: Props) {
  const [design, setDesign] = useState<TicketDesign>(p.initial);
  const [sel, setSel] = useState<string | null>(null);
  const [past, setPast] = useState<TicketDesign[]>([]);
  const [future, setFuture] = useState<TicketDesign[]>([]);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState(p.status);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [guides, setGuides] = useState<Guide>({});
  const [tplName, setTplName] = useState("");
  const [busyUpload, setBusyUpload] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const fileFor = useRef<{ kind: "element"; at: [number, number] } | { kind: "background" } | { kind: "replace"; id: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const selected = design.elements.find((e) => e.id === sel) ?? null;

  /** Every change goes through here so it can be undone. */
  const commit = useCallback((next: TicketDesign, before: TicketDesign = design) => {
    setPast((h) => [...h.slice(-79), before]); setFuture([]); setDesign(next); setDirty(true); setMsg(null);
  }, [design]);
  const patch = (id: string, change: Partial<TicketEl>) => commit({ ...design, elements: design.elements.map((e) => (e.id === id ? ({ ...e, ...change } as TicketEl) : e)) });
  const undo = useCallback(() => { setPast((h) => { if (!h.length) return h; setFuture((f) => [design, ...f]); setDesign(h[h.length - 1]); setDirty(true); return h.slice(0, -1); }); }, [design]);
  const redo = useCallback(() => { setFuture((f) => { if (!f.length) return f; setPast((h) => [...h, design]); setDesign(f[0]); setDirty(true); return f.slice(1); }); }, [design]);

  const add = useCallback((block: BlockKey, at: [number, number] = [CARD.w / 2, CARD.h / 2], imageKey?: string) => {
    if (block === "image" && !imageKey) { fileFor.current = { kind: "element", at }; file.current?.click(); return; }
    const id = newId(design.elements.map((e) => e.id));
    let el = blockElement(block, id, at[0], at[1], p.accent);
    if (el.type === "image" && imageKey) el = { ...el, src: imageKey };
    commit({ ...design, elements: [...design.elements, el] });
    setSel(id);
  }, [design, commit, p.accent]);

  const remove = useCallback((id: string) => { commit({ ...design, elements: design.elements.filter((e) => e.id !== id) }); setSel(null); }, [design, commit]);
  const duplicate = useCallback((id: string) => {
    const e = design.elements.find((x) => x.id === id); if (!e) return;
    const nid = newId(design.elements.map((x) => x.id));
    commit({ ...design, elements: [...design.elements, { ...e, id: nid, x: Math.min(e.x + 16, CARD.w - 10), y: Math.min(e.y + 16, CARD.h - 10) }] });
    setSel(nid);
  }, [design, commit]);
  const reorder = (id: string, to: "up" | "down" | "top" | "bottom") => {
    const list = [...design.elements]; const i = list.findIndex((e) => e.id === id); if (i < 0) return;
    const [e] = list.splice(i, 1);
    const j = to === "top" ? list.length : to === "bottom" ? 0 : to === "up" ? Math.min(list.length, i + 1) : Math.max(0, i - 1);
    list.splice(j, 0, e); commit({ ...design, elements: list });
  };

  /* -------------------------------------------------------------- pointer: move, resize, snap */
  const toCard = (cx: number, cy: number): [number, number] => {
    const s = svg.current; const m = s?.getScreenCTM(); if (!s || !m) return [0, 0];
    const pt = new DOMPoint(cx, cy).matrixTransform(m.inverse()); return [pt.x, pt.y];
  };
  const begin = (ev: React.PointerEvent, id: string, mode: Drag["mode"]) => {
    ev.stopPropagation(); ev.preventDefault();
    const e = design.elements.find((x) => x.id === id); if (!e) return;
    setSel(id);
    const [px, py] = toCard(ev.clientX, ev.clientY);
    drag.current = { mode, id, px, py, box: { x: e.x, y: e.y, w: e.w, h: e.h }, before: design, moved: false };
    svg.current?.setPointerCapture(ev.pointerId);
  };
  /** One handler for the whole canvas: blocks and handles say what they are in data attributes. */
  const down = (ev: React.PointerEvent) => {
    const t = ev.target as Element;
    const id = t.getAttribute("data-id"), mode = t.getAttribute("data-mode") as Drag["mode"] | null;
    if (id && mode) begin(ev, id, mode); else setSel(null);
  };
  const snapAxis = (vals: number[], targets: number[]) => {
    let best: { d: number; at: number; shift: number } | null = null;
    for (const v of vals) for (const t of targets) { const d = Math.abs(v - t); if (d <= SNAP && (!best || d < best.d)) best = { d, at: t, shift: t - v }; }
    return best;
  };
  const onMove = (ev: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const [px, py] = toCard(ev.clientX, ev.clientY);
    const dx = px - d.px, dy = py - d.py;
    if (!d.moved && Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    d.moved = true;
    const el = d.before.elements.find((x) => x.id === d.id)!;
    let { x, y, w, h } = d.box; const g: Guide = {};
    const others = d.before.elements.filter((o) => o.id !== d.id);
    const tx = [0, CARD.w / 2, CARD.w, 600, ...others.flatMap((o) => [o.x, o.x + o.w / 2, o.x + o.w])];
    const ty = [0, CARD.h / 2, CARD.h, ...others.flatMap((o) => [o.y, o.y + o.h / 2, o.y + o.h])];
    const free = ev.altKey;
    if (d.mode === "move") {
      x = Math.round(x + dx); y = Math.round(y + dy);
      if (!free) {
        const sx = snapAxis([x, x + w / 2, x + w], tx); if (sx) { x += sx.shift; g.x = sx.at; }
        const sy = snapAxis([y, y + h / 2, y + h], ty); if (sy) { y += sy.shift; g.y = sy.at; }
      }
    } else {
      const left = d.mode === "nw" || d.mode === "sw", top = d.mode === "nw" || d.mode === "ne";
      let x2 = d.box.x + d.box.w, y2 = d.box.y + d.box.h;
      if (left) x = Math.round(d.box.x + dx); else x2 = Math.round(x2 + dx);
      if (top) y = Math.round(d.box.y + dy); else y2 = Math.round(y2 + dy);
      if (!free) {
        const sx = snapAxis([left ? x : x2], tx); if (sx) { if (left) x += sx.shift; else x2 += sx.shift; g.x = sx.at; }
        const sy = snapAxis([top ? y : y2], ty); if (sy) { if (top) y += sy.shift; else y2 += sy.shift; g.y = sy.at; }
      }
      w = Math.max(el.type === "line" ? 2 : 12, x2 - x); h = Math.max(2, y2 - y);
      if (left) x = x2 - w; if (top) y = y2 - h;
      if (el.type === "qr" || (ev.shiftKey && (el.type === "image" || el.type === "rect"))) {
        const ratio = el.type === "qr" ? 1 : d.box.w / d.box.h, side = Math.max(w, h * ratio);
        w = Math.round(side); h = Math.round(side / ratio);
        if (left) x = x2 - w; if (top) y = y2 - h;
      }
    }
    setGuides(g);
    setDesign({ ...d.before, elements: d.before.elements.map((o) => (o.id === d.id ? ({ ...o, x, y, w, h } as TicketEl) : o)) });
  };
  const end = () => {
    const d = drag.current; drag.current = null; setGuides({});
    if (d?.moved) { setPast((h) => [...h.slice(-79), d.before]); setFuture([]); setDirty(true); setMsg(null); }
  };

  /* -------------------------------------------------------------- keyboard */
  useEffect(() => {
    const key = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]")) return;
      if (!t.closest("[data-ticket-editor]") && t !== document.body) return;
      const mod = ev.metaKey || ev.ctrlKey;
      if (mod && ev.key.toLowerCase() === "z") { ev.preventDefault(); if (ev.shiftKey) redo(); else undo(); return; }
      if (mod && ev.key.toLowerCase() === "y") { ev.preventDefault(); redo(); return; }
      if (!sel) return;
      if (mod && ev.key.toLowerCase() === "d") { ev.preventDefault(); duplicate(sel); return; }
      if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); remove(sel); return; }
      if (ev.key === "Escape") { setSel(null); return; }
      const step = ev.shiftKey ? 10 : 1;
      const dir: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (dir[ev.key]) { ev.preventDefault(); const e = design.elements.find((x) => x.id === sel); if (e) patch(sel, { x: e.x + dir[ev.key][0], y: e.y + dir[ev.key][1] }); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  /* -------------------------------------------------------------- files, saving, publishing */
  const onFile = async (f: File | undefined) => {
    const target = fileFor.current; fileFor.current = null;
    if (!f || !target) return;
    setBusyUpload(true); setMsg(null);
    try {
      const key = await upload(f);
      if (target.kind === "background") commit({ ...design, background: { ...design.background, image: key, imageOpacity: design.background.imageOpacity ?? 1 } });
      else if (target.kind === "replace") patch(target.id, { src: key } as Partial<TicketEl>);
      else add("image", target.at, key);
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : "Upload failed." }); }
    finally { setBusyUpload(false); if (file.current) file.current.value = ""; }
  };
  const run = (fn: () => Promise<DesignResult>, done: string) => start(async () => {
    const r = await fn();
    if ("error" in r && r.error) { setMsg({ ok: false, text: r.error }); return; }
    if (r.ok) { setDirty(false); if (r.status) setStatus(r.status); setMsg({ ok: true, text: done }); }
  });
  const problem = publishProblem(design);
  const applyTemplate = (d: TicketDesign | null) => {
    if (!d) return;
    if (design.elements.length && !window.confirm("Replace the current design with this template? You can undo it.")) return;
    commit(d); setSel(null);
  };

  /* -------------------------------------------------------------- render */
  const H = 12; // handle size in card units
  return (
    <div data-ticket-editor className="grid gap-4">
      <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Upload an image for the ticket" onChange={(e) => onFile(e.target.files?.[0])} />
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-black/10 bg-white p-2">
        <button type="button" className={btnGhost} onClick={undo} disabled={!past.length} aria-label="Undo" title="Undo (Ctrl+Z)"><Undo2 className="size-4" /></button>
        <button type="button" className={btnGhost} onClick={redo} disabled={!future.length} aria-label="Redo" title="Redo (Ctrl+Shift+Z)"><Redo2 className="size-4" /></button>
        <span className={`ml-1 rounded-full px-2.5 py-1 text-xs font-semibold ${status === "published" ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>{status === "published" ? "Published" : "Draft"}</span>
        <span className="text-xs text-black/55" aria-live="polite">{pending ? "Saving..." : dirty ? "Unsaved changes" : "All changes saved"}</span>
        <span className="ml-auto" />
        {status === "published" && <Link href={p.publicHref} target="_blank" className={btnGhost}><ExternalLink className="size-4" />View on website</Link>}
        <button type="button" className={btnGhost} disabled={pending} onClick={() => run(() => saveTicketDesign(p.eventId, design), "Saved.")}>Save</button>
        {status === "published" && <button type="button" className={btnGhost} disabled={pending} onClick={() => { if (window.confirm("Take these tickets off sale? Tickets already issued still get in.")) run(() => unpublishTicketEvent(p.eventId), "Taken off sale. It is a draft again."); }}>Take off sale</button>}
        <button type="button" className={btnLime} disabled={pending || !!problem} title={problem ?? undefined}
          onClick={() => run(() => publishTicketEvent(p.eventId, design), "Published. It is on your website and the ticket marketplace.")}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Ticket className="size-4" />}{status === "published" ? "Publish changes" : "Publish ticket"}</button>
      </div>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-800"}`}>{msg.text}</p>}
      {problem && !msg && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">Before publishing: {problem}</p>}

      <div className="grid gap-4 xl:grid-cols-[13rem_minmax(0,1fr)_17rem]">
        {/* palette */}
        <aside className="order-2 rounded-lg border border-black/10 bg-white p-3 xl:order-1" aria-label="Blocks">
          <p className="mb-2 text-xs text-black/55">Drag a block onto the ticket, or tap it to add.</p>
          {BLOCKS.map((g) => (
            <div key={g.label} className="mb-3">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-black/45">{g.label}</p>
              <div className="grid grid-cols-2 gap-1.5 xl:grid-cols-1">{g.items.map((b) => { const I = b.icon; return (
                <button key={b.key} type="button" draggable onDragStart={(e) => { e.dataTransfer.setData(DRAG_TYPE, b.key); e.dataTransfer.effectAllowed = "copy"; }}
                  onClick={() => add(b.key, [CARD.w / 2 + (design.elements.length % 5) * 8, CARD.h / 2 + (design.elements.length % 5) * 8])}
                  className="flex min-h-9 cursor-grab items-center gap-2 rounded-md border border-black/10 bg-[#fafbf7] px-2 py-1.5 text-left text-sm hover:border-black/40 active:cursor-grabbing">
                  <I className="size-4 shrink-0 text-black/60" /><span className="truncate">{b.label}</span></button>); })}</div>
            </div>))}
          {busyUpload && <p className="flex items-center gap-2 text-xs text-black/60"><Loader2 className="size-3.5 animate-spin" />Uploading...</p>}
        </aside>

        {/* canvas */}
        <section className="order-1 min-w-0 xl:order-2" aria-label="Ticket">
          <div className="rounded-lg border border-black/10 bg-[repeating-conic-gradient(#f0f1eb_0%_25%,#f7f8f3_0%_50%)] bg-[length:20px_20px] p-3 sm:p-6"
            onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG_TYPE)) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } }}
            onDrop={(e) => { const k = e.dataTransfer.getData(DRAG_TYPE) as BlockKey; if (!k) return; e.preventDefault(); add(k, toCard(e.clientX, e.clientY)); }}>
            <div className="relative mx-auto max-w-[800px] touch-none select-none shadow-[0_10px_30px_-12px_rgba(0,0,0,0.35)]" style={{ borderRadius: "1.75%/4.6%" }}>
              <TicketArt design={design} values={p.values} crestKey={p.crestKey} crestText={p.clubName} uid="editor" title="Ticket design" />
              <svg ref={svg} viewBox={`0 0 ${CARD.w} ${CARD.h}`} className="absolute inset-0 h-full w-full overflow-visible" onPointerMove={onMove} onPointerUp={end} onPointerCancel={end}
                onPointerDown={down}>
                {design.elements.map((e) => (
                  <rect key={e.id} x={e.x} y={e.y} width={Math.max(e.w, 6)} height={Math.max(e.h, 6)} fill="transparent" style={{ cursor: "move" }}
                    transform={e.rotate ? `rotate(${e.rotate} ${e.x + e.w / 2} ${e.y + e.h / 2})` : undefined}
                    stroke={e.id === sel ? "#2f6bff" : "transparent"} strokeWidth={1.5} vectorEffect="non-scaling-stroke" className="hover:stroke-[#2f6bff]/50"
                    data-id={e.id} data-mode="move" onDoubleClick={() => { if (e.type === "image" && e.src !== "crest") { fileFor.current = { kind: "replace", id: e.id }; file.current?.click(); } }} />))}
                {selected && (["nw", "ne", "sw", "se"] as const).map((c) => {
                  const cx = c.endsWith("w") ? selected.x : selected.x + selected.w, cy = c.startsWith("n") ? selected.y : selected.y + selected.h;
                  return <rect key={c} x={cx - H / 2} y={cy - H / 2} width={H} height={H} rx={2} fill="#ffffff" stroke="#2f6bff" strokeWidth={1.5} vectorEffect="non-scaling-stroke"
                    style={{ cursor: c === "nw" || c === "se" ? "nwse-resize" : "nesw-resize" }} data-id={selected.id} data-mode={c} />;
                })}
                {guides.x !== undefined && <line x1={guides.x} x2={guides.x} y1={-8} y2={CARD.h + 8} stroke="#ff3d8b" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
                {guides.y !== undefined && <line y1={guides.y} y2={guides.y} x1={-8} x2={CARD.w + 8} stroke="#ff3d8b" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
              </svg>
            </div>
          </div>
          <p className="mt-2 text-xs text-black/50">Drag to move, pull a corner to resize. Pink lines show when a block lines up; hold Alt to place freely, Shift to keep a picture&apos;s shape. Arrow keys nudge, Delete removes, Ctrl+D duplicates. Event details fill in by themselves; the QR code and ticket number are made for each ticket sold.</p>
        </section>

        {/* inspector */}
        <aside className="order-3 grid content-start gap-4 rounded-lg border border-black/10 bg-white p-3" aria-label="Properties">
          {selected ? <Inspector key={selected.id} e={selected} patch={(c) => patch(selected.id, c)} onDelete={() => remove(selected.id)} onDuplicate={() => duplicate(selected.id)}
            onLayer={(to) => reorder(selected.id, to)} onReplace={() => { fileFor.current = { kind: "replace", id: selected.id }; file.current?.click(); }} /> : (
            <>
              <section className="grid gap-2"><h3 className="text-sm font-semibold">Background</h3>
                <ColorField label="Colour" value={design.background.color} onChange={(v) => commit({ ...design, background: { ...design.background, color: v } })} />
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={btnGhost} onClick={() => { fileFor.current = { kind: "background" }; file.current?.click(); }}><ImageIcon className="size-4" />{design.background.image ? "Change photo" : "Background photo"}</button>
                  {design.background.image && <button type="button" className={btnGhost} onClick={() => commit({ ...design, background: { color: design.background.color } })}>Remove photo</button>}
                </div>
                {design.background.image && <Range label="Photo strength" min={5} max={100} value={Math.round((design.background.imageOpacity ?? 1) * 100)} onChange={(v) => commit({ ...design, background: { ...design.background, imageOpacity: v / 100 } })} />}
              </section>
              <section className="grid gap-2"><h3 className="text-sm font-semibold">Start from a template</h3>
                <div className="grid grid-cols-2 gap-2">{(Object.keys(TEMPLATES) as TemplateKey[]).map((k) => (
                  <button key={k} type="button" onClick={() => applyTemplate(template(k, p.accent))} className="grid gap-1 rounded-md border border-black/10 p-1.5 text-left text-xs hover:border-black/40">
                    <TicketArt design={template(k, p.accent)} values={p.values} crestKey={p.crestKey} crestText={p.clubName} uid={`tpl${k}`} title={TEMPLATES[k]} />{TEMPLATES[k]}</button>))}</div>
                {!!p.clubTemplates.length && <><p className="mt-1 text-xs font-semibold text-black/60">Your club&apos;s templates</p>
                  <ul className="grid gap-1">{p.clubTemplates.map((t) => (
                    <li key={t.id} className="flex items-center gap-2 text-sm"><button type="button" className="flex-1 truncate text-left underline-offset-2 hover:underline" onClick={() => applyTemplate(parseDesign(t.design))}>{t.name}</button>
                      <button type="button" aria-label={`Delete template ${t.name}`} className="rounded p-1 text-black/45 hover:text-red-700" onClick={() => { if (window.confirm(`Delete the template "${t.name}"?`)) start(async () => { await deleteClubDesign(t.id); }); }}><Trash2 className="size-3.5" /></button></li>))}</ul></>}
                <form className="mt-1 flex gap-2" onSubmit={(e) => { e.preventDefault(); const n = tplName; run(async () => { const r = await saveClubDesign(n, design); if (r.ok) setTplName(""); return r.ok ? { ...r, status: undefined } : r; }, "Saved as a club template."); }}>
                  <label className="sr-only" htmlFor="tpl-name">Template name</label>
                  <input id="tpl-name" value={tplName} onChange={(e) => setTplName(e.target.value)} maxLength={60} placeholder="Name this design" className="h-9 min-w-0 flex-1 rounded-md border border-black/15 px-2 text-sm" />
                  <button className={btnPrimary} disabled={pending || tplName.trim().length < 2}>Keep</button>
                </form>
              </section>
              <Layers design={design} onPick={setSel} />
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

function Layers({ design, onPick }: { design: TicketDesign; onPick: (id: string) => void }) {
  const name = (e: TicketEl) => e.type === "field" ? FIELDS[e.field] : e.type === "text" ? `“${e.text.slice(0, 18)}”` : e.type === "image" ? (e.src === "crest" ? "Club crest" : "Picture") : e.type === "qr" ? "QR code" : e.type === "line" ? "Tear line" : "Shape";
  return (
    <section className="grid gap-1"><h3 className="text-sm font-semibold">Layers <span className="font-normal text-black/45">(top first)</span></h3>
      {!design.elements.length ? <p className="text-xs text-black/55">Empty. Drag blocks onto the ticket.</p> :
        <ul className="grid max-h-64 gap-0.5 overflow-auto">{[...design.elements].reverse().map((e) => (
          <li key={e.id}><button type="button" onClick={() => onPick(e.id)} className="w-full truncate rounded px-2 py-1 text-left text-sm hover:bg-black/5">{name(e)}</button></li>))}</ul>}
    </section>
  );
}

function Inspector({ e, patch, onDelete, onDuplicate, onLayer, onReplace }: {
  e: TicketEl; patch: (c: Partial<TicketEl>) => void; onDelete: () => void; onDuplicate: () => void; onLayer: (to: "up" | "down" | "top" | "bottom") => void; onReplace: () => void;
}) {
  const isText = e.type === "text" || e.type === "field";
  const title = e.type === "field" ? FIELDS[e.field] : e.type === "text" ? "Text" : e.type === "image" ? (e.src === "crest" ? "Club crest" : "Picture") : e.type === "qr" ? "QR code" : e.type === "line" ? "Tear line" : "Shape";
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-1"><h3 className="flex-1 text-sm font-semibold">{title}</h3>
        <IconBtn label="Bring forward" onClick={() => onLayer("up")}><ArrowUp className="size-4" /></IconBtn>
        <IconBtn label="Send backward" onClick={() => onLayer("down")}><ArrowDown className="size-4" /></IconBtn>
        <IconBtn label="Duplicate (Ctrl+D)" onClick={onDuplicate}><CopyPlus className="size-4" /></IconBtn>
        <IconBtn label="Delete (Delete key)" onClick={onDelete} danger><Trash2 className="size-4" /></IconBtn>
      </div>
      {e.type === "text" && <label className="grid gap-1 text-xs font-medium text-black/70">Text<textarea value={e.text} maxLength={200} rows={2} onChange={(v) => patch({ text: v.target.value })} className="rounded-md border border-black/15 p-2 text-sm font-normal" /></label>}
      {e.type === "field" && <>
        <label className="grid gap-1 text-xs font-medium text-black/70">Shows<select value={e.field} onChange={(v) => patch({ field: v.target.value as FieldKey })} className="h-9 rounded-md border border-black/15 px-2 text-sm font-normal">{Object.entries(FIELDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="grid gap-1 text-xs font-medium text-black/70">Text before it<input value={e.prefix ?? ""} maxLength={40} placeholder="e.g. Kick-off " onChange={(v) => patch({ prefix: v.target.value || undefined })} className="h-9 rounded-md border border-black/15 px-2 text-sm font-normal" /></label>
      </>}
      {isText && <>
        <label className="grid gap-1 text-xs font-medium text-black/70">Font<select value={e.font} onChange={(v) => patch({ font: v.target.value as FontKey })} className="h-9 rounded-md border border-black/15 px-2 text-sm font-normal">{Object.entries(FONTS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}</select></label>
        <Range label="Size" min={6} max={160} value={e.size} onChange={(v) => patch({ size: v })} />
        <ColorField label="Colour" value={e.color} onChange={(v) => patch({ color: v })} />
        <div className="flex flex-wrap gap-1" role="group" aria-label="Text style">
          {([["start", AlignLeft], ["middle", AlignCenter], ["end", AlignRight]] as const).map(([a, I]) => <IconBtn key={a} label={`Align ${a === "start" ? "left" : a === "middle" ? "centre" : "right"}`} on={e.align === a} onClick={() => patch({ align: a })}><I className="size-4" /></IconBtn>)}
          <IconBtn label="Bold" on={!!e.bold} onClick={() => patch({ bold: !e.bold || undefined })}><Bold className="size-4" /></IconBtn>
          <IconBtn label="Capitals" on={!!e.upper} onClick={() => patch({ upper: !e.upper || undefined })}><Tag className="size-4" /></IconBtn>
        </div>
        <Range label="Letter spacing" min={-5} max={30} value={e.spacing ?? 0} onChange={(v) => patch({ spacing: v || undefined })} />
      </>}
      {e.type === "rect" && <>
        <ColorField label="Fill" value={e.fill} onChange={(v) => patch({ fill: v })} />
        <Range label="Rounded corners" min={0} max={150} value={e.radius ?? 0} onChange={(v) => patch({ radius: v || undefined })} />
        <label className="flex items-center gap-2 text-xs font-medium text-black/70"><input type="checkbox" checked={!!e.stroke} onChange={(v) => patch(v.target.checked ? { stroke: "#111111", strokeWidth: 2 } : { stroke: undefined, strokeWidth: undefined })} />Outline</label>
        {e.stroke && <ColorField label="Outline colour" value={e.stroke} onChange={(v) => patch({ stroke: v })} />}
      </>}
      {e.type === "line" && <>
        <ColorField label="Colour" value={e.color} onChange={(v) => patch({ color: v })} />
        <Range label="Thickness" min={1} max={20} value={e.thickness} onChange={(v) => patch({ thickness: v })} />
        <label className="flex items-center gap-2 text-xs font-medium text-black/70"><input type="checkbox" checked={!!e.dashed} onChange={(v) => patch({ dashed: v.target.checked || undefined })} />Dashed (tear here)</label>
      </>}
      {e.type === "image" && <>
        {e.src !== "crest" && <button type="button" className={btnGhost} onClick={onReplace}><ImageIcon className="size-4" />Replace picture</button>}
        <label className="grid gap-1 text-xs font-medium text-black/70">Fit<select value={e.fit} onChange={(v) => patch({ fit: v.target.value as "cover" | "contain" })} className="h-9 rounded-md border border-black/15 px-2 text-sm font-normal"><option value="contain">Show it whole</option><option value="cover">Fill the box</option></select></label>
        <Range label="Rounded corners" min={0} max={150} value={e.radius ?? 0} onChange={(v) => patch({ radius: v || undefined })} />
      </>}
      {e.type === "qr" && <>
        <p className="text-xs text-black/55">Each ticket sold gets its own code here. Stewards scan it at the gate, so keep it dark on light and at least 70 wide.</p>
        <ColorField label="Code colour" value={e.color} onChange={(v) => patch({ color: v })} />
        <ColorField label="Behind the code" value={e.background} onChange={(v) => patch({ background: v })} />
      </>}
      <Range label="Opacity" min={5} max={100} value={Math.round((e.opacity ?? 1) * 100)} onChange={(v) => patch({ opacity: v === 100 ? undefined : v / 100 })} />
      <Range label="Rotate" min={-180} max={180} value={e.rotate ?? 0} onChange={(v) => patch({ rotate: v || undefined })} />
      <fieldset className="grid grid-cols-4 gap-1.5"><legend className="mb-1 text-xs font-medium text-black/70">Position and size</legend>
        {(["x", "y", "w", "h"] as const).map((k) => (
          <label key={k} className="grid gap-0.5 text-[11px] text-black/55">{k.toUpperCase()}
            <input type="number" value={Math.round(e[k])} onChange={(v) => { const n = Number(v.target.value); if (Number.isFinite(n)) patch(e.type === "qr" && (k === "w" || k === "h") ? { w: n, h: n } : { [k]: n }); }} className="h-8 w-full rounded border border-black/15 px-1.5 text-sm text-black" /></label>))}
      </fieldset>
      <div className="flex gap-2">
        <button type="button" className={btnGhost} onClick={() => onLayer("top")}>To front</button>
        <button type="button" className={btnGhost} onClick={() => onLayer("bottom")}>To back</button>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-black/45"><Copy className="size-3.5" />Click the empty card to see background, templates and layers.</p>
    </div>
  );
}

function IconBtn({ label, onClick, children, on, danger }: { label: string; onClick: () => void; children: React.ReactNode; on?: boolean; danger?: boolean }) {
  return <button type="button" aria-label={label} title={label} aria-pressed={on} onClick={onClick}
    className={`inline-flex size-8 items-center justify-center rounded-md ring-1 ring-black/10 ${on ? "bg-[#14160f] text-white" : danger ? "text-red-700 hover:bg-red-50" : "text-black/70 hover:bg-black/5"}`}>{children}</button>;
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <label className="flex items-center justify-between gap-2 text-xs font-medium text-black/70">{label}
    <span className="flex items-center gap-2"><span className="font-mono text-[11px] text-black/50">{value}</span>
      <input type="color" value={value} onChange={(v) => onChange(v.target.value)} className="h-8 w-10 cursor-pointer rounded border border-black/15 bg-white p-0.5" /></span></label>;
}

function Range({ label, min, max, value, onChange }: { label: string; min: number; max: number; value: number; onChange: (v: number) => void }) {
  return <label className="grid gap-1 text-xs font-medium text-black/70"><span className="flex justify-between">{label}<span className="tabular-nums text-black/50">{value}</span></span>
    <input type="range" min={min} max={max} value={value} onChange={(v) => onChange(Number(v.target.value))} className="accent-[#14160f]" /></label>;
}
