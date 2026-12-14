"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { ArrowDown, ArrowLeftRight, ArrowUp, CalendarDays, CreditCard, GalleryVerticalEnd, History, LayoutDashboard, MessageSquareQuote, Sparkles, ChevronDown, ChevronUp, Copy, Eye, EyeOff, GripVertical, Handshake, Heart, HelpCircle, Hash, Image as ImageIcon, Images, LayoutGrid, Loader2, Mail, MapPin, Megaphone, Minus, Newspaper, PanelLeft, Plus, Quote, ShoppingBag, Ticket, Timer, Trash2, Trophy, Type, Users, Video, X, ClipboardList, MessagesSquare } from "lucide-react";
import { SECTIONS, FONTS, MAX_PAGES, MAX_SECTIONS, sectionDef, type FieldDef, type Page, type Section, type SectionDef, type SectionType, type SiteDoc, type Theme } from "@/lib/site/spec";
import { PRESETS, STARTERS, presetThumb, type StarterId } from "@/lib/site/designs";
import { STOCK_LIST, photoUrl } from "@/lib/site/stock";
import { Check, ColorField, Section as Group, Slider, btn, btnBlue, field, iconBtn, label } from "../graphics-ui";

export const ICONS: Record<SectionType, typeof Type> = {
  hero: ImageIcon, text: Type, split: PanelLeft, gallery: Images, cards: LayoutGrid, stats: Hash, quote: Quote, faq: HelpCircle, cta: Megaphone, video: Video, contact: MapPin,
  marquee: ArrowLeftRight, bento: LayoutDashboard, timeline: History, tiers: CreditCard, testimonials: MessageSquareQuote, story: GalleryVerticalEnd, features: Sparkles,
  newsletter: Mail, spacer: Minus, news: Newspaper, fixtures: Ticket, results: Trophy, team: Users, roster: Users, bench: ClipboardList, fanwall: MessagesSquare, shop: ShoppingBag, events: CalendarDays, donate: Heart, sponsors: Handshake, countdown: Timer,
};
const BUILT_IN: [string, string][] = [["Home", "/"], ["News", "/news"], ["Events", "/events"], ["Team", "/team"], ["Tickets", "/tickets"], ["Shop", "/shop"], ["Support us", "/support"], ["Match day live", "/live"], ["The Stand", "/members"], ["About the club", "/contact"]];
import { DRAG } from "./protocol";
export { DRAG };

/** Where a link can go: the club's own pages, the built-in pages, or any address. */
export function linkOptions(doc: SiteDoc): [string, string][] {
  return [...BUILT_IN, ...doc.pages.filter((p) => p.slug !== "home").map((p) => [p.title, `/p/${p.slug}`] as [string, string])];
}

export async function uploadImage(file: File): Promise<string> {
  const r = await fetch("/api/images", { method: "POST", body: file });
  const j = (await r.json().catch(() => ({}))) as { key?: string; error?: string };
  if (!r.ok || !j.key) throw new Error(j.error ?? "Upload failed.");
  return j.key;
}

