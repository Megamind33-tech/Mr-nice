"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { ActiveSelection, Canvas, Circle, FabricImage, FabricObject, Gradient, Group, IText, Polygon, Rect, Shadow, Triangle } from "fabric";
import { ArrowDown, ArrowUp, ChevronsDown, ChevronsUp, Copy, Eye, EyeOff, FlipHorizontal, Image as ImageIcon, Lock, Redo2, Trash2, Type, Undo2, Unlock } from "lucide-react";
import { saveStudio } from "@/app/actions/kit";
import { garmentById, GARMENTS, PANEL_LABEL, PANELS, panelShapes, SHEET, type Neck, type PanelId } from "@/lib/kit/garments";
import { patternGroup, PATTERN_PRESETS, recolour } from "@/lib/kit/patterns";
import { cutSheet } from "@/lib/kit/studio-render";
import { KIT_FONTS, loadKitFonts, NAME_FONT, NUMBER_FONT } from "@/lib/kit/fonts";
import { Preview3D, type Preview3DHandle } from "./preview3d";

FabricObject.customProperties = ["uid", "name", "role", "locked"];
// Place shapes by their top-left corner (Fabric 7 defaults to the centre).
FabricObject.ownDefaults.originX = "left"; FabricObject.ownDefaults.originY = "top";
type Obj = FabricObject & { uid?: string; name?: string; role?: string; locked?: boolean };
type Layer = { uid: string; name: string; visible: boolean; locked: boolean };
export type StudioInit = { name: string; garment: string; neck: Neck; trim: string; sheet: object | null };

const FONTS = Object.keys(KIT_FONTS);
const NECK_LABEL: Record<Neck, string> = { crew: "Round neck", vneck: "V-neck", scoop: "Scoop neck" };
const noop = () => () => {};
const uid = () => (crypto.randomUUID?.() ?? String(Math.random())).slice(0, 8);
const btn = "inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-black/15 bg-white px-2.5 text-xs font-semibold text-black/80 hover:border-black/40 disabled:opacity-40";
const icon = "inline-flex size-8 items-center justify-center rounded-md border border-black/15 bg-white text-black/75 hover:border-black/40 disabled:opacity-40";
const label = "mb-1 block text-[11px] font-semibold uppercase tracking-wide text-black/50";
const input = "h-8 w-full min-w-0 rounded-md border border-black/15 bg-white px-2 text-sm";

