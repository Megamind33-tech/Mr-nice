"use client";
/* eslint-disable @next/next/no-img-element -- previews and thumbnails are server-composited PNGs */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Crop, Download, Image as ImageIcon, Eye, EyeOff, Layers, LayoutGrid, Loader2, Lock, Minus, MousePointer2, Palette, Plus, Redo2, Save, Scissors, Send, Shapes, Sun, Type, Undo2, Wand2, X } from "lucide-react";
import { deleteGraphic, postGraphic, saveGraphic } from "@/app/actions/graphics";
import { ELEMENTS, FORMATS, MAX_ELEMENTS, TEMPLATES, elementDef, formatById, newElement, normalizeSpec, templateById, type DesignElement, type ElementDef, type GraphicSpec, type PhotoPlacement } from "@/lib/graphics/spec";
import { ADVANCE } from "@/lib/graphics/font-metrics";
import { CutoutEditor } from "./graphics-brush";
import { ElementLibrary, ElementPanel, PhotoPanel } from "./graphics-panels";
import { Check, ColorField, Panel, Section, Slider, btn, btnBlue, field, iconBtn, label } from "./graphics-ui";

type Player = { id: string; name: string; position: string; number: number | null; photoKey: string | null };
type Props = {
  id: string; name: string; spec: GraphicSpec; posted: string | null;
  club: { name: string; slug: string; accent: string; crestKey: string };
  players: Player[]; last: { opponent: string; us: number; them: number; venue: string | null; competition: string | null } | null;
};
type Tool = "move" | "template" | "elements" | "text" | "photo" | "background" | "light" | "colour" | "size" | "layers";
type Fx = keyof GraphicSpec["fx"];

const TOOLS: { id: Tool; name: string; icon: typeof Type; mobileOnly?: boolean }[] = [
  { id: "move", name: "Select", icon: MousePointer2 },
  { id: "template", name: "Templates", icon: LayoutGrid },
  { id: "elements", name: "Elements", icon: Shapes },
  { id: "text", name: "Text", icon: Type },
  { id: "photo", name: "Cut-out", icon: Scissors },
  { id: "background", name: "Backdrop", icon: ImageIcon },
  { id: "light", name: "Lighting", icon: Sun },
  { id: "colour", name: "Colour", icon: Palette },
  { id: "size", name: "Size", icon: Crop },
  { id: "layers", name: "Layers", icon: Layers, mobileOnly: true },
];
const FX: [Fx, string][] = [["beams", "Light beams"], ["embers", "Sparks and dust"], ["smoke", "Smoke"], ["grain", "Film grain"]];
const FX_DEFAULT: Record<Fx, number> = { smoke: 0.55, embers: 0.9, beams: 0.6, grain: 0.5 };
/** Words the other family of templates calls the same thing, so switching template carries your text across. */
const ALIAS: Record<string, string> = { top: "word", word: "top", sub: "line", line: "sub", home: "name", name: "home", away: "club", club: "away" };
const newId = () => Math.random().toString(36).slice(2, 8);
const FONT_W = { anton: 0.44, oswald: 0.5, saira: 0.4, inter: 0.62 } as const;

/** How tall a text element is, in the same units as its width (an estimate good enough for handles and hit-testing). */
function textHeight(el: DesignElement, w: number): number {
  const lines = Math.min(6, Math.max(1, el.text.split("\n").length));
  if (lines > 1) return textHeight({ ...el, text: el.text.split("\n").reduce((a, b) => (b.length > a.length ? b : a), "") }, w) * (1 + (lines - 1) * (el.lineHeight || 1));
  if (el.style === "tiles" || el.style === "flap") {
    const list = [...el.text]; const slots = list.reduce((a, c) => a + (c === " " ? 0.5 : 1), 0) || 1;
    const tw = Math.min(w / (slots + 0.1 * (list.length - 1)), w * 0.3); return tw * (el.style === "flap" ? 1.3 : 1.12);
  }
  const table = ADVANCE[el.font], chars = [...el.text || " "];
  const nat = Math.max(0.1, chars.reduce((a, c) => a + (table?.[c] ?? FONT_W[el.font]) + el.tracking, 0) - el.tracking);
  return Math.min(w / nat, w * 0.6) * 1.05;
}