/** Built-in photos to start with: click one to use it. */
function StockGrid({ onPick, current }: { onPick: (k: string) => void; current?: string[] }) {
  return (
    <ul className="grid max-h-56 grid-cols-4 gap-1 overflow-y-auto rounded-[3px] border border-[#1a1a1a] bg-[#1f1f1f] p-1.5" aria-label="Built-in photos">
      {STOCK_LIST.map((p) => <li key={p.id}><button type="button" title={p.label} aria-label={`Use ${p.label}`} aria-pressed={current?.includes(`stock:${p.id}`)} onClick={() => onPick(`stock:${p.id}`)} className="block aspect-square w-full overflow-hidden rounded-[2px] ring-offset-1 ring-offset-[#1f1f1f] hover:ring-2 hover:ring-[#4a9eff] aria-pressed:ring-2 aria-pressed:ring-[#ff4fa3]"><img src={p.url} alt="" loading="lazy" className="size-full object-cover" /></button></li>)}
    </ul>
  );
}
export function ImageField({ value, onChange, name }: { value: string; onChange: (v: string) => void; name: string }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [lib, setLib] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const pick = async (f?: File) => { if (!f) return; setBusy(true); setErr(""); try { onChange(await uploadImage(f)); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); if (input.current) input.current.value = ""; } };
  return (
    <div className="grid gap-1.5"><span className={label}>{name}</span>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => input.current?.click()} className="grid h-16 w-24 shrink-0 place-items-center overflow-hidden rounded-[3px] border border-dashed border-[#666] bg-[#1f1f1f] text-[#999] hover:border-[#4a9eff]" aria-label={`${name}: upload a photo`}>
          {value ? <img src={photoUrl(value)} alt="" className="size-full object-cover" /> : busy ? <Loader2 className="size-5 animate-spin" /> : <ImageIcon className="size-5" />}</button>
        <div className="grid gap-1"><div className="flex gap-1"><button type="button" onClick={() => input.current?.click()} className={btn}>Upload</button><button type="button" aria-expanded={lib} onClick={() => setLib((v) => !v)} className={btn}>Stock</button></div>{value && <button type="button" onClick={() => onChange("")} className="text-left text-xs text-[#9a9a9a] underline">Remove</button>}</div>
      </div>
      {lib && <StockGrid current={[value]} onPick={(k) => { onChange(k); setLib(false); }} />}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={`${name} file`} onChange={(e) => pick(e.target.files?.[0])} />
      {err && <p role="alert" className="text-xs text-[#ff8a8a]">{err}</p>}
    </div>
  );
}
function ImagesField({ value, onChange, name, max }: { value: string[]; onChange: (v: string[]) => void; name: string; max: number }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [lib, setLib] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const add = async (files: FileList | null) => { if (!files?.length) return; setBusy(true); setErr(""); const keys: string[] = []; try { for (const f of [...files].slice(0, max - value.length)) keys.push(await uploadImage(f)); } catch (e) { setErr((e as Error).message); } finally { onChange([...value, ...keys]); setBusy(false); if (input.current) input.current.value = ""; } };
  return (
    <div className="grid gap-1.5"><span className={label}>{name} ({value.length}/{max})</span>
      <ul className="grid grid-cols-4 gap-1.5">{value.map((k, i) => <li key={k + i} className="group relative aspect-square overflow-hidden rounded-[3px] bg-[#1f1f1f]"><img src={photoUrl(k)} alt="" className="size-full object-cover" />
        <button type="button" aria-label="Remove photo" onClick={() => onChange(value.filter((_, j) => j !== i))} className="absolute right-0.5 top-0.5 grid size-5 place-items-center rounded bg-black/70 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100"><X className="size-3" /></button></li>)}
        {value.length < max && <li><button type="button" onClick={() => input.current?.click()} disabled={busy} className="grid aspect-square w-full place-items-center rounded-[3px] border border-dashed border-[#666] text-[#999] hover:border-[#4a9eff]" aria-label="Upload photos">{busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}</button></li>}</ul>
      <button type="button" aria-expanded={lib} onClick={() => setLib((v) => !v)} className={btn}>{lib ? "Hide stock photos" : "Add from stock photos"}</button>
      {lib && value.length < max && <StockGrid onPick={(k) => onChange([...value, k].slice(0, max))} />}
      <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={`${name} files`} onChange={(e) => add(e.target.files)} />
      {err && <p role="alert" className="text-xs text-[#ff8a8a]">{err}</p>}
    </div>
  );
}

