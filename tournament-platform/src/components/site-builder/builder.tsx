"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, Check as CheckIcon, FileText, Globe, Layers, Loader2, Monitor, Palette, PanelTop, Plus, Redo2, Smartphone, SlidersHorizontal, Tablet, Undo2 } from "lucide-react";
import { MAX_SECTIONS, blankPage, newSection, sectionDef, type Page, type Section, type SectionType, type SiteDoc, type Theme } from "@/lib/site/spec";
import { PRESETS, starterDoc, type StarterId } from "@/lib/site/designs";
import { publishSite, saveDraft, unpublishSite } from "@/app/actions/site-builder";
import { btn, btnBlue } from "../graphics-ui";
import { ChromePanel, Library, Outline, PagesPanel, SectionPanel, ThemePanel } from "./panels";

type Tab = "add" | "layers" | "pages" | "theme" | "chrome" | "edit";
type Dev = "desktop" | "tablet" | "phone";
const WIDTH: Record<Dev, string> = { desktop: "100%", tablet: "820px", phone: "390px" };
const uid = () => Math.random().toString(36).slice(2, 10);
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

/** Undo and redo with typing folded together, so one undo reverts a burst of keystrokes, not one letter. */
function useHistory(initial: SiteDoc) {
  const [h, setH] = useState({ past: [] as SiteDoc[], now: initial, future: [] as SiteDoc[], key: "", at: 0 });
  const set = useCallback((fn: (d: SiteDoc) => SiteDoc, key = "") => setH((s) => {
    const next = fn(s.now); if (next === s.now) return s;
    const t = Date.now(), fold = key && key === s.key && t - s.at < 800;
    return { past: fold ? s.past : [...s.past.slice(-80), s.now], now: next, future: [], key, at: t };
  }), []);
  const undo = useCallback(() => setH((s) => (s.past.length ? { past: s.past.slice(0, -1), now: s.past[s.past.length - 1], future: [s.now, ...s.future], key: "", at: 0 } : s)), []);
  const redo = useCallback(() => setH((s) => (s.future.length ? { past: [...s.past, s.now], now: s.future[0], future: s.future.slice(1), key: "", at: 0 } : s)), []);
  return { doc: h.now, set, undo, redo, canUndo: h.past.length > 0, canRedo: h.future.length > 0 };
}

