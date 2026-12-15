"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { SiteShell } from "../club-site/site-shell";
import { SiteSections, type SiteData } from "../club-site/sections";
import type { SiteClub } from "../club-site/types";
import type { SiteDoc } from "@/lib/site/spec";
import { DRAG } from "./protocol";

type Box = { top: number; left: number; width: number; height: number; pt: number; pb: number };
type Act = "up" | "down" | "dup" | "del" | "hide";

/** The live preview. It is the real site renderer in edit mode, inside an iframe so phone and tablet widths behave like a real phone. The editor sends it the document; it sends back clicks, edits and drops. */
export function BuilderFrame({ club, data, initial }: { club: SiteClub; data: SiteData; initial: SiteDoc }) {
  const [doc, setDoc] = useState(initial);
  const [pageId, setPageId] = useState(initial.pages[0].id);
  const [sel, setSel] = useState<string | null>(null);
  const [epoch, setEpoch] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [line, setLine] = useState<{ top: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const editing = useRef<HTMLElement | null>(null);
  const post = useCallback((m: unknown) => window.parent.postMessage(m, window.location.origin), []);

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      const m = e.data as { t?: string; doc?: SiteDoc; pageId?: string; sel?: string | null };
      if (m?.t !== "state" || !m.doc) return;
      if (editing.current) return; // never replace text while the person is typing in it
      setDoc(m.doc); setPageId(m.pageId ?? m.doc.pages[0].id); setSel(m.sel ?? null);
    };
    window.addEventListener("message", on);
    post({ t: "ready" });
    return () => window.removeEventListener("message", on);
  }, [post]);

  const page = doc.pages.find((p) => p.id === pageId) ?? doc.pages[0];
  const measure = useCallback(() => {
    const r = root.current;
    if (!r || !sel) return setBox((o) => (o ? null : o));
    const el = r.querySelector<HTMLElement>(`[data-sid="${sel}"]`);
    if (!el) return setBox((o) => (o ? null : o));
    const a = el.getBoundingClientRect(), b = r.getBoundingClientRect();
    const cs = getComputedStyle(el), nb = { top: a.top - b.top, left: a.left - b.left, width: a.width, height: a.height, pt: parseFloat(cs.paddingTop) || 0, pb: parseFloat(cs.paddingBottom) || 0 };
    setBox((o) => (o && Math.abs(o.top - nb.top) < 0.5 && Math.abs(o.left - nb.left) < 0.5 && Math.abs(o.width - nb.width) < 0.5 && Math.abs(o.height - nb.height) < 0.5 && o.pt === nb.pt && o.pb === nb.pb ? o : nb));
  }, [sel]);
  useLayoutEffect(() => { measure(); });
  useEffect(() => {
    const r = root.current; if (!r) return;
    const ro = new ResizeObserver(measure); ro.observe(r);
    window.addEventListener("resize", measure);
    const t = setTimeout(measure, 400); // images and fonts settle after first paint
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); clearTimeout(t); };
  }, [measure, doc, pageId]);

  const sections = () => [...(root.current?.querySelectorAll<HTMLElement>("[data-sid]") ?? [])];
  const indexAt = (y: number) => { const list = sections(); for (let i = 0; i < list.length; i++) { const r = list[i].getBoundingClientRect(); if (y < r.top + r.height / 2) return i; } return list.length; };
  const lineAt = (i: number) => { const list = sections(), b = root.current!.getBoundingClientRect(); if (!list.length) return 40; if (i >= list.length) return list[list.length - 1].getBoundingClientRect().bottom - b.top; return list[i].getBoundingClientRect().top - b.top; };

  const commit = (el: HTMLElement) => {
    const sid = el.closest<HTMLElement>("[data-sid]")?.dataset.sid, prop = el.dataset.prop;
    const text = el.innerText.replace(/ /g, " ").replace(/\n{3,}/g, "\n\n").replace(/\n+$/g, "");
    el.removeAttribute("contenteditable"); editing.current = null;
    if (sid && prop) post({ t: "edit", id: sid, prop, value: prop === "body" ? text : text.replace(/\n+/g, " ") });
    setEpoch((n) => n + 1); // rebuild the text from the document so React and the browser agree
  };

  const onClick = (e: React.MouseEvent) => {
    const t = e.target as HTMLElement;
    if (editing.current?.contains(t)) return;
    const a = t.closest("a, button, summary, input, textarea, select, label");
    if (a) e.preventDefault();
    const sid = t.closest<HTMLElement>("[data-sid]")?.dataset.sid ?? null;
    setSel(sid); post({ t: "select", id: sid });
    const href = t.closest("a")?.getAttribute("href");
    if (href && sid === null && href.startsWith(`/clubs/${club.slug}`)) post({ t: "goto", to: href.slice(`/clubs/${club.slug}`.length) || "/" });
  };
  const onDouble = (e: React.MouseEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-prop]");
    if (!el || !el.closest("[data-sid]")) return;
    e.preventDefault();
    el.setAttribute("contenteditable", "plaintext-only"); editing.current = el; el.focus();
    const sel2 = window.getSelection(); sel2?.selectAllChildren(el);
    el.addEventListener("blur", () => commit(el), { once: true });
    el.addEventListener("keydown", (k) => { if (k.key === "Escape" || (k.key === "Enter" && el.dataset.prop !== "body")) { k.preventDefault(); el.blur(); } });
  };
  const isOurs = (e: React.DragEvent) => e.dataTransfer.types.includes(DRAG);
  /** Drag the padding handles: the section moves under your hand now, and the editor stores the number when you let go. */
  const dragPad = (which: "top" | "bottom") => (e: React.PointerEvent<HTMLButtonElement>) => {
    const el = root.current?.querySelector<HTMLElement>(`[data-sid="${sel}"]`); if (!el || !sel) return;
    e.preventDefault(); e.stopPropagation();
    const h = e.currentTarget; h.setPointerCapture(e.pointerId);
    const y0 = e.clientY, p0 = parseFloat(getComputedStyle(el)[which === "top" ? "paddingTop" : "paddingBottom"]) || 0;
    const move = (m: PointerEvent) => {
      const v = Math.max(0, Math.min(300, Math.round(p0 + (which === "top" ? m.clientY - y0 : y0 - m.clientY))));
      el.style[which === "top" ? "paddingTop" : "paddingBottom"] = `${v}px`; measure();
      post({ t: "pad", id: sel, which, px: v });
    };
    const up = () => { h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up); };
    h.addEventListener("pointermove", move); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up);
  };
  const act = (a: Act) => sel && post({ t: "act", id: sel, a });

  return (
    <div ref={root} className="relative" onClick={onClick} onDoubleClick={onDouble}
      onDragOver={(e) => { if (!isOurs(e)) return; e.preventDefault(); setLine({ top: lineAt(indexAt(e.clientY)) }); }}
      onDragLeave={(e) => { if (!e.relatedTarget) setLine(null); }}
      onDrop={(e) => { if (!isOurs(e)) return; e.preventDefault(); const i = indexAt(e.clientY); setLine(null); try { post({ t: "drop", payload: JSON.parse(e.dataTransfer.getData(DRAG)), index: i }); } catch { /* not ours */ } }}>
      <style>{`[data-sid]{cursor:pointer}[data-sid]:hover{outline:1px dashed rgba(38,128,235,.9);outline-offset:-1px}[data-prop]:hover{outline:1px dashed rgba(255,79,163,.9);outline-offset:2px}[contenteditable]{outline:2px solid #ff4fa3!important;outline-offset:3px;cursor:text}a,button{cursor:pointer}`}</style>
      <SiteShell club={club} doc={doc} edit>
        <div key={epoch}>
          {page.sections.length ? <SiteSections page={page} club={club} theme={doc.theme} data={data} edit /> : (
            <div className="mx-auto my-24 grid max-w-xl place-items-center gap-2 rounded-xl border-2 border-dashed border-current/30 p-12 text-center opacity-80"><b className="text-xl">This page is empty</b><span>Drag a section here, or click one in the Add tab.</span></div>)}
        </div>
      </SiteShell>
      {box && <div aria-hidden className="pointer-events-none absolute z-40 border-2 border-[#2680eb]" style={{ top: box.top, left: box.left, width: box.width, height: box.height }} />}
      {box && sel && (["top", "bottom"] as const).map((w) => { const v = w === "top" ? box.pt : box.pb, y = w === "top" ? box.top + v : box.top + box.height - v; return (
        <div key={w}>
          <div aria-hidden className="pointer-events-none absolute z-30" style={{ left: box.left, width: box.width, top: w === "top" ? box.top : box.top + box.height - v, height: v, background: "repeating-linear-gradient(45deg, rgba(38,128,235,.22) 0 6px, rgba(38,128,235,.06) 6px 12px)" }} />
          <button type="button" aria-label={`Space ${w === "top" ? "above" : "below"}: ${Math.round(v)} pixels. Drag to change.`} onPointerDown={dragPad(w)} onClick={(e) => e.stopPropagation()} className="absolute z-50 flex h-6 -translate-x-1/2 -translate-y-1/2 cursor-ns-resize touch-none items-center gap-1.5 rounded-full bg-[#2680eb] px-3 text-[11px] font-semibold text-white shadow-lg ring-2 ring-white/70" style={{ left: box.left + box.width / 2, top: y }}>↕ {Math.round(v)}</button>
        </div>); })}
      {box && sel && (
        <div role="toolbar" aria-label="Section tools" className="absolute z-50 flex gap-0.5 rounded-md bg-[#2680eb] p-0.5 text-white shadow-lg" style={{ top: Math.max(4, box.top + 6), left: Math.max(4, box.left + box.width - 164) }}>
          {([["up", "↑", "Move up"], ["down", "↓", "Move down"], ["dup", "⧉", "Duplicate"], ["hide", "◐", "Hide"], ["del", "✕", "Delete"]] as const).map(([a, g, l]) => (
            <button key={a} type="button" title={l} aria-label={l} onClick={(e) => { e.stopPropagation(); act(a); }} className="grid size-7 place-items-center rounded text-sm hover:bg-white/25">{g}</button>))}
        </div>)}
      {line && <div aria-hidden className="pointer-events-none absolute inset-x-0 z-50 h-1 -translate-y-1/2 bg-[#ff4fa3] shadow-[0_0_0_2px_rgba(255,79,163,.35)]" style={{ top: line.top }} />}
    </div>
  );
}