export function LinkField({ doc, value, onChange, name }: { doc: SiteDoc; value: string; onChange: (v: string) => void; name: string }) {
  const opts = linkOptions(doc), known = opts.some(([, v]) => v === value);
  const [custom, setCustom] = useState(!!value && !known);
  return (
    <div className="grid gap-1"><span className={label}>{name}</span>
      <select aria-label={name} value={custom ? "__custom" : value} onChange={(e) => { if (e.target.value === "__custom") { setCustom(true); } else { setCustom(false); onChange(e.target.value); } }} className={field}>
        <option value="">Nowhere</option>{opts.map(([l, v]) => <option key={v} value={v}>{l}</option>)}<option value="__custom">Another address…</option></select>
      {custom && <input aria-label={`${name} address`} value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://… or /news" className={field} />}
    </div>
  );
}

function Input({ f, v, onChange, doc, palette }: { f: FieldDef; v: unknown; onChange: (v: unknown) => void; doc: SiteDoc; palette: string[] }) {
  const str = typeof v === "string" ? v : "";
  switch (f.kind) {
    case "text": return <label className="grid gap-1"><span className={label}>{f.label}</span><input value={str} maxLength={f.maxLen} onChange={(e) => onChange(e.target.value)} className={field} /></label>;
    case "area": return <label className="grid gap-1"><span className={label}>{f.label}</span><textarea value={str} maxLength={f.maxLen} rows={4} onChange={(e) => onChange(e.target.value)} className="rounded-[3px] border border-[#1a1a1a] !bg-[#1f1f1f] p-2 text-[13px] !text-[#e0e0e0] focus-visible:outline-1 focus-visible:outline-[#4a9eff]" />{f.hint && <span className="text-[11px] text-[#8a8a8a]">{f.hint}</span>}</label>;
    case "video": return <label className="grid gap-1"><span className={label}>{f.label}</span><input value={str} maxLength={400} placeholder="https://youtube.com/watch?v=…" onChange={(e) => onChange(e.target.value)} className={field} />{f.hint && <span className="text-[11px] text-[#8a8a8a]">{f.hint}</span>}</label>;
    case "image": return <ImageField name={f.label} value={str} onChange={onChange} />;
    case "images": return <ImagesField name={f.label} value={Array.isArray(v) ? (v as string[]) : []} onChange={onChange} max={f.maxItems ?? 24} />;
    case "link": return <LinkField doc={doc} name={f.label} value={str} onChange={onChange} />;
    case "number": return <Slider name={f.label} value={typeof v === "number" ? v : f.min ?? 0} min={f.min ?? 0} max={f.max ?? 100} step={f.step ?? 1} onChange={onChange} fmt={(x) => (f.step && f.step < 1 ? x.toFixed(2) : String(Math.round(x)))} />;
    case "bool": return <Check checked={v === true} onChange={onChange}>{f.label}</Check>;
    case "color": return <ColorField name={f.label} value={str || "#000000"} onChange={onChange} palette={palette} />;
    case "select": return (
      <div className="grid gap-1"><span className={label}>{f.label}</span><div role="group" aria-label={f.label} className="flex flex-wrap gap-1">{(f.options ?? []).map(([val, l]) => <button key={val} type="button" aria-pressed={str === val} onClick={() => onChange(val)} className={`h-7 flex-1 rounded-[3px] border px-2 text-xs ${str === val ? "border-[#2680eb] bg-[#2680eb]/30 text-white" : "border-[#1a1a1a] bg-[#3c3c3c] hover:bg-[#484848]"}`}>{l}</button>)}</div></div>);
    case "items": {
      const list = (Array.isArray(v) ? v : []) as Record<string, unknown>[], max = f.maxItems ?? 8;
      const set = (i: number, key: string, val: unknown) => onChange(list.map((it, j) => (j === i ? { ...it, [key]: val } : it)));
      const blank = Object.fromEntries((f.items ?? []).map((s) => [s.key, s.kind === "images" ? [] : ""]));
      return (
        <div className="grid gap-2"><span className={label}>{f.label}</span>
          {list.map((it, i) => (
            <details key={i} className="rounded-[3px] border border-[#1a1a1a] bg-[#2b2b2b]" open={list.length <= 3}>
              <summary className="flex cursor-pointer items-center justify-between gap-2 px-2.5 py-1.5 text-[13px]"><span className="truncate">{f.itemLabel ?? "Item"} {i + 1}: {String(it.title ?? it.value ?? it.q ?? "").slice(0, 24)}</span>
                <span className="flex gap-1"><button type="button" aria-label="Move up" disabled={i === 0} onClick={(e) => { e.preventDefault(); const a = [...list]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; onChange(a); }} className={iconBtn}><ChevronUp className="size-3.5" /></button>
                  <button type="button" aria-label="Move down" disabled={i === list.length - 1} onClick={(e) => { e.preventDefault(); const a = [...list]; [a[i + 1], a[i]] = [a[i], a[i + 1]]; onChange(a); }} className={iconBtn}><ChevronDown className="size-3.5" /></button>
                  <button type="button" aria-label="Remove" onClick={(e) => { e.preventDefault(); onChange(list.filter((_, j) => j !== i)); }} className={`${iconBtn} hover:!bg-[#7a2a2a]`}><Trash2 className="size-3.5" /></button></span></summary>
              <div className="grid gap-2.5 border-t border-[#1a1a1a] p-2.5">{(f.items ?? []).map((sub) => <Input key={sub.key} f={sub} v={it[sub.key]} doc={doc} palette={palette} onChange={(val) => set(i, sub.key, val)} />)}</div>
            </details>))}
          {list.length < max && <button type="button" onClick={() => onChange([...list, blank])} className={btn}><Plus className="size-4" />Add {(f.itemLabel ?? "item").toLowerCase()}</button>}
        </div>);
    }
  }
}

const BG: [Section["style"]["bg"], string][] = [["default", "Site"], ["alt", "Soft"], ["accent", "Club colour"], ["dark", "Dark"], ["light", "Light"], ["custom", "Custom"]];
const PAD_PX = { s: 40, m: 64, l: 96, xl: 128 } as const;
const Seg = <T extends string>({ name, value, opts, onChange }: { name: string; value: T; opts: readonly (readonly [T, string])[]; onChange: (v: T) => void }) => (
  <div className="grid gap-1"><span className={label}>{name}</span><div role="group" aria-label={name} className="flex flex-wrap gap-1">{opts.map(([v, l]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={`h-7 min-w-12 flex-1 rounded-[3px] border px-1.5 text-xs ${value === v ? "border-[#2680eb] bg-[#2680eb]/30 text-white" : "border-[#1a1a1a] bg-[#3c3c3c] hover:bg-[#484848]"}`}>{l}</button>)}</div></div>
);
type St = Section["style"];
/** Everything about how a section looks and moves: background, space, layout, motion, who sees it. */
function LookPanel({ st, onStyle, palette }: { st: St; onStyle: (p: Partial<St>) => void; palette: string[] }) {
  const px = (v: number) => (v >= 0 ? v : PAD_PX[st.pad]);
  return (
    <div className="grid gap-4">
      <Group title="Background">
        <ul className="grid grid-cols-3 gap-1">{BG.map(([v, l]) => <li key={v}><button type="button" aria-pressed={st.bg === v} onClick={() => onStyle({ bg: v })} className={`h-7 w-full rounded-[3px] border text-xs ${st.bg === v ? "border-[#2680eb] bg-[#2680eb]/30 text-white" : "border-[#1a1a1a] bg-[#3c3c3c] hover:bg-[#484848]"}`}>{l}</button></li>)}</ul>
        {st.bg === "custom" && <ColorField name="Background colour" value={st.color} palette={palette} onChange={(v) => onStyle({ color: v })} />}
        <ImageField name="Background photo" value={st.bgImage} onChange={(v) => onStyle({ bgImage: v })} />
        {st.bgImage && <><Slider name="Darken the photo" value={st.bgOverlay} min={0} max={0.95} step={0.05} onChange={(v) => onStyle({ bgOverlay: v })} fmt={(v) => `${Math.round(v * 100)}%`} />
          <Slider name="Drift as you scroll" value={st.parallax} min={0} max={0.6} step={0.05} onChange={(v) => onStyle({ parallax: v })} fmt={(v) => (v ? `${Math.round(v * 100)}%` : "Still")} /></>}
        <Seg name="Gradient" value={st.grad} opts={[["none", "None"], ["linear", "Linear"], ["radial", "Spot"], ["mesh", "Mesh"]]} onChange={(v) => onStyle({ grad: v })} />
        {st.grad !== "none" && <>
          <ColorField name="Colour 1" value={st.g1 || palette[0] || "#c9f53b"} palette={palette} onChange={(v) => onStyle({ g1: v })} />
          <ColorField name="Colour 2" value={st.g2 || "#7c3aed"} palette={palette} onChange={(v) => onStyle({ g2: v })} />
          {(st.g1 || st.g2) && <button type="button" className={btn} onClick={() => onStyle({ g1: "", g2: "" })}>Use the site&apos;s colours</button>}
          {st.grad === "linear" && <Slider name="Angle" value={st.gAngle} min={0} max={360} step={5} onChange={(v) => onStyle({ gAngle: v })} fmt={(v) => `${v}°`} />}</>}
        <Check checked={st.glow} onChange={(v) => onStyle({ glow: v })}>Soft colour glow</Check>
        <Check checked={st.grain} onChange={(v) => onStyle({ grain: v })}>Film grain</Check>
      </Group>
      <Group title="Space">
        <Seg name="Space above and below" value={st.pad} opts={[["s", "Small"], ["m", "Medium"], ["l", "Large"], ["xl", "Huge"]]} onChange={(v) => onStyle({ pad: v, padTop: -1, padBottom: -1 })} />
        <Slider name="Above (px)" value={px(st.padTop)} min={0} max={300} step={4} onChange={(v) => onStyle({ padTop: v })} fmt={(v) => `${v}${st.padTop < 0 ? " auto" : ""}`} />
        <Slider name="Below (px)" value={px(st.padBottom)} min={0} max={300} step={4} onChange={(v) => onStyle({ padBottom: v })} fmt={(v) => `${v}${st.padBottom < 0 ? " auto" : ""}`} />
        <p className="text-[11px] text-[#8a8a8a]">Tip: drag the blue handles at the top and bottom of the section on the page.</p>
        <Slider name="Minimum height" value={st.minH} min={0} max={100} step={5} onChange={(v) => onStyle({ minH: v })} fmt={(v) => (v ? `${v}% of screen` : "Fit content")} />
      </Group>
      <Group title="Layout">
        <Seg name="Content width" value={st.width} opts={[["narrow", "Narrow"], ["normal", "Normal"], ["wide", "Wide"], ["full", "Edge to edge"]]} onChange={(v) => onStyle({ width: v })} />
        <Seg name="Text alignment" value={st.align} opts={[["left", "Left"], ["center", "Centre"], ["right", "Right"]]} onChange={(v) => onStyle({ align: v })} />
        <Slider name="Heading size" value={st.scale} min={0.6} max={1.8} step={0.05} onChange={(v) => onStyle({ scale: v })} fmt={(v) => `${Math.round(v * 100)}%`} />
        <Seg name="Edge shape" value={st.shape} opts={[["none", "Straight"], ["slant", "Slant"], ["curve", "Curve down"], ["arc", "Curve up"]]} onChange={(v) => onStyle({ shape: v })} />
      </Group>
      <Group title="Motion">
        <Seg name="When it scrolls into view" value={st.anim} opts={[["none", "None"], ["fade", "Fade"], ["rise", "Rise"], ["left", "From left"], ["right", "From right"], ["zoom", "Zoom"], ["blur", "Focus"]]} onChange={(v) => onStyle({ anim: v })} />
        <Check checked={st.stagger} onChange={(v) => onStyle({ stagger: v })}>One after another (cards, tiles, rows)</Check>
        <p className="text-[11px] text-[#8a8a8a]">Motion plays on your live site. The editor keeps things still so you can work.</p>
      </Group>
      <Group title="Who sees it">
        <Seg name="Show on" value={st.show} opts={[["all", "Everyone"], ["desktop", "Computers"], ["mobile", "Phones"]]} onChange={(v) => onStyle({ show: v })} />
        <Check checked={st.hide} onChange={(v) => onStyle({ hide: v })}>Hide this section on the live site</Check>
        <label className="grid gap-1"><span className={label}>Link name (for #links)</span><input value={st.anchor} maxLength={30} onChange={(e) => onStyle({ anchor: e.target.value })} placeholder="tickets" className={field} /></label>
      </Group>
    </div>
  );
}

/** Everything about the selected section: its content (from the catalogue) and its look. */
export function SectionPanel({ sec, def, doc, onProps, onStyle, onAct, palette }: {
  sec: Section; def: SectionDef; doc: SiteDoc; palette: string[]; onProps: (p: Record<string, unknown>) => void; onStyle: (p: Partial<Section["style"]>) => void; onAct: (a: "up" | "down" | "dup" | "del") => void;
}) {
  const [tab, setTab] = useState<"content" | "style">("content");
  const Ico = ICONS[sec.type];
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-2"><p className="flex items-center gap-2 text-[13px] font-semibold text-white"><Ico className="size-4" aria-hidden />{def.label}</p>
        <span className="flex gap-1"><button type="button" aria-label="Move section up" title="Move up" onClick={() => onAct("up")} className={iconBtn}><ArrowUp className="size-4" /></button><button type="button" aria-label="Move section down" title="Move down" onClick={() => onAct("down")} className={iconBtn}><ArrowDown className="size-4" /></button>
          <button type="button" aria-label="Duplicate section" title="Duplicate" onClick={() => onAct("dup")} className={iconBtn}><Copy className="size-4" /></button><button type="button" aria-label="Delete section" title="Delete" onClick={() => onAct("del")} className={`${iconBtn} hover:!bg-[#7a2a2a]`}><Trash2 className="size-4" /></button></span></div>
      <div role="tablist" aria-label="Section settings" className="flex gap-1">{(["content", "style"] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => setTab(t)} className={`h-7 flex-1 rounded-[3px] text-xs capitalize ${tab === t ? "bg-[#2680eb] text-white" : "bg-[#4a4a4a] hover:bg-[#555]"}`}>{t === "content" ? "Content" : "Design"}</button>)}</div>
      {tab === "content" ? (
        <div className="grid gap-3.5">{def.data && <p className="rounded-[3px] bg-[#2b2b2b] p-2.5 text-xs text-[#b0b0b0]">This section fills itself from your club: {def.blurb.toLowerCase()}</p>}
          {def.fields.map((f) => <Input key={f.key} f={f} v={sec.props[f.key]} doc={doc} palette={palette} onChange={(v) => onProps({ [f.key]: v })} />)}
          <p className="text-[11px] text-[#8a8a8a]">Tip: double-click a heading or paragraph on the page to type straight into it.</p></div>
      ) : <LookPanel st={sec.style} onStyle={onStyle} palette={palette} />}
    </div>
  );
}

/** The section library: click to add, or drag onto the page. */
export function Library({ onAdd, onPreset, full }: { onAdd: (t: SectionType) => void; onPreset: (id: string) => void; full: boolean }) {
  const [q, setQ] = useState("");
  const groups = ["Start", "Showcase", "Content", "Club data", "Action"] as const;
  const presets = PRESETS.filter((p) => !q || `${p.name} ${p.blurb}`.toLowerCase().includes(q.toLowerCase()));
  const match = (d: SectionDef) => !q || `${d.label} ${d.blurb}`.toLowerCase().includes(q.toLowerCase());
  return (
    <div className="grid gap-4">
      <label className="grid gap-1"><span className="sr-only">Search sections</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: news, gallery, tickets…" className={field} /></label>
      {full && <p role="status" className="rounded-[3px] bg-[#5a3b1f] p-2 text-xs">This page has the most sections it can hold ({MAX_SECTIONS}).</p>}
      {(["Heroes", "Banners", "Showcase", "Club data", "Calls to action"] as const).map((g) => { const list = presets.filter((p) => (p.group ?? "Showcase") === g); if (!list.length) return null; return (
        <Group key={g} title={g === "Club data" ? "Ready-made: fills from your club" : `Ready-made: ${g}`}>
          <ul className="grid grid-cols-2 gap-2">{list.map((p) => (
            <li key={p.id}><button type="button" draggable disabled={full} onDragStart={(e) => { e.dataTransfer.setData(DRAG, JSON.stringify({ kind: "preset", id: p.id })); e.dataTransfer.effectAllowed = "copy"; }} onClick={() => onPreset(p.id)} title={p.blurb} aria-label={`Add ${p.name}`}
              className="group block w-full cursor-grab overflow-hidden rounded-[3px] border border-[#1a1a1a] bg-[#2b2b2b] text-left hover:border-[#4a9eff] disabled:opacity-50 active:cursor-grabbing">
              <span className="block aspect-[16/9] overflow-hidden" style={{ background: p.swatch[0] }}><img src={presetThumb(p.id)} alt="" loading="lazy" draggable={false} className="size-full object-cover object-top transition duration-300 group-hover:scale-[1.04]" /></span>
              <span className="block truncate px-1.5 py-1 text-[11px] font-semibold text-[#e0e0e0]">{p.name}</span></button></li>))}</ul>
        </Group>); })}
      {groups.map((g) => { const list = SECTIONS.filter((d) => d.group === g && match(d)); if (!list.length) return null; return (
        <Group key={g} title={g === "Club data" ? "From your club (fills itself)" : g}>
          <ul className="grid grid-cols-2 gap-1.5">{list.map((d) => { const I = ICONS[d.type]; return (
            <li key={d.type}><button type="button" draggable disabled={full} onDragStart={(e) => { e.dataTransfer.setData(DRAG, JSON.stringify({ kind: "new", type: d.type })); e.dataTransfer.effectAllowed = "copy"; }} onClick={() => onAdd(d.type)} title={d.blurb} aria-label={`Add ${d.label}`}
              className="flex h-[4.25rem] w-full cursor-grab flex-col items-center justify-center gap-1 rounded-[3px] border border-[#1a1a1a] bg-[#3c3c3c] px-1 text-center text-[11px] hover:border-[#4a9eff] hover:bg-[#444] disabled:opacity-50 active:cursor-grabbing"><I className="size-5 text-[#9fc4ff]" aria-hidden />{d.label}</button></li>); })}</ul>
        </Group>); })}
    </div>
  );
}

/** The page's sections as a list: select, drag to reorder, hide, delete. */
export function Outline({ page, sel, onSelect, onMove, onAct }: { page: Page; sel: string | null; onSelect: (id: string) => void; onMove: (id: string, to: number) => void; onAct: (id: string, a: "up" | "down" | "dup" | "del" | "hide") => void }) {
  const [over, setOver] = useState<number | null>(null);
  if (!page.sections.length) return <p className="text-[13px] text-[#a8a8a8]">This page is empty. Add a section from the Add tab.</p>;
  return (
    <ol className="grid gap-1" onDragLeave={() => setOver(null)}>{page.sections.map((s, i) => { const d = sectionDef(s.type)!, I = ICONS[s.type]; return (
      <li key={s.id} draggable onDragStart={(e) => { e.dataTransfer.setData(DRAG, JSON.stringify({ kind: "move", sid: s.id })); e.dataTransfer.effectAllowed = "move"; }}
        onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG)) { e.preventDefault(); setOver(i); } }}
        onDrop={(e) => { e.preventDefault(); setOver(null); try { const p = JSON.parse(e.dataTransfer.getData(DRAG)); if (p.kind === "move") onMove(p.sid, i); } catch { /* not ours */ } }}
        className={`group flex items-center gap-1.5 rounded-[3px] border px-1.5 py-1 text-[13px] ${sel === s.id ? "border-[#2680eb] bg-[#2680eb]/25" : "border-[#1a1a1a] bg-[#3a3a3a] hover:bg-[#444]"} ${over === i ? "outline outline-2 outline-[#ff4fa3]" : ""}`}>
        <GripVertical className="size-4 shrink-0 cursor-grab text-[#8a8a8a]" aria-hidden />
        <button type="button" onClick={() => onSelect(s.id)} aria-pressed={sel === s.id} className="flex min-w-0 flex-1 items-center gap-2 text-left"><I className="size-4 shrink-0 text-[#9fc4ff]" aria-hidden /><span className="truncate">{String(s.props.title || s.props.kicker || "") || d.label}<span className="ml-1.5 text-[11px] text-[#8a8a8a]">{d.label}</span></span></button>
        <button type="button" aria-label={s.style.hide ? `Show ${d.label}` : `Hide ${d.label}`} onClick={() => onAct(s.id, "hide")} className="grid size-6 place-items-center rounded text-[#b8b8b8] hover:bg-[#555]">{s.style.hide ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</button>
        <button type="button" aria-label={`Delete ${d.label}`} onClick={() => onAct(s.id, "del")} className="grid size-6 place-items-center rounded text-[#b8b8b8] hover:bg-[#7a2a2a]"><Trash2 className="size-3.5" /></button>
      </li>); })}</ol>
  );
}