export function SiteBuilder({ initial, published, clubSlug, clubName, clubAccent }: { initial: SiteDoc; published: SiteDoc | null; clubSlug: string; clubName: string; clubAccent: string }) {
  const { doc, set, undo, redo, canUndo, canRedo } = useHistory(initial);
  const [pageId, setPageId] = useState(initial.pages[0].id);
  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("add");
  const [dev, setDev] = useState<Dev>("desktop");
  const [live, setLive] = useState(published ? JSON.stringify(published) : "");
  const [save, setSave] = useState<"saved" | "saving" | "error">("saved");
  const [msg, setMsg] = useState("");
  const [busy, startBusy] = useTransition();
  const frame = useRef<HTMLIFrameElement>(null), ready = useRef(false), first = useRef(true);

  const page = doc.pages.find((p) => p.id === pageId) ?? doc.pages[0];
  const section = page.sections.find((s) => s.id === sel) ?? null; // a selection that no longer exists (deleted, other page) simply selects nothing
  const json = useMemo(() => JSON.stringify(doc), [doc]);
  const palette = useMemo(() => [clubAccent, doc.theme.accent], [clubAccent, doc.theme.accent]);

  // The preview always mirrors the document.
  const push = useCallback(() => { if (ready.current) frame.current?.contentWindow?.postMessage({ t: "state", doc, pageId: page.id, sel: section?.id ?? null }, window.location.origin); }, [doc, page.id, section?.id]);
  useEffect(push, [push]);

  // Autosave the draft shortly after the last change.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setSave("saving");
    const t = setTimeout(async () => { const r = await saveDraft(JSON.parse(json)); if (r.ok) setSave("saved"); else { setSave("error"); setMsg(r.error); } }, 1400);
    return () => clearTimeout(t);
  }, [json]);
  useEffect(() => { const w = (e: BeforeUnloadEvent) => { if (save !== "saved") e.preventDefault(); }; window.addEventListener("beforeunload", w); return () => window.removeEventListener("beforeunload", w); }, [save]);

  const editPage = useCallback((fn: (p: Page) => Page, key = "") => set((d) => ({ ...d, pages: d.pages.map((p) => (p.id === pageId ? fn(p) : p)) }), key), [set, pageId]);
  const editSection = (id: string, fn: (s: Section) => Section, key = "") => editPage((p) => ({ ...p, sections: p.sections.map((s) => (s.id === id ? fn(s) : s)) }), key);
  const add = useCallback((type: SectionType, at?: number) => {
    if (page.sections.length >= MAX_SECTIONS) return;
    const s = newSection(type); s.id = uid();
    editPage((p) => { const a = [...p.sections]; a.splice(at ?? (sel ? a.findIndex((x) => x.id === sel) + 1 : a.length), 0, s); return { ...p, sections: a }; });
    setSel(s.id); if (window.innerWidth < 1024) setTab("edit");
  }, [editPage, page.sections.length, sel]);
  const addPreset = useCallback((id: string, at?: number) => {
    const pr = PRESETS.find((x) => x.id === id); if (!pr || page.sections.length >= MAX_SECTIONS) return;
    const s = { ...pr.make(), id: uid() };
    editPage((p) => { const a = [...p.sections]; a.splice(at ?? (sel ? a.findIndex((x) => x.id === sel) + 1 : a.length), 0, s); return { ...p, sections: a }; });
    setSel(s.id); if (window.innerWidth < 1024) setTab("edit");
  }, [editPage, page.sections.length, sel]);
  const move = useCallback((id: string, to: number) => editPage((p) => { const from = p.sections.findIndex((s) => s.id === id); if (from < 0) return p; const a = [...p.sections], [it] = a.splice(from, 1); a.splice(to > from ? to - 1 : to, 0, it); return { ...p, sections: a }; }), [editPage]);
  const act = useCallback((id: string, a: "up" | "down" | "dup" | "del" | "hide") => editPage((p) => {
    const i = p.sections.findIndex((s) => s.id === id); if (i < 0) return p; const list = [...p.sections];
    if (a === "up" && i > 0) [list[i - 1], list[i]] = [list[i], list[i - 1]];
    else if (a === "down" && i < list.length - 1) [list[i + 1], list[i]] = [list[i], list[i + 1]];
    else if (a === "dup" && list.length < MAX_SECTIONS) list.splice(i + 1, 0, { ...clone(list[i]), id: uid() });
    else if (a === "del") list.splice(i, 1);
    else if (a === "hide") list[i] = { ...list[i], style: { ...list[i].style, hide: !list[i].style.hide } };
    return { ...p, sections: list };
  }), [editPage]);

  // Messages from the preview.
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      const m = e.data as { t: string; id?: string | null; a?: "up" | "down" | "dup" | "del" | "hide"; prop?: string; value?: string; payload?: { kind: string; type?: SectionType; sid?: string; id?: string }; index?: number; to?: string; which?: "top" | "bottom"; px?: number };
      if (m.t === "ready") { ready.current = true; push(); }
      else if (m.t === "select") { setSel(m.id ?? null); if (m.id && window.innerWidth < 1024) setTab("edit"); }
      else if (m.t === "act" && m.id && m.a) act(m.id, m.a);
      else if (m.t === "edit" && m.id && m.prop) editSection(m.id, (s) => ({ ...s, props: { ...s.props, [m.prop!]: m.value } }), `e${m.id}${m.prop}`);
      else if (m.t === "drop" && m.payload) { if (m.payload.kind === "new" && m.payload.type && sectionDef(m.payload.type)) add(m.payload.type, m.index); else if (m.payload.kind === "preset" && m.payload.id) addPreset(m.payload.id, m.index); else if (m.payload.kind === "move" && m.payload.sid) move(m.payload.sid, m.index ?? 0); }
      else if (m.t === "pad" && m.id && m.which && typeof m.px === "number") editSection(m.id, (s) => ({ ...s, style: { ...s.style, [m.which === "top" ? "padTop" : "padBottom"]: Math.max(0, Math.min(300, Math.round(m.px!))) } }), `pad${m.id}${m.which}`);
      else if (m.t === "goto" && m.to) { const slug = m.to === "/" ? "home" : m.to.startsWith("/p/") ? m.to.slice(3) : ""; const p = doc.pages.find((x) => x.slug === slug); if (p) { setPageId(p.id); setSel(null); } else setMsg("That page is built-in. Open it on your live site."); }
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  });
  useEffect(() => { const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable) return; if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if ((e.key === "Delete" || e.key === "Backspace") && sel) { e.preventDefault(); act(sel, "del"); } }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [undo, redo, act, sel]);

  const dirty = live !== json;
  const publish = () => startBusy(async () => { setMsg(""); const r = await publishSite(JSON.parse(json)); if (r.ok) { setLive(json); setSave("saved"); setMsg("Published. Your site is live."); } else setMsg(r.error); });
  const unpublish = () => { if (!confirm("Take your site down? Fans will see your classic website again. Your design is kept.")) return; startBusy(async () => { const r = await unpublishSite(); if (r.ok) { setLive(""); setMsg("Taken down. Your draft is safe."); } else setMsg(r.error); }); };

  const setTheme = (p: Partial<Theme>) => set((d) => ({ ...d, theme: { ...d.theme, ...p } }), `t${Object.keys(p).join()}`);
  const tabs: [Tab, string, typeof Plus][] = [["add", "Add", Plus], ["layers", "Layers", Layers], ["pages", "Pages", FileText], ["theme", "Design", Palette], ["chrome", "Menu", PanelTop], ["edit", "Edit", SlidersHorizontal]];
  const def = section ? sectionDef(section.type) : null;
  const props = section && def ? (
    <SectionPanel key={section.id} sec={section} def={def} doc={doc} palette={palette}
      onProps={(p) => editSection(section.id, (s) => ({ ...s, props: { ...s.props, ...p } }), `p${section.id}${Object.keys(p)[0]}`)}
      onStyle={(p) => editSection(section.id, (s) => ({ ...s, style: { ...s.style, ...p } }), `s${section.id}${Object.keys(p)[0]}`)} onAct={(a) => act(section.id, a)} />
  ) : <p className="rounded-[3px] bg-[#2b2b2b] p-3 text-[13px] leading-relaxed text-[#b0b0b0]">Click any section on the page to change its words, photos and look. Double-click a heading or paragraph to type straight into it.</p>;

  return (
    <div className="fixed inset-x-0 top-0 z-[80] flex h-dvh flex-col bg-[#1e1e1e] text-[13px] text-[#d4d4d4]">
      <header className="flex h-11 shrink-0 items-center gap-2 border-b border-black bg-[#323232] px-2">
        <Link href="/dashboard/site" className="inline-flex h-8 items-center gap-1.5 rounded px-2 hover:bg-[#444]" aria-label="Back to dashboard"><ArrowLeft className="size-4" /><span className="max-sm:sr-only">Dashboard</span></Link>
        <label className="sr-only" htmlFor="pg">Page</label>
        <select id="pg" value={page.id} onChange={(e) => { setPageId(e.target.value); setSel(null); }} className="h-8 max-w-[9rem] rounded border border-black !bg-[#1f1f1f] px-2 text-[13px] !text-[#e0e0e0]">{doc.pages.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
        <div role="group" aria-label="Preview size" className="ml-1 flex rounded border border-black bg-[#1f1f1f] p-0.5 max-sm:hidden">{([["desktop", Monitor], ["tablet", Tablet], ["phone", Smartphone]] as const).map(([d, I]) => <button key={d} type="button" aria-pressed={dev === d} aria-label={`${d} preview`} title={`${d[0].toUpperCase()}${d.slice(1)}`} onClick={() => setDev(d)} className={`grid h-7 w-8 place-items-center rounded ${dev === d ? "bg-[#2680eb] text-white" : "hover:bg-[#3a3a3a]"}`}><I className="size-4" /></button>)}</div>
        <button type="button" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo" className="grid size-8 place-items-center rounded hover:bg-[#444] disabled:opacity-35"><Undo2 className="size-4" /></button>
        <button type="button" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo" className="grid size-8 place-items-center rounded hover:bg-[#444] disabled:opacity-35"><Redo2 className="size-4" /></button>
        <p role="status" className="ml-1 flex items-center gap-1 text-xs text-[#a8a8a8]">{save === "saving" ? <><Loader2 className="size-3 animate-spin" />Saving</> : save === "error" ? <span className="text-[#ff8a8a]">Not saved</span> : <><CheckIcon className="size-3" />Saved</>}</p>
        <span className="flex-1" />
        {live && <a href={`/clubs/${clubSlug}`} target="_blank" rel="noreferrer" className={`${btn} max-sm:hidden`}><Globe className="size-4" />View live</a>}
        {live && <button type="button" onClick={unpublish} disabled={busy} className={`${btn} max-md:hidden`}>Take down</button>}
        <button type="button" onClick={publish} disabled={busy || (!!live && !dirty)} className={btnBlue}>{busy ? <Loader2 className="size-4 animate-spin" /> : null}{!live ? "Publish site" : dirty ? "Publish changes" : "Published"}</button>
      </header>
      {msg && <p role="status" className="flex items-center justify-between bg-[#1f3a5f] px-3 py-1.5 text-xs"><span>{msg}</span><button type="button" onClick={() => setMsg("")} className="underline">Dismiss</button></p>}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="order-2 flex min-h-0 flex-col border-t border-black bg-[#2b2b2b] max-lg:h-[44dvh] lg:order-1 lg:w-[320px] lg:flex-row lg:border-r lg:border-t-0">
          <nav aria-label="Builder tools" className="flex shrink-0 bg-[#323232] max-lg:overflow-x-auto lg:w-14 lg:flex-col">{tabs.map(([t, l, I]) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={`flex h-12 min-w-14 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] lg:h-14 lg:flex-none ${t === "edit" ? "lg:hidden" : ""} ${tab === t ? "bg-[#2b2b2b] text-white shadow-[inset_2px_0_0_#2680eb] max-lg:shadow-[inset_0_-2px_0_#2680eb]" : "text-[#a8a8a8] hover:text-white"}`}><I className="size-[18px]" aria-hidden />{l}</button>)}</nav>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {tab === "add" && <Library onAdd={(t) => add(t)} onPreset={(id) => addPreset(id)} full={page.sections.length >= MAX_SECTIONS} />}
            {tab === "layers" && <Outline page={page} sel={sel} onSelect={(id) => { setSel(id); if (window.innerWidth < 1024) setTab("edit"); }} onMove={move} onAct={act} />}
            {tab === "pages" && <PagesPanel doc={doc} pageId={page.id} onPage={(id) => { setPageId(id); setSel(null); }}
              onPatchPage={(id, p) => set((d) => ({ ...d, pages: d.pages.map((x) => (x.id === id ? { ...x, ...p } : x)) }), `pg${id}${Object.keys(p)[0]}`)}
              onAdd={(title) => { const base = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "page"; let slug = base, n = 2; while (doc.pages.some((p) => p.slug === slug) || slug === "home") slug = `${base}-${n++}`; const p = blankPage(slug, title); p.id = uid(); set((d) => ({ ...d, pages: [...d.pages, p] })); setPageId(p.id); setSel(null); setTab("add"); }}
              onDelete={(id) => { set((d) => ({ ...d, pages: d.pages.filter((p) => p.id !== id) })); setPageId(doc.pages.find((p) => p.slug === "home")!.id); }}
              onDup={(id) => { const src = doc.pages.find((p) => p.id === id)!; let slug = `${src.slug}-copy`, n = 2; while (doc.pages.some((p) => p.slug === slug)) slug = `${src.slug}-copy-${n++}`; const p: Page = { ...clone(src), id: uid(), slug, title: `${src.title} copy`, sections: src.sections.map((s) => ({ ...clone(s), id: uid() })) }; set((d) => ({ ...d, pages: [...d.pages, p] })); setPageId(p.id); }} />}
            {tab === "theme" && <ThemePanel theme={doc.theme} clubAccent={clubAccent} onChange={setTheme} onStarter={(s: StarterId) => { const n = starterDoc(s, { name: clubName, accent: doc.theme.accent }); set(() => n); setPageId(n.pages[0].id); setSel(null); }} />}
            {tab === "chrome" && <ChromePanel doc={doc} onChange={(p) => set((d) => ({ ...d, ...p }), `c${Object.keys(p)[0]}`)} />}
            {tab === "edit" && props}
          </div>
        </div>
        <main className="order-1 flex min-h-[40dvh] min-w-0 flex-1 justify-center overflow-auto bg-[#3a3a3a] p-0 lg:order-2 lg:p-4">
          <div className="h-full min-h-[40dvh] bg-white shadow-2xl transition-[width] duration-200" style={{ width: WIDTH[dev], maxWidth: "100%" }}>
            <iframe ref={frame} title="Live preview of your website" src="/builder-frame" className="size-full border-0" onLoad={() => { ready.current = true; push(); }} />
          </div>
        </main>
        <aside aria-label="Section settings" className="order-3 hidden min-h-0 w-[320px] overflow-y-auto border-l border-black bg-[#2b2b2b] p-3 lg:block">{props}</aside>
      </div>
    </div>
  );
}