export function GraphicsStudio({ id, name: initialName, spec: initial, posted: initialPosted, club, players, last }: Props) {
  const [spec, setSpec] = useState<GraphicSpec>(initial);
  const specRef = useRef(initial);
  const palette = [spec.colors.primary, spec.colors.secondary, club.accent];
  const past = useRef<GraphicSpec[]>([]), future = useRef<GraphicSpec[]>([]), lastPatch = useRef(0);
  const [hist, setHist] = useState({ undo: 0, redo: 0 });
  const [name, setName] = useState(initialName);
  const [tool, setTool] = useState<Tool>("move");
  const [slot, setSlot] = useState<1 | 2>(1);
  const [sel, setSel] = useState<string | null>(null);
  const [brush, setBrush] = useState<{ cut: string; orig?: string; apply: (key: string) => void } | null>(null);
  const [elTab, setElTab] = useState<"edit" | "add">("add");
  const [preview, setPreview] = useState<string | null>(null);
  const [rendering, setRendering] = useState(true);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [posted, setPosted] = useState(initialPosted);
  const [postOpen, setPostOpen] = useState(false);
  const [headline, setHeadline] = useState("");
  const [story, setStory] = useState("");
  const [posting, setPosting] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [guides, setGuides] = useState({ x: false, y: false });
  const [aspects, setAspects] = useState<Record<string, number>>({});
  const [stash, setStash] = useState<Partial<Record<Fx, number>>>({});
  const [area, setArea] = useState({ w: 800, h: 600 });
  const tpl = templateById(spec.template)!, fmt = formatById(spec.format);

  /** Every change goes through here: sanitised, and recorded so Undo works (a drag or a slider is one step). */
  const patch = useCallback((fn: (s: GraphicSpec) => GraphicSpec) => {
    const cur = specRef.current, next = normalizeSpec(fn(cur)), now = Date.now();
    if (now - lastPatch.current > 700) { past.current.push(cur); if (past.current.length > 80) past.current.shift(); }
    lastPatch.current = now; future.current = []; specRef.current = next;
    setSpec(next); setDirty(true); setHist({ undo: past.current.length, redo: 0 });
  }, []);
  const undo = () => { const p = past.current.pop(); if (!p) return; future.current.push(specRef.current); specRef.current = p; lastPatch.current = 0; setSpec(p); setDirty(true); setHist({ undo: past.current.length, redo: future.current.length }); };
  const redo = () => { const n = future.current.pop(); if (!n) return; past.current.push(specRef.current); specRef.current = n; lastPatch.current = 0; setSpec(n); setDirty(true); setHist({ undo: past.current.length, redo: future.current.length }); };
  const patchEl = (eid: string, p: Partial<DesignElement>) => patch((s) => ({ ...s, elements: s.elements.map((o) => (o.id === eid ? { ...o, ...p } : o)) }));
  const patchPhoto = (p: Partial<PhotoPlacement>) => patch((s) => ({ ...s, [slot === 1 ? "photo" : "photo2"]: { ...s[slot === 1 ? "photo" : "photo2"], ...p } }));
  const selEl = spec.elements.find((o) => o.id === sel) ?? null;
  const select = (eid: string | null) => { setSel(eid); if (eid) { setElTab("edit"); setTool((t) => (t === "elements" || t === "move" ? t : "move")); } };

  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = stage.current; if (!el) return;
    const ro = new ResizeObserver(() => setArea({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el);
    setArea({ w: el.clientWidth, h: el.clientHeight }); return () => ro.disconnect();
  }, []);
  const fit = Math.max(0.05, Math.min((area.w - 56) / fmt.w, (area.h - 56) / fmt.h));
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

  // Picture layers: learn each picture's shape so the handles fit it.
  useEffect(() => {
    for (const el of spec.elements) if (el.kind === "image" && el.img && !(el.img in aspects)) {
      const im = new Image(); im.onload = () => setAspects((a) => ({ ...a, [el.img]: im.naturalHeight / Math.max(1, im.naturalWidth) })); im.src = `/media/${el.img}`;
    }
  }, [spec.elements, aspects]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => { if (!msg || msg.kind === "error") return; const t = setTimeout(() => setMsg(null), 4500); return () => clearTimeout(t); }, [msg]);

  /* ---------------------------------------------------------------- elements */
  const heightOf = (el: DesignElement, wpx: number) => (el.kind === "text" ? textHeight(el, wpx) : el.kind === "image" ? wpx * (aspects[el.img] ?? 1) : wpx * (elementDef(el.kind)?.aspect ?? 1));
  const addEl = (d: ElementDef) => {
    if (spec.elements.length >= MAX_ELEMENTS) { setMsg({ kind: "error", text: `You can place up to ${MAX_ELEMENTS} elements. Remove one first.` }); return; }
    const el = { ...newElement(d, spec.colors.primary, spec.colors.secondary, newId()), x: 500 + (spec.elements.length % 5) * 24, y: 500 + (spec.elements.length % 5) * 24 };
    patch((s) => ({ ...s, elements: [...s.elements, el] })); select(el.id); setTool("elements");
  };
  const delEl = (eid: string) => { patch((s) => ({ ...s, elements: s.elements.filter((o) => o.id !== eid) })); setSel(null); setElTab("add"); };
  const dupEl = (eid: string) => {
    const nid = newId();
    patch((s) => { const o = s.elements.find((q) => q.id === eid); return o && s.elements.length < MAX_ELEMENTS ? { ...s, elements: [...s.elements, { ...o, id: nid, x: o.x + 30, y: o.y + 30 }] } : s; });
    setSel(nid);
  };
  const orderEl = (eid: string, dir: 1 | -1) => patch((s) => {
    const i = s.elements.findIndex((o) => o.id === eid), j = i + dir; if (i < 0 || j < 0 || j >= s.elements.length) return s;
    const a = [...s.elements]; [a[i], a[j]] = [a[j], a[i]]; return { ...s, elements: a };
  });
  const clip = useRef<DesignElement | null>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; if (/INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); return; }
      if (mod && e.key.toLowerCase() === "v" && clip.current) {
        e.preventDefault(); const nid = newId(), c = clip.current;
        patch((s) => (s.elements.length < MAX_ELEMENTS ? { ...s, elements: [...s.elements, { ...c, id: nid, x: c.x + 30, y: c.y + 30 }] } : s)); setSel(nid); clip.current = { ...c, x: c.x + 30, y: c.y + 30 }; return;
      }
      if (!sel) return;
      if (mod && e.key.toLowerCase() === "c") { const o = specRef.current.elements.find((q) => q.id === sel); if (o) clip.current = o; return; }
      if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); dupEl(sel); return; }
      if (e.key === "Escape") { setSel(null); return; }
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); delEl(sel); return; }
      const step = e.shiftKey ? 10 : 2, mv: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (mv[e.key]) { e.preventDefault(); const o = specRef.current.elements.find((q) => q.id === sel); if (o && !o.lock) patchEl(sel, { x: o.x + mv[e.key][0], y: o.y + mv[e.key][1] }); }
    };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  });

  /* ---------------------------------------------------------------- pointer: move, resize, turn */
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; mode: "player" | "el" | "resize" | "rotate"; id?: string; which?: 1 | 2; rx?: number; ry?: number } | null>(null);
  const placement = (which: 1 | 2) => (which === 1 ? spec.photo : spec.photo2);
  const hit = (e: React.PointerEvent) => {
    const r = frame.current!.getBoundingClientRect();
    for (const el of [...spec.elements].reverse()) {
      if (el.hide || el.lock) continue;
      const w = (el.w / 1000) * r.width, h = Math.max(heightOf(el, w), 14);
      const dx = e.clientX - r.left - (el.x / 1000) * r.width, dy = e.clientY - r.top - (el.y / 1000) * r.height, a = (-el.rot * Math.PI) / 180;
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) <= w / 2 && Math.abs(ly) <= h / 2) return el;
    }
    return null;
  };
  const onDown = (e: React.PointerEvent) => {
    const r = frame.current!.getBoundingClientRect();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const el = hit(e);
    if (el) { drag.current = { x: e.clientX, y: e.clientY, mode: "el", id: el.id, rx: el.x, ry: el.y }; select(el.id); return; }
    setSel(null);
    const which: 1 | 2 = tpl.players === 2 && (e.clientX - r.left) / r.width > 0.5 ? 2 : 1;
    drag.current = { x: e.clientX, y: e.clientY, mode: "player", which }; setSlot(which);
  };
  const startHandle = (mode: "resize" | "rotate") => (e: React.PointerEvent) => {
    e.stopPropagation(); (frame.current as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, mode, id: sel ?? undefined };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const r = frame.current!.getBoundingClientRect();
    if (d.mode === "el" && d.id) {
      d.rx! += ((e.clientX - d.x) / r.width) * 1000; d.ry! += ((e.clientY - d.y) / r.height) * 1000; d.x = e.clientX; d.y = e.clientY;
      const sx = Math.abs(d.rx! - 500) < 8, sy = Math.abs(d.ry! - 500) < 8; setGuides({ x: sx, y: sy });
      patchEl(d.id, { x: sx ? 500 : d.rx!, y: sy ? 500 : d.ry! }); return;
    }
    if ((d.mode === "resize" || d.mode === "rotate") && d.id) {
      const el = specRef.current.elements.find((q) => q.id === d.id); if (!el) return;
      const cx = r.left + (el.x / 1000) * r.width, cy = r.top + (el.y / 1000) * r.height;
      if (d.mode === "rotate") {
        let a = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI + 90; if (a > 180) a -= 360;
        const snap = Math.round(a / 15) * 15; if (Math.abs(a - snap) < 4) a = snap; patchEl(d.id, { rot: Math.round(a) });
      } else {
        const w0 = (el.w / 1000) * r.width, asp = heightOf(el, w0) / w0, dist = Math.hypot(e.clientX - cx, e.clientY - cy);
        patchEl(d.id, { w: Math.round(Math.min(2400, Math.max(30, (((2 * dist) / Math.sqrt(1 + asp * asp)) / r.width) * 1000))) });
      }
      return;
    }
    const dx = ((e.clientX - d.x) / r.width) * 1000, dy = ((e.clientY - d.y) / r.height) * 1000; d.x = e.clientX; d.y = e.clientY;
    const which = d.which!;
    patch((s) => { const k = which === 1 ? "photo" : "photo2"; return { ...s, [k]: { ...s[k], dx: s[k].dx + dx, dy: s[k].dy + dy } }; });
  };
  const onUp = () => { drag.current = null; setGuides({ x: false, y: false }); };

  /* ---------------------------------------------------------------- pictures and the background remover */
  const call = async (url: string, init: RequestInit) => {
    const res = await fetch(url, init); const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error ?? "That picture could not be processed. Try another.");
    return body as { key: string; src: string; engine: string };
  };
  const fresh = (key: string, src: string): Partial<PhotoPlacement> => ({ key, src, dx: 0, dy: 0, scale: 1, flip: false, bright: 1, contrast: 1, sat: 1, edge: 0, soft: 0 });
  const done = (engine: string) => setMsg({ kind: "ok", text: `Background removed.${engine === "birefnet" ? " (Best engine.)" : ""} Drag the player to place them.` });
  const upload = async (file: File, q: "best" | "fast") => {
    setBusy("Removing the background…"); setMsg(null);
    try { const r = await call(`/api/graphics/cutout?quality=${q}`, { method: "POST", body: file }); patchPhoto(fresh(r.key, r.src)); done(r.engine); }
    catch (e) { setMsg({ kind: "error", text: (e as Error).message }); } finally { setBusy(null); }
  };
  const pickPlayer = async (pid: string, q: "best" | "fast") => {
    const p = players.find((x) => x.id === pid); if (!p) return;
    const line = [p.number != null ? `#${p.number}` : "", p.position].filter(Boolean).join(" · ").toUpperCase();
    patch((s) => ({ ...s, text: { ...s.text, ...(tpl.fields.some((f) => f.key === "name") ? { name: p.name.toUpperCase() } : {}), ...(line && tpl.fields.some((f) => f.key === "line") ? { line } : {}) } }));
    if (!p.photoKey) { setMsg({ kind: "error", text: `${p.name} has no photo yet. Add one on the squad page, or upload a photo here.` }); return; }
    setBusy("Removing the background…"); setMsg(null);
    try { const r = await call(`/api/graphics/cutout?from=${p.photoKey}&quality=${q}`, { method: "POST" }); patchPhoto(fresh(r.key, r.src)); done(r.engine); }
    catch (e) { setMsg({ kind: "error", text: (e as Error).message }); } finally { setBusy(null); }
  };
  const redoCut = async (q: "best" | "fast") => {
    const src = placement(slot).src; if (!src) return;
    setBusy("Removing the background again…"); setMsg(null);
    try { const r = await call(`/api/graphics/cutout?from=${src}&quality=${q}`, { method: "POST" }); patchPhoto({ key: r.key }); done(r.engine); }
    catch (e) { setMsg({ kind: "error", text: (e as Error).message }); } finally { setBusy(null); }
  };
  const addPicture = async (file: File, removeBg: boolean) => {
    if (spec.elements.length >= MAX_ELEMENTS) { setMsg({ kind: "error", text: `You can place up to ${MAX_ELEMENTS} elements.` }); return; }
    setBusy(removeBg ? "Removing the background…" : "Adding the picture…"); setMsg(null);
    try {
      const r = await call(`/api/graphics/cutout${removeBg ? "?quality=best" : "?keep=1"}`, { method: "POST", body: file });
      const el = { ...newElement(ELEMENTS[0], "#ffffff", "#ffffff", newId()), kind: "image" as const, img: r.key, w: 420, text: "", shadow: 0.35, style: "plain" as const };
      patch((s) => ({ ...s, elements: [...s.elements, el] })); select(el.id); setTool("elements");
    } catch (e) { setMsg({ kind: "error", text: (e as Error).message }); } finally { setBusy(null); }
  };
  const uploadBackdrop = async (file: File) => {
    setBusy("Adding the photo…"); setMsg(null);
    try { const r = await call("/api/graphics/cutout?keep=1", { method: "POST", body: file }); patch((s) => ({ ...s, bg: { ...s.bg, mode: "photo", key: r.key } })); }
    catch (e) { setMsg({ kind: "error", text: (e as Error).message }); } finally { setBusy(null); }
  };
  const removeBgOfPicture = async (el: DesignElement) => {
    setBusy("Removing the background…"); setMsg(null);
    try { const r = await call(`/api/graphics/cutout?from=${el.img}&quality=best`, { method: "POST" }); patchEl(el.id, { img: r.key }); done(r.engine); }
    catch (e) { setMsg({ kind: "error", text: (e as Error).message }); } finally { setBusy(null); }
  };
  const fillResult = () => {
    if (!last) return;
    patch((s) => ({ ...s, text: { ...s.text, ...(s.text.home !== undefined ? { home: club.name.toUpperCase(), away: last.opponent.toUpperCase(), mid: tpl.id === "full-time" || tpl.id === "half-time" ? `${last.us} – ${last.them}` : s.text.mid, sub: [last.competition, last.venue].filter(Boolean).join(" · ").toUpperCase() || s.text.sub } : {}) } }));
  };

  /* ---------------------------------------------------------------- save, download, post */
  const save = async () => {
    setSaving(true); setMsg(null);
    const r = await saveGraphic(id, name, spec);
    setSaving(false);
    if (r.ok) { setDirty(false); setMsg({ kind: "ok", text: "Saved." }); } else setMsg({ kind: "error", text: r.error });
  };
  const [exp, setExp] = useState<{ type: "png" | "jpg" | "webp"; scale: 1 | 2 }>({ type: "png", scale: 1 });
  const download = async () => {
    setMsg(null);
    const res = await fetch(`/api/graphics/render?w=${fmt.w * exp.scale}&fmt=${exp.type}`, { method: "POST", body: JSON.stringify(spec), headers: { "Content-Type": "application/json" } });
    if (!res.ok) { setMsg({ kind: "error", text: "The download could not be made. Try again." }); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(await res.blob()); a.download = `${name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "graphic"}.${exp.type}`; a.click(); URL.revokeObjectURL(a.href);
  };
  const post = async () => {
    setPosting(true); setMsg(null);
    const r = await postGraphic(id, name, spec, { title: headline, body: story });
    setPosting(false);
    if (r.ok) { setDirty(false); setPosted(r.postId ?? "yes"); setPostOpen(false); setMsg({ kind: "ok", text: "Posted to your website's news." }); } else setMsg({ kind: "error", text: r.error });
  };
  const switchTemplate = (tid: string) => patch((s) => {
    const next = templateById(tid)!, text: Record<string, string> = {};
    // Carry every word across: what you typed for the same field, else the matching field of the other family, else the sample.
    for (const f of next.fields) text[f.key] = s.text[f.key] ?? s.memo[f.key] ?? s.text[ALIAS[f.key]] ?? s.memo[ALIAS[f.key]] ?? next.sample[f.key];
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
  const kindName = (o: DesignElement) => (o.kind === "image" ? "Picture" : o.kind === "text" ? "Text" : elementDef(o.kind)!.label);

  const layersList = (
    <ul className="-m-1 grid gap-px text-[13px]" aria-label="Layers">
      {[...spec.elements].reverse().map((o) => (
        <li key={o.id} className={`flex items-center gap-1 rounded-[3px] px-1.5 py-1 ${sel === o.id ? "bg-[#2680eb]/35" : "hover:bg-[#3d3d3d]"}`}>
          <button type="button" aria-label={`${o.hide ? "Show" : "Hide"} ${kindName(o)}`} onClick={() => patchEl(o.id, { hide: !o.hide })} className="grid size-5 shrink-0 place-items-center text-[#c4c4c4]">{o.hide ? <EyeOff className="size-4 opacity-50" /> : <Eye className="size-4" />}</button>
          <button type="button" onClick={() => { select(o.id); setTool("elements"); }} aria-pressed={sel === o.id} className="flex min-w-0 flex-1 items-center gap-2 text-left">
            <span className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-[2px] bg-[#1f1f1f] text-[#9a9a9a]">{o.kind === "image" ? <img src={`/media/${o.img}`} alt="" className="size-full object-contain" /> : o.kind === "text" ? <Type className="size-3.5" /> : <Shapes className="size-3.5" />}</span>
            <span className="min-w-0"><span className={`block truncate ${o.hide ? "text-[#7a7a7a]" : ""}`}>{o.text || kindName(o)}</span><span className="block truncate text-[11px] text-[#8a8a8a]">{kindName(o)}</span></span></button>
          {o.lock && <Lock className="size-3.5 shrink-0 text-[#9a9a9a]" aria-label="Locked" />}
        </li>))}
      {!!club.crestKey && <li className="flex items-center gap-2 rounded-[3px] px-1.5 py-1 hover:bg-[#3d3d3d]">
        <button type="button" aria-label={spec.crest ? "Hide crest" : "Show crest"} onClick={() => patch((s) => ({ ...s, crest: s.crest ? "" : club.crestKey }))} className="grid size-5 place-items-center text-[#c4c4c4]">{spec.crest ? <Eye className="size-4" /> : <EyeOff className="size-4 opacity-50" />}</button>
        <span className="size-7 shrink-0 overflow-hidden rounded-[2px] bg-[#1f1f1f]"><img src={`/media/${club.crestKey}`} alt="" className="size-full object-contain" /></span><span className="truncate">Club crest</span></li>}
      {tpl.fields.map((f) => (
        <li key={f.key}><button type="button" onClick={() => { setSel(null); setTool("text"); }} className="flex w-full items-center gap-2 rounded-[3px] px-1.5 py-1 text-left hover:bg-[#3d3d3d]">
          <Eye className="size-4 shrink-0 text-[#c4c4c4]" aria-hidden /><span className="grid size-7 shrink-0 place-items-center rounded-[2px] bg-[#1f1f1f] text-[#9a9a9a]"><Type className="size-3.5" /></span>
          <span className="min-w-0"><span className="block truncate">{spec.text[f.key] || f.label}</span><span className="block truncate text-[11px] text-[#8a8a8a]">{f.label}</span></span></button></li>))}
      {([1, 2] as const).slice(0, tpl.players).map((n) => (
        <li key={n}><button type="button" onClick={() => { setSel(null); setSlot(n); setTool("photo"); }} aria-pressed={slot === n && tool === "photo"} className={`flex w-full items-center gap-2 rounded-[3px] px-1.5 py-1 text-left ${slot === n && tool === "photo" ? "bg-[#2680eb]/35" : "hover:bg-[#3d3d3d]"}`}>
          <Eye className="size-4 shrink-0 text-[#c4c4c4]" aria-hidden /><img src={thumb(placement(n).key, n)} alt="" className="size-7 shrink-0 rounded-[2px] bg-[#1f1f1f] object-contain" /><span className="truncate">{tpl.players === 2 ? `Player ${n}` : "Player"} (cut-out)</span></button></li>))}
      {FX.map(([k, n]) => (
        <li key={k} className="flex items-center gap-2 rounded-[3px] px-1.5 py-1 hover:bg-[#3d3d3d]">
          <button type="button" aria-label={`${spec.fx[k] > 0 ? "Hide" : "Show"} ${n}`} onClick={() => toggleFx(k)} className="grid size-5 place-items-center text-[#c4c4c4]">{spec.fx[k] > 0 ? <Eye className="size-4" /> : <EyeOff className="size-4 opacity-50" />}</button>
          <button type="button" onClick={() => { setSel(null); setTool("light"); }} className="flex min-w-0 flex-1 items-center gap-2 text-left"><span className="grid size-7 shrink-0 place-items-center rounded-[2px] bg-[#1f1f1f] text-[#9a9a9a]"><Sun className="size-3.5" /></span><span className={`truncate ${spec.fx[k] > 0 ? "" : "text-[#7a7a7a]"}`}>{n}</span></button></li>))}
      <li className="flex items-center gap-2 rounded-[3px] px-1.5 py-1"><Lock className="size-4 shrink-0 text-[#8a8a8a]" aria-hidden /><span className="size-7 shrink-0 rounded-[2px]" style={{ background: `linear-gradient(135deg, ${spec.colors.secondary}, #0a0a0a)` }} /><span className="truncate text-[#a8a8a8]">Background</span></li>
    </ul>
  );

  return (
    <div style={{ colorScheme: "dark" }} className="fixed inset-x-0 top-0 z-[80] flex h-dvh flex-col bg-[#1e1e1e] font-sans text-[#d4d4d4]" role="application" aria-label="Graphics studio">
      <header className="flex h-10 shrink-0 items-center gap-1.5 border-b border-black bg-[#2b2b2b] px-2">
        <Link href="/dashboard/graphics" onClick={leave} className="inline-flex h-8 items-center gap-1 rounded-[3px] px-2 text-[13px] text-[#cfcfcf] hover:bg-[#3a3a3a]" aria-label="Back to all graphics"><ArrowLeft className="size-4" /><span className="hidden sm:inline">Graphics</span></Link>
        <span className="hidden text-[13px] font-semibold text-white xl:inline">Graphics Studio</span>
        <label className="sr-only" htmlFor="gname">Name</label>
        <input id="gname" value={name} maxLength={80} onChange={(e) => { setName(e.target.value); setDirty(true); }} className={`${field} mx-auto min-w-0 max-w-[16rem] text-center`} />
        <button type="button" onClick={undo} disabled={!hist.undo} className={iconBtn} aria-label="Undo" title="Undo (Ctrl+Z)"><Undo2 className="size-4" /></button>
        <button type="button" onClick={redo} disabled={!hist.redo} className={iconBtn} aria-label="Redo" title="Redo (Ctrl+Shift+Z)"><Redo2 className="size-4" /></button>
        <button type="button" onClick={save} disabled={saving} className={btn} aria-label="Save">{saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}<span className="hidden sm:inline">Save</span></button>
        <button type="button" onClick={download} className={btn} aria-label="Download"><Download className="size-4" /><span className="hidden sm:inline">Download</span></button>
        <button type="button" onClick={() => setPostOpen(true)} className={btnBlue} aria-label="Post to website"><Send className="size-4" /><span className="hidden sm:inline">{posted ? "Post again" : "Post to website"}</span></button>
      </header>

      <div className="flex h-9 shrink-0 items-center gap-3 overflow-x-auto border-b border-black bg-[#3c3c3c] px-3 text-[13px]">
        <span className="shrink-0 font-semibold text-white">{toolName}</span>
        <span className="h-4 w-px shrink-0 bg-[#555]" />
        <span className="hidden shrink-0 text-xs text-[#a8a8a8] md:inline">{selEl ? "Drag to move · corner square resizes · round handle turns · Delete removes" : tool === "photo" ? "Upload a photo and the background is removed for you" : "Click anything on the picture to edit it"}</span>
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          <label className="sr-only" htmlFor="docsize">Document size</label>
          <select id="docsize" value={spec.format} onChange={(e) => patch((s) => ({ ...s, format: e.target.value as GraphicSpec["format"] }))} className="h-6 max-w-40 rounded-[3px] border border-[#1a1a1a] !bg-[#1f1f1f] px-1.5 text-xs !text-[#e0e0e0]">{FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label} · {f.w}×{f.h}</option>)}</select>
          <button type="button" onClick={() => setZoom((z) => Math.max(0.25, +(z - 0.25).toFixed(2)))} aria-label="Zoom out" className="grid size-6 place-items-center rounded-[3px] bg-[#4a4a4a] hover:bg-[#555]"><Minus className="size-3.5" /></button>
          <button type="button" onClick={() => setZoom(1)} className="h-6 min-w-14 rounded-[3px] bg-[#4a4a4a] px-2 text-xs tabular-nums hover:bg-[#555]" aria-label="Fit on screen">{pct}%</button>
          <button type="button" onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))} aria-label="Zoom in" className="grid size-6 place-items-center rounded-[3px] bg-[#4a4a4a] hover:bg-[#555]"><Plus className="size-3.5" /></button>
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div role="toolbar" aria-label="Tools" aria-orientation="vertical" className="order-2 flex shrink-0 gap-0.5 overflow-x-auto border-t border-black bg-[#323232] p-1 lg:order-1 lg:w-[68px] lg:flex-col lg:overflow-y-auto lg:overflow-x-visible lg:border-r lg:border-t-0 lg:p-1.5">
          {TOOLS.map(({ id: tid, name: tn, icon: Icon, mobileOnly }) => (
            <button key={tid} type="button" aria-label={tn} aria-pressed={tool === tid} onClick={() => { setTool(tid); if (tid !== "move" && tid !== "elements") setSel(null); }}
              className={`flex w-14 shrink-0 flex-col items-center gap-0.5 rounded-[3px] py-1.5 text-[10px] lg:w-full ${mobileOnly ? "lg:hidden" : ""} ${tool === tid ? "bg-[#2680eb] text-white" : "text-[#c4c4c4] hover:bg-[#444]"}`}><Icon className="size-[18px]" aria-hidden />{tn}</button>))}
        </div>

        <div className="relative order-1 min-h-0 min-w-0 flex-1 lg:order-2">
          <div ref={stage} className="absolute inset-0 overflow-auto bg-[#282828]">
            <div className="grid min-h-full min-w-full place-items-center p-7">
              <div ref={frame} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
                className="relative shrink-0 cursor-move touch-none select-none bg-black shadow-[0_0_0_1px_#000,0_8px_40px_rgba(0,0,0,0.7)]" style={{ width: shownW, height: shownH }}>
                {preview && <img src={preview} alt={`${tpl.name} preview`} draggable={false} className={`block size-full transition-opacity ${rendering ? "opacity-70" : ""}`} />}
                {guides.x && <span aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-[#ff3d9a]" />}
                {guides.y && <span aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-[#ff3d9a]" />}
                {selEl && !selEl.hide && (() => {
                  const wpx = (selEl.w / 1000) * shownW, hpx = Math.max(heightOf(selEl, wpx), 14);
                  return (
                    <span className="pointer-events-none absolute border border-[#4a9eff] shadow-[0_0_0_1px_rgba(0,0,0,0.5)]" style={{ left: `${selEl.x / 10}%`, top: `${selEl.y / 10}%`, width: wpx, height: hpx, transform: `translate(-50%,-50%) rotate(${selEl.rot}deg)` }}>
                      {!selEl.lock && <>
                        <span aria-hidden className="absolute -top-6 left-1/2 h-6 w-px bg-[#4a9eff]" />
                        <span role="presentation" data-handle="rotate" onPointerDown={startHandle("rotate")} className="pointer-events-auto absolute -top-8 left-1/2 size-3.5 -translate-x-1/2 cursor-grab rounded-full border-2 border-[#4a9eff] bg-white" />
                        <span role="presentation" data-handle="resize" onPointerDown={startHandle("resize")} className="pointer-events-auto absolute -bottom-2 -right-2 size-3.5 cursor-nwse-resize border-2 border-[#4a9eff] bg-white" />
                      </>}
                    </span>); })()}
                {(rendering || busy) && <span className="pointer-events-none absolute right-2 top-2 inline-flex items-center gap-1.5 rounded-[3px] bg-black/75 px-2 py-1 text-xs text-white"><Loader2 className="size-3.5 animate-spin" />{busy ?? "Drawing…"}</span>}
              </div>
            </div>
          </div>
          {msg && (
            <p role={msg.kind === "error" ? "alert" : "status"} className={`absolute bottom-3 left-1/2 z-20 flex max-w-[92%] -translate-x-1/2 items-center gap-2 rounded-[3px] border px-3 py-2 text-[13px] shadow-xl ${msg.kind === "error" ? "border-[#7a2a2a] bg-[#3d1f1f] text-[#ffb4b4]" : "border-[#2a5a3a] bg-[#1f3326] text-[#b9f0c8]"}`}>
              {msg.text}<button type="button" onClick={() => setMsg(null)} aria-label="Dismiss" className="grid size-5 place-items-center rounded hover:bg-white/10"><X className="size-3.5" /></button></p>)}
        </div>

        <aside aria-label="Panels" className="order-3 flex max-h-[38dvh] min-h-0 shrink-0 flex-col border-t border-black bg-[#323232] lg:max-h-none lg:w-[21rem] lg:border-l lg:border-t-0">
          <Panel title={`Properties · ${selEl && (tool === "move" || tool === "elements") ? "Selected" : toolName}`} grow>
            {tool === "move" && (selEl ? (
              <ElementPanel el={selEl} onChange={(p) => patchEl(selEl.id, p)} onDelete={() => delEl(selEl.id)} onDuplicate={() => dupEl(selEl.id)} onOrder={(d) => orderEl(selEl.id, d)} onRemoveBg={() => removeBgOfPicture(selEl)} onTouchUp={selEl.kind === "image" && selEl.img ? () => setBrush({ cut: selEl.img, orig: undefined, apply: (key) => patchEl(selEl.id, { img: key }) }) : undefined} busy={!!busy} palette={palette} />
            ) : (
              <div className="grid gap-3 text-[13px] text-[#a8a8a8]">
                <p>Click an element on the picture to edit it, or drag the player to move them.</p>
                <button type="button" onClick={() => setTool("elements")} className={btn}><Shapes className="size-4" />Add text, cards and shapes</button>
                <button type="button" onClick={() => setTool("photo")} className={btn}><Scissors className="size-4" />Cut out a photo</button>
                <ul className="grid gap-1 text-xs"><li>Ctrl+Z undoes, Ctrl+Shift+Z redoes.</li><li>Arrow keys nudge the selected element, Delete removes it.</li><li>A pink line appears when something is centred.</li></ul>
              </div>))}

            {tool === "elements" && (
              <div className="grid gap-3">
                {selEl && (
                  <div role="tablist" aria-label="Elements mode" className="flex gap-1">
                    {([["edit", "Edit selected"], ["add", "Add new"]] as const).map(([t, n]) => <button key={t} role="tab" aria-selected={elTab === t} type="button" onClick={() => setElTab(t)} className={`h-7 flex-1 rounded-[3px] text-xs ${elTab === t ? "bg-[#2680eb] text-white" : "bg-[#4a4a4a] hover:bg-[#555]"}`}>{n}</button>)}
                  </div>)}
                {selEl && elTab === "edit"
                  ? <ElementPanel el={selEl} onChange={(p) => patchEl(selEl.id, p)} onDelete={() => delEl(selEl.id)} onDuplicate={() => dupEl(selEl.id)} onOrder={(d) => orderEl(selEl.id, d)} onRemoveBg={() => removeBgOfPicture(selEl)} onTouchUp={selEl.kind === "image" && selEl.img ? () => setBrush({ cut: selEl.img, orig: undefined, apply: (key) => patchEl(selEl.id, { img: key }) }) : undefined} busy={!!busy} palette={palette} />
                  : <ElementLibrary spec={spec} onAdd={addEl} onPicture={addPicture} busy={!!busy} />}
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
                <Section title="More words">
                  <button type="button" onClick={() => addEl(ELEMENTS.find((e) => e.kind === "text" && e.textStyle === "plain")!)} className={btn}><Type className="size-4" />Add a text box</button>
                  <button type="button" onClick={() => { setTool("elements"); setSel(null); }} className={btn}>Sticker, neon and flip-board lettering…</button>
                </Section>
              </div>)}

            {tool === "photo" && (
              <PhotoPanel place={cur} slot={slot} two={tpl.players === 2} setSlot={setSlot} players={players} busy={!!busy} hasPhoto={true}
                onUpload={upload} onPick={pickPlayer} onRedo={redoCut} onChange={patchPhoto} onTouchUp={() => setBrush({ cut: cur.key, orig: cur.src || undefined, apply: (key) => patchPhoto({ key }) })} onUseSample={() => patch((s) => ({ ...s, [slotKey]: { ...s[slotKey], key: "", src: "" } }))} />)}

            {tool === "background" && (
              <div className="grid gap-3">
                <p className="text-xs text-[#a8a8a8]">Change what is behind everything: the template&apos;s own look, a flat colour, a blend, or your own photo.</p>
                <ul className="grid grid-cols-2 gap-1.5">{([["template", "Template look"], ["solid", "Flat colour"], ["gradient", "Colour blend"], ["photo", "My photo"]] as const).map(([m, n]) => (
                  <li key={m}><button type="button" aria-pressed={spec.bg.mode === m} onClick={() => patch((s) => ({ ...s, bg: { ...s.bg, mode: m } }))} className={`h-8 w-full rounded-[3px] border text-xs ${spec.bg.mode === m ? "border-[#2680eb] bg-[#2680eb]/30 text-white" : "border-[#1a1a1a] bg-[#3c3c3c] hover:bg-[#484848]"}`}>{n}</button></li>))}</ul>
                {(spec.bg.mode === "solid" || spec.bg.mode === "gradient") && <ColorField name={spec.bg.mode === "solid" ? "Colour" : "Top colour"} value={spec.bg.color} palette={palette} onChange={(v) => patch((s) => ({ ...s, bg: { ...s.bg, color: v } }))} />}
                {spec.bg.mode === "gradient" && (<>
                  <ColorField name="Bottom colour" value={spec.bg.color2} palette={palette} onChange={(v) => patch((s) => ({ ...s, bg: { ...s.bg, color2: v } }))} />
                  <Slider name="Direction" value={spec.bg.angle} min={0} max={360} step={5} onChange={(v) => patch((s) => ({ ...s, bg: { ...s.bg, angle: v } }))} fmt={(v) => `${Math.round(v)}°`} /></>)}
                {spec.bg.mode === "photo" && (<>
                  <label className={`${btn} cursor-pointer`}><ImageIcon className="size-4" />{spec.bg.key ? "Change the photo" : "Choose a photo"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void uploadBackdrop(f); }} /></label>
                  <Slider name="Darken the photo" value={spec.bg.dim} min={0} max={0.9} onChange={(v) => patch((s) => ({ ...s, bg: { ...s.bg, dim: v } }))} fmt={(v) => `${Math.round(v * 100)}%`} /></>)}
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
                <ColorField name="Main colour" value={spec.colors.primary} palette={palette} onChange={(v) => patch((s) => ({ ...s, colors: { ...s.colors, primary: v } }))} />
                <ColorField name="Second colour" value={spec.colors.secondary} palette={palette} onChange={(v) => patch((s) => ({ ...s, colors: { ...s.colors, secondary: v } }))} />
                <button type="button" className={btn} onClick={() => patch((s) => ({ ...s, colors: { ...s.colors, primary: club.accent } }))}>Use my club colour</button>
                {club.crestKey && <Check checked={!!spec.crest} onChange={(v) => patch((s) => ({ ...s, crest: v ? club.crestKey : "" }))}>Show my club crest in the corner</Check>}
              </div>)}

            {tool === "size" && (
              <ul className="grid gap-1.5">{FORMATS.map((f) => (
                <li key={f.id}><button type="button" aria-pressed={f.id === spec.format} onClick={() => patch((s) => ({ ...s, format: f.id }))} className={`flex w-full items-center justify-between rounded-[3px] border px-3 py-2 text-left text-[13px] ${f.id === spec.format ? "border-[#2680eb] bg-[#2680eb]/25 text-white" : "border-[#1a1a1a] bg-[#3c3c3c] hover:bg-[#484848]"}`}>
                  <span><span className="block font-semibold">{f.label}</span><span className="block text-[11px] text-[#a0a0a0]">{f.use}</span></span>
                  <span className="text-[11px] tabular-nums text-[#a0a0a0]">{f.w}×{f.h}</span></button></li>))}
                <li className="grid gap-2 border-t border-[#1a1a1a] pt-3"><p className={label}>Download as</p>
                  <div className="flex gap-1">{(["png", "jpg", "webp"] as const).map((t) => <button key={t} type="button" aria-pressed={exp.type === t} onClick={() => setExp((x) => ({ ...x, type: t }))} className={`h-7 flex-1 rounded-[3px] text-xs uppercase ${exp.type === t ? "bg-[#2680eb] text-white" : "bg-[#4a4a4a] hover:bg-[#555]"}`}>{t}</button>)}</div>
                  <div className="flex gap-1">{([1, 2] as const).map((n) => <button key={n} type="button" aria-pressed={exp.scale === n} onClick={() => setExp((x) => ({ ...x, scale: n }))} className={`h-7 flex-1 rounded-[3px] text-xs ${exp.scale === n ? "bg-[#2680eb] text-white" : "bg-[#4a4a4a] hover:bg-[#555]"}`}>{n === 1 ? "Standard" : "Double size (sharper)"}</button>)}</div></li>
                <li><form action={deleteGraphic.bind(null, id)} className="pt-2"><button className="h-8 text-xs text-[#9a9a9a] underline hover:text-[#ff8a8a]">Delete this graphic</button></form></li>
              </ul>)}

            {tool === "layers" && layersList}
          </Panel>

          <Panel title="Layers" hideOnMobile cap>{layersList}</Panel>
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
      {brush && <CutoutEditor cutUrl={`/media/${brush.cut}`} origUrl={brush.orig ? `/media/${brush.orig}` : undefined} onClose={() => setBrush(null)}
        onSave={async (blob) => { const r = await call("/api/graphics/cutout?keep=1", { method: "POST", body: blob }); brush.apply(r.key); setBrush(null); setMsg({ kind: "ok", text: "Touch-ups saved." }); }} />}
    </div>
  );
}