function lockState(o: Obj, locked: boolean) {
  o.set({ locked, lockMovementX: locked, lockMovementY: locked, lockScalingX: locked, lockScalingY: locked, lockRotation: locked, hasControls: !locked, hoverCursor: locked ? "default" : "move" });
}
/** Which panel an object sits on (by its centre), for "centre on panel". */
function panelOf(o: FabricObject): PanelId {
  const c = o.getCenterPoint();
  return (Object.keys(PANELS) as PanelId[]).find((p) => { const r = PANELS[p]; return c.x >= r.x && c.x <= r.x + r.w && c.y >= r.y && c.y <= r.y + r.h; }) ?? "front";
}
const hexOf = (f: unknown) => (typeof f === "string" && /^#[0-9a-f]{6}$/i.test(f) ? f : typeof f === "string" && /^#[0-9a-f]{3}$/i.test(f) ? `#${[...f.slice(1)].map((c) => c + c).join("")}` : "#000000");

export function Studio({ id, init, crestKey }: { id: string | null; init: StudioInit; crestKey: string | null }) {
  const router = useRouter();
  const wrap = useRef<HTMLDivElement>(null), el = useRef<HTMLCanvasElement>(null), fc = useRef<Canvas | null>(null), preview = useRef<Preview3DHandle>(null);
  // The 3D preview needs a canvas, which only exists in the browser: render it after hydration so the server's HTML matches.
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const [tex] = useState(() => { if (typeof document === "undefined") return null; const c = document.createElement("canvas"); c.width = c.height = 1024; return c; });
  const [name, setName] = useState(init.name);
  const [garmentId, setGarmentId] = useState(init.garment);
  const [neck, setNeck] = useState<Neck>(init.neck);
  const [trim, setTrim] = useState(init.trim);
  const [patternColour, setPatternColour] = useState("#ffffff");
  const [layers, setLayers] = useState<Layer[]>([]);
  const [sel, setSel] = useState<Obj | null>(null);
  const [, setTick] = useState(0);
  const [msg, setMsg] = useState<{ ok?: string; err?: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const garment = useMemo(() => garmentById(garmentId), [garmentId]);
  const meta = useRef({ garment, neck, trim });
  useEffect(() => { meta.current = { garment, neck, trim }; }, [garment, neck, trim]);
  const hist = useRef<{ stack: string[]; at: number; quiet: boolean }>({ stack: [], at: -1, quiet: false });

  /* ------------------------------------------------------------------ texture for the 3D preview */
  const texTimer = useRef<number | null>(null);
  const paintTexture = useCallback(() => {
    if (texTimer.current) return;
    texTimer.current = window.setTimeout(() => {
      texTimer.current = null;
      const c = fc.current; if (!c || !tex) return;
      const src = c.toCanvasElement(tex.width / c.getWidth());
      cutSheet(src, tex, meta.current.garment, meta.current.neck, meta.current.trim);
      preview.current?.refresh();
    }, 90);
  }, [tex]);
  useEffect(() => { paintTexture(); }, [garment, neck, trim, paintTexture]);

  /* ------------------------------------------------------------------------------ history */
  const snapshot = useCallback(() => JSON.stringify(fc.current!.toObject()), []);
  const record = useCallback(() => {
    const h = hist.current; if (h.quiet || !fc.current) return;
    h.stack = h.stack.slice(0, h.at + 1); h.stack.push(snapshot()); if (h.stack.length > 50) h.stack.shift(); h.at = h.stack.length - 1;
    setDirty(true);
  }, [snapshot]);
  const sync = useCallback(() => {
    const c = fc.current; if (!c) return;
    setLayers(c.getObjects().map((o) => o as Obj).reverse().map((o) => ({ uid: o.uid!, name: o.name ?? o.type, visible: o.visible !== false, locked: Boolean(o.locked) })));
    setSel((c.getActiveObject() as Obj) ?? null); setTick((t) => t + 1);
    paintTexture();
  }, [paintTexture]);
  const restore = useCallback(async (json: string) => {
    const c = fc.current!, h = hist.current; h.quiet = true;
    await c.loadFromJSON(JSON.parse(json));
    c.getObjects().forEach((o) => lockState(o as Obj, Boolean((o as Obj).locked)));
    c.discardActiveObject(); c.requestRenderAll(); h.quiet = false; sync();
  }, [sync]);
  const undo = useCallback(() => { const h = hist.current; if (h.at > 0) { h.at--; void restore(h.stack[h.at]); setDirty(true); } }, [restore]);
  const redo = useCallback(() => { const h = hist.current; if (h.at < h.stack.length - 1) { h.at++; void restore(h.stack[h.at]); setDirty(true); } }, [restore]);
  const changed = useCallback((o?: FabricObject) => { const c = fc.current!; if (o) o.setCoords(); c.requestRenderAll(); record(); sync(); }, [record, sync]);

  /* ------------------------------------------------------------------------------ canvas setup */
  useEffect(() => {
    const c = new Canvas(el.current!, { width: 600, height: 600, preserveObjectStacking: true, backgroundColor: "#e9ebe4", selectionColor: "rgba(201,245,59,.15)", selectionBorderColor: "#7aa300" });
    fc.current = c;
    FabricObject.ownDefaults.cornerColor = "#14160f"; FabricObject.ownDefaults.cornerStrokeColor = "#ffffff"; FabricObject.ownDefaults.borderColor = "#7aa300"; FabricObject.ownDefaults.transparentCorners = false; FabricObject.ownDefaults.cornerSize = 11;
    const fit = () => { if (!wrap.current || !fc.current) return; const w = wrap.current.clientWidth; c.setDimensions({ width: w, height: w }); c.setZoom(w / SHEET); c.requestRenderAll(); };
    const ro = new ResizeObserver(fit); ro.observe(wrap.current!); fit();
    const h = hist.current;
    (async () => {
      h.quiet = true;
      await loadKitFonts();
      if (init.sheet) { await c.loadFromJSON(init.sheet); c.getObjects().forEach((o) => lockState(o as Obj, Boolean((o as Obj).locked))); }
      else starter(c);
      c.backgroundColor = "#e9ebe4"; c.requestRenderAll();
      h.quiet = false; h.stack = [JSON.stringify(c.toObject())]; h.at = 0; sync();
    })();
    const onChange = () => { record(); sync(); };
    c.on("object:modified", onChange); c.on("text:changed", onChange);
    c.on("selection:created", () => sync()); c.on("selection:updated", () => sync()); c.on("selection:cleared", () => sync());
    c.on("object:moving", () => paintTexture()); c.on("object:scaling", () => paintTexture()); c.on("object:rotating", () => paintTexture());
    return () => { ro.disconnect(); void c.dispose(); fc.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ------------------------------------------------------------------------------ adding things */
  const add = useCallback((o: Obj, nameIt: string, opts: { select?: boolean; at?: "back" } = {}) => {
    const c = fc.current!; o.uid = uid(); o.name = nameIt;
    if (opts.at === "back") {
      // Patterns stack above the base and earlier patterns, but under text, logos and shapes.
      const objs = c.getObjects(); let at = 0; objs.forEach((x, i) => { if ((x as Obj).role === "base" || x instanceof Group) at = i + 1; });
      c.add(o); c.moveObjectTo(o, at);
    } else c.add(o);
    if (opts.select !== false) c.setActiveObject(o);
    changed(o);
  }, [changed]);
  const centreOn = (o: FabricObject, p: PanelId, v = 0.6) => { const r = PANELS[p]; o.setPositionByOrigin({ x: r.x + r.w / 2, y: r.y + (1 - v) * r.h } as never, "center", "center"); };
  const addText = (text: string, nameIt: string, p: PanelId, v: number, size: number, role?: string) => {
    const font = role === "player-number" ? NUMBER_FONT : NAME_FONT;
    const t = new IText(text, { fontFamily: font, fontSize: size, fontWeight: KIT_FONTS[font], fill: "#ffffff", stroke: "#111111", strokeWidth: size > 200 ? 8 : 3, paintFirst: "stroke", charSpacing: 40, textAlign: "center" }) as Obj;
    if (role) t.role = role;
    centreOn(t, p, v); add(t, nameIt);
  };
  const addShape = (kind: "rect" | "circle" | "triangle" | "star" | "band") => {
    const fill = patternColour;
    const o = (kind === "rect" ? new Rect({ width: 300, height: 220, fill, rx: 12, ry: 12 })
      : kind === "circle" ? new Circle({ radius: 140, fill })
      : kind === "triangle" ? new Triangle({ width: 300, height: 260, fill })
      : kind === "band" ? new Rect({ width: SHEET, height: 120, fill })
      : new Polygon(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 60 : 150, a = (i * Math.PI) / 5 - Math.PI / 2; return { x: r * Math.cos(a), y: r * Math.sin(a) }; }), { fill })) as Obj;
    if (kind === "band") { o.set({ left: 0, top: 560 }); add(o, "Band", { at: "back" }); return; }
    centreOn(o, "front", 0.55); add(o, kind === "rect" ? "Rectangle" : kind[0].toUpperCase() + kind.slice(1));
  };
  const addPattern = (pid: string) => { const g = patternGroup(pid, patternColour) as Obj; add(g, PATTERN_PRESETS[pid].label, { at: "back" }); };
  const addImage = async (src: string, nameIt: string, p: PanelId = "front", v = 0.74, width = 150) => {
    const img = await FabricImage.fromURL(src, { crossOrigin: "anonymous" }) as Obj;
    img.scaleToWidth(width); centreOn(img, p, v);
    if (p === "front") img.set({ left: (img.left ?? 0) + 220 }); // over the heart
    add(img, nameIt);
  };
  const upload = async (f: File) => {
    if (f.size > 6 * 1024 * 1024) { setMsg({ err: "Images must be under 6 MB." }); return; }
    setBusy("Uploading image...");
    try {
      const r = await fetch("/api/images", { method: "POST", body: f });
      const j = await r.json() as { key?: string; error?: string };
      if (!j.key) throw new Error(j.error ?? "Upload failed.");
      await addImage(`/media/${j.key}`, f.name.replace(/\.[a-z]+$/i, "").slice(0, 30) || "Image", "front", 0.55, 360);
    } catch (e) { setMsg({ err: (e as Error).message }); } finally { setBusy(null); }
  };

  /* ------------------------------------------------------------------------------ editing the selection */
  const apply = (patch: Record<string, unknown>) => { const o = sel; if (!o) return; if (o instanceof ActiveSelection) o.getObjects().forEach((x) => x.set(patch)); else o.set(patch); changed(o); };
  const order = (how: "up" | "down" | "top" | "bottom") => {
    const c = fc.current!, o = sel; if (!o) return;
    const base = c.getObjects().findIndex((x) => (x as Obj).role === "base");
    if (how === "up") c.bringObjectForward(o); else if (how === "top") c.bringObjectToFront(o);
    else if (how === "down") { if (c.getObjects().indexOf(o) > base + 1) c.sendObjectBackwards(o); } else c.moveObjectTo(o, base + 1);
    changed(o);
  };
  const remove = useCallback(() => {
    const c = fc.current!, list = c.getActiveObjects().filter((o) => (o as Obj).role !== "base");
    if (!list.length) return; c.discardActiveObject(); list.forEach((o) => c.remove(o)); changed();
  }, [changed]);
  const duplicate = useCallback(async () => {
    const c = fc.current!, o = c.getActiveObject() as Obj | undefined; if (!o || o.role === "base" || o instanceof ActiveSelection) return;
    const k = await o.clone() as Obj; k.set({ left: (o.left ?? 0) + 40, top: (o.top ?? 0) + 40 }); add(k, `${o.name ?? "Layer"} copy`);
  }, [add]);
  const setLayerFlag = (u: string, flag: "visible" | "locked") => {
    const c = fc.current!, o = c.getObjects().find((x) => (x as Obj).uid === u) as Obj | undefined; if (!o) return;
    if (flag === "visible") o.set({ visible: o.visible === false }); else lockState(o, !o.locked);
    if (flag === "visible" && o.visible === false) c.discardActiveObject();
    changed(o);
  };
  const pick = (u: string) => { const c = fc.current!, o = c.getObjects().find((x) => (x as Obj).uid === u); if (o && o.visible !== false) { c.setActiveObject(o); c.requestRenderAll(); sync(); } };

  /* ------------------------------------------------------------------------------ keyboard */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement, c = fc.current;
      if (!c || /INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable) return;
      const o = c.getActiveObject() as (Obj & { isEditing?: boolean }) | undefined;
      if (o?.isEditing) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
      else if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); void duplicate(); }
      else if ((e.key === "Delete" || e.key === "Backspace") && o) { e.preventDefault(); remove(); }
      else if (o && !o.locked && e.key.startsWith("Arrow")) {
        e.preventDefault(); const d = e.shiftKey ? 20 : 2;
        o.set({ left: (o.left ?? 0) + (e.key === "ArrowLeft" ? -d : e.key === "ArrowRight" ? d : 0), top: (o.top ?? 0) + (e.key === "ArrowUp" ? -d : e.key === "ArrowDown" ? d : 0) }); changed(o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, duplicate, remove, changed]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  /* ------------------------------------------------------------------------------ save and export */
  const save = async () => {
    const c = fc.current!; setMsg(null); setBusy("Saving...");
    try {
      c.discardActiveObject(); c.requestRenderAll();
      preview.current?.view("front"); paintTexture();
      await new Promise((r) => setTimeout(r, 250));
      let previewKey: string | null = null;
      const shot = await preview.current?.snapshot();
      if (shot) { const r = await fetch("/api/images", { method: "POST", body: shot }); const j = await r.json() as { key?: string }; previewKey = j.key ?? null; }
      const res = await saveStudio(id, { name, json: snapshot(), garment: garmentId, neck, trim, previewKey });
      if (res.error) { setMsg({ err: res.error }); return; }
      setDirty(false); setMsg({ ok: "Design saved." });
      if (!id && res.id) router.replace(`/dashboard/kit/studio/${res.id}`);
      else router.refresh();
    } catch { setMsg({ err: "Could not save. Check your connection and try again." }); } finally { setBusy(null); }
  };
  const exportFiles = async () => {
    setBusy("Making print files..."); setMsg(null);
    try {
      const { printZip } = await import("@/lib/kit/studio-print");
      const blob = await printZip(JSON.parse(snapshot()), { garment: garmentId, neck, trim }, [{ name: "PLAYER", number: 10, size: "M", quantity: 1 }], (name || "design").replace(/[^a-z0-9]+/gi, "-").toLowerCase(), (d, t) => setBusy(`Making print files... ${d}/${t}`));
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${(name || "design").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-print-proof.zip`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (e) { setMsg({ err: `Could not make the files: ${(e as Error).message}` }); } finally { setBusy(null); }
  };

  /* ------------------------------------------------------------------------------ view */
  const shapes = useMemo(() => panelShapes(garment, neck), [garment, neck]);
  const isText = sel instanceof IText, isGroup = sel instanceof Group && !(sel instanceof ActiveSelection), isBase = sel?.role === "base";
  const fill = sel?.fill, isGrad = fill instanceof Gradient;
  const colour = isGroup ? hexOf((sel as Group).getObjects()[0]?.fill) : isGrad ? hexOf((fill as Gradient<"linear">).colorStops[0]?.color.replace(/rgba?\(([^)]+)\)/, (_, v: string) => "#" + v.split(",").slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join(""))) : hexOf(fill);
  const t = sel as (IText & Obj) | null;

  return (
    <div className="grid gap-4 xl:grid-cols-[15.5rem_minmax(0,1fr)_21rem]">
      {/* Left: garment and tools */}
      <aside className="order-2 grid content-start gap-4 xl:order-1">
        <section className="rounded-lg border border-black/10 bg-white p-3">
          <span className={label}>Garment</span>
          <select aria-label="Garment" value={garmentId} onChange={(e) => { const g = garmentById(e.target.value); setGarmentId(g.id); if (!g.necks.includes(neck)) setNeck(g.neck); setDirty(true); }} className={input}>
            {GARMENTS.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.sports.slice(0, 2).join(", ")})</option>)}
          </select>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className="min-w-0"><span className={label}>Neck</span><select value={neck} onChange={(e) => { setNeck(e.target.value as Neck); setDirty(true); }} className={input}>{garment.necks.map((n) => <option key={n} value={n}>{NECK_LABEL[n]}</option>)}</select></label>
            <label className="min-w-0"><span className={label}>Trim</span><input type="color" value={trim} onChange={(e) => { setTrim(e.target.value); setDirty(true); }} className="h-8 w-full cursor-pointer rounded-md border border-black/15 bg-white p-0.5" /></label>
          </div>
        </section>
        <section className="rounded-lg border border-black/10 bg-white p-3">
          <span className={label}>Add</span>
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" className={btn} onClick={() => addText("TEAM", "Text", "front", 0.5, 120)}><Type className="size-3.5" />Text</button>
            <label className={`${btn} cursor-pointer`}><ImageIcon className="size-3.5" />Logo or image<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} /></label>
            <button type="button" className={btn} onClick={() => addText("PLAYER", "Player name", "back", 0.83, 104, "player-name")}>Player name</button>
            <button type="button" className={btn} onClick={() => addText("10", "Player number", "back", 0.5, 520, "player-number")}>Player number</button>
            {crestKey && <button type="button" className={`${btn} col-span-2`} onClick={() => void addImage(`/media/${crestKey}`, "Club crest")}>Club crest</button>}
            {(["rect", "circle", "triangle", "star", "band"] as const).map((k) => <button key={k} type="button" className={btn} onClick={() => addShape(k)}>{k === "rect" ? "Rectangle" : k[0].toUpperCase() + k.slice(1)}</button>)}
          </div>
        </section>
        <section className="rounded-lg border border-black/10 bg-white p-3">
          <div className="mb-2 flex items-center justify-between"><span className={label}>Patterns</span><label className="flex items-center gap-1.5 text-xs text-black/60">Colour<input type="color" value={patternColour} onChange={(e) => setPatternColour(e.target.value)} className="h-6 w-8 cursor-pointer rounded border border-black/15 p-0" /></label></div>
          <div className="grid grid-cols-2 gap-1.5">{Object.entries(PATTERN_PRESETS).map(([k, p]) => <button key={k} type="button" className={btn} onClick={() => addPattern(k)}>{p.label}</button>)}</div>
          <p className="mt-2 text-[11px] leading-snug text-black/50">Patterns run across front, back and sleeves like a printed kit. Select one to change its colour or move it.</p>
        </section>
      </aside>

      {/* Middle: the design sheet */}
      <section className="order-1 min-w-0 xl:order-2">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <input aria-label="Design name" value={name} maxLength={60} onChange={(e) => { setName(e.target.value); setDirty(true); }} className={`${input} max-w-60 font-semibold`} placeholder="Design name" />
          <button type="button" className={icon} onClick={undo} aria-label="Undo" title="Undo (Ctrl+Z)"><Undo2 className="size-4" /></button>
          <button type="button" className={icon} onClick={redo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)"><Redo2 className="size-4" /></button>
          <span className="ml-auto flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => void exportFiles()} disabled={Boolean(busy)}>Download print proof</button>
            <button type="button" onClick={() => void save()} disabled={Boolean(busy)} className="inline-flex h-8 items-center rounded-md bg-[#14160f] px-3.5 text-sm font-semibold text-white hover:bg-black disabled:opacity-60">{busy === "Saving..." ? "Saving..." : "Save design"}</button>
          </span>
        </div>
        {(msg || busy) && <p role="status" className={`mb-2 rounded-md px-3 py-1.5 text-sm ${msg?.err ? "bg-red-50 text-red-800" : "bg-[#c9f53b]/25"}`}>{busy ?? msg?.err ?? msg?.ok}</p>}
        <div ref={wrap} className="relative w-full overflow-hidden rounded-lg border border-black/10 bg-[#e9ebe4]">
          <canvas ref={el} />
          <svg viewBox={`0 0 ${SHEET} ${SHEET}`} className="pointer-events-none absolute inset-0 size-full" aria-hidden>
            <path d={`M0 0H${SHEET}V${SHEET}H0Z ${shapes.map((s) => s.outline).join(" ")}`} fill="rgba(233,235,228,.72)" fillRule="evenodd" />
            {shapes.map((s) => <path key={s.id} d={s.outline} fill="none" stroke="#14160f" strokeOpacity=".55" strokeWidth="4" strokeDasharray="18 12" />)}
            {(Object.keys(PANELS) as PanelId[]).filter((p) => garment.sleeves !== "none" || !p.startsWith("sleeve")).map((p) => <text key={p} x={PANELS[p].x + 18} y={PANELS[p].y + PANELS[p].h - 18} fontSize="34" fontWeight="700" fill="#14160f" fillOpacity=".55" fontFamily="system-ui">{PANEL_LABEL[p]}</text>)}
            {garment.sleeves === "none" && <text x="512" y="1720" fontSize="40" fill="#14160f" fillOpacity=".4" fontFamily="system-ui">No sleeves on this garment</text>}
          </svg>
        </div>
        <p className="mt-2 text-xs text-black/50">Drag, resize and turn anything. Shaded areas are cut away. Ctrl+Z undo, Ctrl+D duplicate, Delete removes, arrow keys nudge. Player name and number are filled in for each shirt when you order.</p>
      </section>

      {/* Right: 3D, selection, layers */}
      <aside className="order-3 grid content-start gap-4">
        <section className="overflow-hidden rounded-lg border border-black/10 bg-gradient-to-b from-white to-[#e7e9e2]">
          {hydrated && tex && <Preview3D ref={preview} garment={garment} neck={neck} trim={trim} texture={tex} className="aspect-square w-full" />}
        </section>
        <section className="rounded-lg border border-black/10 bg-white p-3">
          <span className={label}>{sel ? (isBase ? "Base colour" : sel instanceof ActiveSelection ? `${sel.getObjects().length} selected` : (sel as Obj).name ?? "Selected") : "Selection"}</span>
          {!sel ? <p className="text-sm text-black/55">Click something on the sheet or in Layers to change it.</p> : <div className="grid gap-2.5">
            {!(sel instanceof ActiveSelection) && !(sel instanceof FabricImage) && <div className="grid grid-cols-[1fr_auto] items-end gap-2">
              <label className="min-w-0"><span className={label}>Colour</span><input type="color" value={colour} onChange={(e) => { if (isGroup) { recolour(sel, e.target.value); changed(sel); } else if (isGrad) { const g = fill as Gradient<"linear">; apply({ fill: new Gradient({ type: "linear", gradientUnits: g.gradientUnits, coords: g.coords, colorStops: [{ offset: 0, color: e.target.value }, ...g.colorStops.slice(1)] }) }); } else apply({ fill: e.target.value }); }} className="h-8 w-full cursor-pointer rounded-md border border-black/15 bg-white p-0.5" /></label>
              {!isGroup && !isText && <label className="flex h-8 items-center gap-1.5 text-xs"><input type="checkbox" checked={isGrad} onChange={(e) => { const w = (sel.width ?? 100), h = (sel.height ?? 100); apply({ fill: e.target.checked ? new Gradient({ type: "linear", gradientUnits: "pixels", coords: { x1: 0, y1: 0, x2: 0, y2: h }, colorStops: [{ offset: 0, color: colour }, { offset: 1, color: "#111111" }] }) : colour }); void w; }} className="accent-black" />Fade</label>}
            </div>}
            {isGrad && <label><span className={label}>Fade to</span><input type="color" value={hexOf((fill as Gradient<"linear">).colorStops[1]?.color)} onChange={(e) => { const g = fill as Gradient<"linear">; apply({ fill: new Gradient({ type: "linear", gradientUnits: g.gradientUnits, coords: g.coords, colorStops: [g.colorStops[0], { offset: 1, color: e.target.value }] }) }); }} className="h-8 w-full cursor-pointer rounded-md border border-black/15 bg-white p-0.5" /></label>}
            {isText && t && <>
              <label><span className={label}>Text</span><input value={t.text} onChange={(e) => apply({ text: e.target.value })} className={input} disabled={Boolean(t.role)} title={t.role ? "Filled in for each player when you order" : undefined} /></label>
              <div className="grid grid-cols-2 gap-2">
                <label className="min-w-0"><span className={label}>Font</span><select value={String(t.fontFamily)} onChange={(e) => apply({ fontFamily: e.target.value, fontWeight: KIT_FONTS[e.target.value] ?? "400" })} className={input}>{FONTS.map((f) => <option key={f} style={{ fontFamily: f }}>{f}</option>)}</select></label>
                <label className="min-w-0"><span className={label}>Size</span><input type="number" min={20} max={900} value={Math.round(t.fontSize ?? 100)} onChange={(e) => apply({ fontSize: Math.max(20, Math.min(900, Number(e.target.value) || 100)) })} className={input} /></label>
                <label className="min-w-0"><span className={label}>Outline</span><input type="color" value={hexOf(t.stroke)} onChange={(e) => apply({ stroke: e.target.value })} className="h-8 w-full cursor-pointer rounded-md border border-black/15 bg-white p-0.5" /></label>
                <label className="min-w-0"><span className={label}>Outline width</span><input type="range" min={0} max={30} value={t.strokeWidth ?? 0} onChange={(e) => apply({ strokeWidth: Number(e.target.value) })} className="w-full accent-black" /></label>
                <label className="min-w-0"><span className={label}>Spacing</span><input type="range" min={-50} max={400} value={t.charSpacing ?? 0} onChange={(e) => apply({ charSpacing: Number(e.target.value) })} className="w-full accent-black" /></label>
                <label className="flex items-end gap-1.5 pb-1 text-xs"><input type="checkbox" checked={Boolean(t.shadow)} onChange={(e) => apply({ shadow: e.target.checked ? new Shadow({ color: "rgba(0,0,0,.45)", blur: 14, offsetX: 6, offsetY: 8 }) : null })} className="accent-black" />Shadow</label>
              </div>
            </>}
            <label><span className={label}>Opacity</span><input type="range" min={5} max={100} value={Math.round((sel.opacity ?? 1) * 100)} onChange={(e) => apply({ opacity: Number(e.target.value) / 100 })} className="w-full accent-black" /></label>
            {!isBase && <div className="flex flex-wrap gap-1.5">
              <button type="button" className={icon} onClick={() => order("top")} aria-label="Bring to front" title="Bring to front"><ChevronsUp className="size-4" /></button>
              <button type="button" className={icon} onClick={() => order("up")} aria-label="Bring forward" title="Bring forward"><ArrowUp className="size-4" /></button>
              <button type="button" className={icon} onClick={() => order("down")} aria-label="Send backward" title="Send backward"><ArrowDown className="size-4" /></button>
              <button type="button" className={icon} onClick={() => order("bottom")} aria-label="Send to back" title="Send to back"><ChevronsDown className="size-4" /></button>
              <button type="button" className={icon} onClick={() => apply({ flipX: !sel.flipX })} aria-label="Mirror" title="Mirror"><FlipHorizontal className="size-4" /></button>
              <button type="button" className={icon} onClick={() => void duplicate()} aria-label="Duplicate" title="Duplicate (Ctrl+D)"><Copy className="size-4" /></button>
              <button type="button" className={icon} onClick={remove} aria-label="Delete" title="Delete"><Trash2 className="size-4" /></button>
              <button type="button" className={btn} onClick={() => { const p = panelOf(sel); const r = PANELS[p]; const c = sel.getCenterPoint(); sel.setPositionByOrigin({ x: r.x + r.w / 2, y: c.y } as never, "center", "center"); changed(sel); }}>Centre on panel</button>
            </div>}
          </div>}
        </section>
        <section className="rounded-lg border border-black/10 bg-white">
          <p className="border-b border-black/10 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-black/50">Layers ({layers.length})</p>
          <ul className="max-h-72 divide-y divide-black/5 overflow-y-auto">{layers.map((l) => (
            <li key={l.uid} className={`flex items-center gap-1 px-2 py-1 text-sm ${(sel as Obj | null)?.uid === l.uid ? "bg-[#c9f53b]/25" : ""}`}>
              <button type="button" onClick={() => setLayerFlag(l.uid, "visible")} className="grid size-7 place-items-center rounded hover:bg-black/5" aria-label={`${l.visible ? "Hide" : "Show"} ${l.name}`}>{l.visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5 text-black/35" />}</button>
              <button type="button" onClick={() => pick(l.uid)} className={`min-w-0 flex-1 truncate text-left ${l.visible ? "" : "text-black/40"}`}>{l.name}</button>
              <button type="button" onClick={() => setLayerFlag(l.uid, "locked")} className="grid size-7 place-items-center rounded hover:bg-black/5" aria-label={`${l.locked ? "Unlock" : "Lock"} ${l.name}`}>{l.locked ? <Lock className="size-3.5" /> : <Unlock className="size-3.5 text-black/30" />}</button>
            </li>))}</ul>
        </section>
      </aside>
    </div>
  );
}

/** A clean start: a base colour, the club name on the chest area left empty, and player name and number on the back. */
function starter(c: Canvas) {
  const base = new Rect({ left: 0, top: 0, width: SHEET, height: SHEET, fill: "#0b6b3a", selectable: true }) as Obj;
  base.uid = uid(); base.name = "Base colour"; base.role = "base"; lockState(base, true); c.add(base);
  const mk = (text: string, nameIt: string, role: string, p: PanelId, v: number, size: number) => {
    const font = role === "player-number" ? NUMBER_FONT : NAME_FONT;
    const t = new IText(text, { fontFamily: font, fontSize: size, fontWeight: KIT_FONTS[font], fill: "#ffffff", stroke: "#111111", strokeWidth: size > 200 ? 8 : 3, paintFirst: "stroke", charSpacing: 40, textAlign: "center" }) as Obj;
    t.uid = uid(); t.name = nameIt; t.role = role;
    const r = PANELS[p]; t.setPositionByOrigin({ x: r.x + r.w / 2, y: r.y + (1 - v) * r.h } as never, "center", "center"); c.add(t);
  };
  mk("PLAYER", "Player name", "player-name", "back", 0.83, 104);
  mk("10", "Player number", "player-number", "back", 0.5, 520);
}