const slugify = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
export function PagesPanel({ doc, pageId, onPage, onPatchPage, onAdd, onDelete, onDup }: { doc: SiteDoc; pageId: string; onPage: (id: string) => void; onPatchPage: (id: string, p: Partial<Page>) => void; onAdd: (title: string) => void; onDelete: (id: string) => void; onDup: (id: string) => void }) {
  const [title, setTitle] = useState("");
  const cur = doc.pages.find((p) => p.id === pageId)!;
  return (
    <div className="grid gap-4">
      <ul className="grid gap-1">{doc.pages.map((p) => <li key={p.id}><button type="button" aria-pressed={p.id === pageId} onClick={() => onPage(p.id)} className={`flex h-8 w-full items-center justify-between rounded-[3px] border px-2.5 text-[13px] ${p.id === pageId ? "border-[#2680eb] bg-[#2680eb]/25 text-white" : "border-[#1a1a1a] bg-[#3a3a3a] hover:bg-[#444]"}`}><span className="truncate">{p.title}</span><span className="text-[11px] text-[#8a8a8a]">{p.slug === "home" ? "Home" : `/p/${p.slug}`}</span></button></li>)}</ul>
      {doc.pages.length < MAX_PAGES && <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); if (title.trim()) { onAdd(title.trim()); setTitle(""); } }}><label className="sr-only" htmlFor="newpage">New page name</label><input id="newpage" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New page: About, Academy…" className={field} /><button className={btnBlue} disabled={!title.trim()}>Add</button></form>}
      <Group title={`Page settings: ${cur.title}`}>
        <label className="grid gap-1"><span className={label}>Page name</span><input value={cur.title} maxLength={60} onChange={(e) => onPatchPage(cur.id, { title: e.target.value })} className={field} /></label>
        {cur.slug !== "home" && <label className="grid gap-1"><span className={label}>Address</span><input value={cur.slug} maxLength={40} onChange={(e) => onPatchPage(cur.id, { slug: slugify(e.target.value) || "page" })} className={`${field} font-mono`} /><span className="text-[11px] text-[#8a8a8a]">…/p/{cur.slug}</span></label>}
        <label className="grid gap-1"><span className={label}>Search result title</span><input value={cur.seoTitle} maxLength={70} onChange={(e) => onPatchPage(cur.id, { seoTitle: e.target.value })} className={field} placeholder={cur.title} /></label>
        <label className="grid gap-1"><span className={label}>Search result description</span><textarea value={cur.seoDescription} maxLength={170} rows={3} onChange={(e) => onPatchPage(cur.id, { seoDescription: e.target.value })} className="rounded-[3px] border border-[#1a1a1a] !bg-[#1f1f1f] p-2 text-[13px] !text-[#e0e0e0]" /></label>
        <div className="flex gap-1.5"><button type="button" onClick={() => onDup(cur.id)} disabled={doc.pages.length >= MAX_PAGES} className={`${btn} flex-1`}><Copy className="size-4" />Duplicate</button>{cur.slug !== "home" && <button type="button" onClick={() => { if (confirm(`Delete the page "${cur.title}"?`)) onDelete(cur.id); }} className={`${btn} flex-1 hover:!bg-[#7a2a2a]`}><Trash2 className="size-4" />Delete</button>}</div>
      </Group>
    </div>
  );
}

const MODES: [Theme["mode"], string, string][] = [["dark", "Dark", "#0b0b0f"], ["light", "Light", "#ffffff"], ["accent", "Club colour", "#2a2a2a"]];
export function ThemePanel({ theme, clubAccent, onChange, onStarter }: { theme: Theme; clubAccent: string; onChange: (p: Partial<Theme>) => void; onStarter: (s: StarterId) => void }) {
  const palette = [clubAccent, theme.accent];
  const opts = <T extends string>(k: keyof Theme, name: string, list: [T, string][]) => (
    <div className="grid gap-1"><span className={label}>{name}</span><div role="group" aria-label={name} className="flex gap-1">{list.map(([v, l]) => <button key={v} type="button" aria-pressed={theme[k] === v} onClick={() => onChange({ [k]: v })} className={`h-7 flex-1 rounded-[3px] border px-1 text-xs ${theme[k] === v ? "border-[#2680eb] bg-[#2680eb]/30 text-white" : "border-[#1a1a1a] bg-[#3c3c3c] hover:bg-[#484848]"}`}>{l}</button>)}</div></div>);
  return (
    <div className="grid gap-4">
      <Group title="Look">
        <ul className="grid grid-cols-3 gap-1.5">{MODES.map(([m, n, c]) => <li key={m}><button type="button" aria-pressed={theme.mode === m} onClick={() => onChange({ mode: m, ground: "" })} className={`grid h-16 w-full place-items-end rounded-[3px] border-2 p-1.5 text-[11px] ${theme.mode === m ? "border-[#2680eb]" : "border-[#1a1a1a]"}`} style={{ background: m === "accent" ? theme.accent : c, color: m === "light" ? "#111" : "#fff" }}>{n}</button></li>)}</ul>
        <ColorField name="Main colour" value={theme.accent} palette={palette} onChange={(v) => onChange({ accent: v })} />
        <ColorField name="Second colour (gradients, glows)" value={theme.accent2 || "#7c3aed"} palette={palette} onChange={(v) => onChange({ accent2: v })} />
        {theme.accent2 && <button type="button" className={btn} onClick={() => onChange({ accent2: "" })}>Pick the second colour for me</button>}
        <button type="button" className={btn} onClick={() => onChange({ accent: clubAccent })}>Use my club colour</button>
        <ColorField name="Page background (optional)" value={theme.ground || (theme.mode === "light" ? "#ffffff" : "#000000")} palette={palette} onChange={(v) => onChange({ ground: v })} />
        {theme.ground && <button type="button" className={btn} onClick={() => onChange({ ground: "" })}>Use the look&apos;s own background</button>}
      </Group>
      <Group title="Fonts">
        <label className="grid gap-1"><span className={label}>Headings</span><select value={theme.heading} onChange={(e) => onChange({ heading: e.target.value as Theme["heading"] })} className={field}>{FONTS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
        <label className="grid gap-1"><span className={label}>Body text</span><select value={theme.body} onChange={(e) => onChange({ body: e.target.value as Theme["body"] })} className={field}>{FONTS.filter((f) => !f.display).map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
        {opts("headingCase", "Heading style", [["upper", "CAPITALS"], ["normal", "Normal"]])}
        {opts("track", "Heading spacing", [["tight", "Tight"], ["normal", "Normal"], ["wide", "Wide"]])}
      </Group>
      <Group title="Shape and space">
        {opts("radius", "Corners", [["sharp", "Sharp"], ["soft", "Soft"], ["round", "Round"]])}
        {opts("button", "Buttons", [["solid", "Solid"], ["outline", "Outline"], ["pill", "Pill"]])}
        {opts("spacing", "Spacing", [["tight", "Tight"], ["normal", "Normal"], ["airy", "Airy"]])}
        {opts("header", "Header", [["solid", "Bar"], ["overlay", "Over photo"], ["centered", "Centred"]])}
      </Group>
      <Group title="Finish">
        <Check checked={theme.motion} onChange={(v) => onChange({ motion: v })}>Animate sections as people scroll</Check>
        <Check checked={theme.grain} onChange={(v) => onChange({ grain: v })}>Fine film grain over the whole site</Check>
      </Group>
      <Group title="Start over from a ready-made site">
        <ul className="grid gap-1">{STARTERS.map((s) => <li key={s.id}><button type="button" onClick={() => { if (confirm(`Replace your pages with the ${s.name} starter? You can undo this.`)) onStarter(s.id); }} className={`${btn} h-auto w-full flex-col items-start gap-0 py-1.5 text-left`}><b>{s.name}</b><span className="text-[11px] text-[#a8a8a8]">{s.blurb}</span></button></li>)}</ul>
      </Group>
    </div>
  );
}

export function ChromePanel({ doc, onChange }: { doc: SiteDoc; onChange: (p: Partial<SiteDoc>) => void }) {
  const opts = linkOptions(doc);
  const nav = doc.nav;
  const setNav = (n: typeof nav) => onChange({ nav: n });
  const [pick, setPick] = useState("");
  return (
    <div className="grid gap-4">
      <Group title="Menu">
        <ul className="grid gap-1">{nav.map((l, i) => (
          <li key={l.label + l.to + i} className="flex items-center gap-1 rounded-[3px] border border-[#1a1a1a] bg-[#3a3a3a] px-1.5 py-1"><input aria-label={`Menu item ${i + 1} text`} value={l.label} maxLength={30} onChange={(e) => setNav(nav.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} className="h-7 min-w-0 flex-1 rounded-[3px] border border-[#1a1a1a] !bg-[#1f1f1f] px-2 text-[13px] !text-[#e0e0e0]" />
            <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => { const a = [...nav]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; setNav(a); }} className={iconBtn}><ChevronUp className="size-3.5" /></button>
            <button type="button" aria-label="Move down" disabled={i === nav.length - 1} onClick={() => { const a = [...nav]; [a[i + 1], a[i]] = [a[i], a[i + 1]]; setNav(a); }} className={iconBtn}><ChevronDown className="size-3.5" /></button>
            <button type="button" aria-label={`Remove ${l.label}`} onClick={() => setNav(nav.filter((_, j) => j !== i))} className={`${iconBtn} hover:!bg-[#7a2a2a]`}><X className="size-3.5" /></button></li>))}</ul>
        {nav.length < 10 && <div className="flex gap-1.5"><label className="sr-only" htmlFor="addnav">Add a menu link</label><select id="addnav" value={pick} onChange={(e) => setPick(e.target.value)} className={field}><option value="">Add a menu link…</option>{opts.map(([l, v]) => <option key={v} value={v}>{l}</option>)}</select>
          <button type="button" disabled={!pick} onClick={() => { const o = opts.find(([, v]) => v === pick); if (o) { setNav([...nav, { label: o[0], to: o[1] }]); setPick(""); } }} className={btnBlue}>Add</button></div>}
      </Group>
      <Group title="Header button">
        <Check checked={!!doc.cta} onChange={(v) => onChange({ cta: v ? { label: "Get tickets", to: "/tickets" } : null })}>Show a button in the header</Check>
        {doc.cta && <><label className="grid gap-1"><span className={label}>Button text</span><input value={doc.cta.label} maxLength={30} onChange={(e) => onChange({ cta: { ...doc.cta!, label: e.target.value } })} className={field} /></label>
          <LinkField doc={doc} name="Button goes to" value={doc.cta.to} onChange={(v) => onChange({ cta: { ...doc.cta!, to: v } })} /></>}
      </Group>
      <Group title="Footer">
        <label className="grid gap-1"><span className={label}>Short text</span><textarea value={doc.footer.text} maxLength={300} rows={3} onChange={(e) => onChange({ footer: { ...doc.footer, text: e.target.value } })} className="rounded-[3px] border border-[#1a1a1a] !bg-[#1f1f1f] p-2 text-[13px] !text-[#e0e0e0]" /></label>
        <Check checked={doc.footer.newsletter} onChange={(v) => onChange({ footer: { ...doc.footer, newsletter: v } })}>Email sign-up in the footer</Check>
        <Check checked={doc.footer.socials} onChange={(v) => onChange({ footer: { ...doc.footer, socials: v } })}>Social media links</Check>
      </Group>
    </div>
  );
}
