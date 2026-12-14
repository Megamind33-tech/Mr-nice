"use client";
/* eslint-disable @next/next/no-img-element -- previews and thumbnails are server-composited PNGs */
import { useState } from "react";
import { Brush, AlignCenter, AlignLeft, AlignRight, Italic, Copy, ChevronDown, ChevronUp, FlipHorizontal2, ImagePlus, Loader2, Lock, LockOpen, Scissors, Trash2, Upload, Wand2 } from "lucide-react";
import { BLENDS, ELEMENTS, FONTS, PICTURE_FILTERS, PICTURE_MASKS, TEXT_STYLES, elementDef, type DesignElement, type ElementDef, type ElementGroup, type GraphicSpec, type PhotoPlacement } from "@/lib/graphics/spec";
import { Check, ColorField, Section, Slider, btn, checker, field, iconBtn, label } from "./graphics-ui";

const GROUPS: ElementGroup[] = ["Text", "Cards", "Shapes", "Icons", "Badges"];

/** The element library: tabs, search, a grid of live thumbnails and an uploader for your own pictures. */
export function ElementLibrary({ spec, onAdd, onPicture, busy }: { spec: GraphicSpec; onAdd: (d: ElementDef) => void; onPicture: (f: File, removeBg: boolean) => void; busy: boolean }) {
  const [tab, setTab] = useState<ElementGroup | "Pictures">("Text");
  const [q, setQ] = useState(""), [removeBg, setRemoveBg] = useState(true);
  const c = spec.colors.primary.slice(1), d = spec.colors.secondary.slice(1);
  const list = ELEMENTS.map((e, i) => ({ e, i })).filter(({ e }) => (q ? `${e.label} ${e.group}`.toLowerCase().includes(q.toLowerCase()) : e.group === tab));
  return (
    <div className="grid gap-3">
      <label className="sr-only" htmlFor="elq">Search elements</label>
      <input id="elq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search elements: trophy, ticket, neon…" className={field} />
      {!q && (
        <div role="tablist" aria-label="Element groups" className="flex flex-wrap gap-1">
          {[...GROUPS, "Pictures" as const].map((g) => <button key={g} role="tab" aria-selected={tab === g} type="button" onClick={() => setTab(g)} className={`h-7 rounded-[3px] px-2.5 text-xs ${tab === g ? "bg-[#2680eb] text-white" : "bg-[#4a4a4a] hover:bg-[#555]"}`}>{g}</button>)}
        </div>)}
      {!q && tab === "Pictures" ? (
        <div className="grid gap-3 rounded-[3px] border border-[#1a1a1a] bg-[#2b2b2b] p-3">
          <p className="text-[13px] text-[#d4d4d4]">Add your own pictures: a sponsor logo, a crowd photo, a trophy, a second player.</p>
          <Check checked={removeBg} onChange={setRemoveBg}>Remove the background (best for people and products)</Check>
          <label className={`${btn} cursor-pointer`}>{busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}Upload a picture
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onPicture(f, removeBg); }} /></label>
          <p className="text-xs text-[#9a9a9a]">JPG, PNG or WebP up to 12 MB. With the background removed it takes 10 to 20 seconds.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-3 gap-2">{list.map(({ e, i }) => (
          <li key={`${e.kind}-${i}`}><button type="button" onClick={() => onAdd(e)} aria-label={`Add ${e.label}`} className="block w-full overflow-hidden rounded-[3px] bg-[#1f1f1f] outline outline-2 outline-transparent hover:outline-[#666] focus-visible:outline-[#4a9eff]">
            <img src={`/graphic-art/element/${i}?c=${c}&d=${d}`} alt="" loading="lazy" className="block aspect-[3/2] w-full object-contain" />
            <span className="block truncate px-1.5 pb-1 text-[11px] text-[#d0d0d0]">{e.label}</span></button></li>))}
          {!list.length && <li className="col-span-3 text-xs text-[#9a9a9a]">Nothing matches “{q}”.</li>}
        </ul>)}
      <p className="text-xs text-[#9a9a9a]">Click to add, then drag it on the picture. Corner handle resizes, round handle turns. Arrow keys nudge, Delete removes.</p>
    </div>
  );
}

const ALIGN = [["Left", (e: DesignElement) => ({ x: e.w / 2 })], ["Centre", () => ({ x: 500 })], ["Right", (e: DesignElement) => ({ x: 1000 - e.w / 2 })], ["Top", () => ({ y: 60 })], ["Middle", () => ({ y: 500 })], ["Bottom", () => ({ y: 940 })]] as const;

/** Every control for the selected element. */
export function ElementPanel({ el, onChange, onDelete, onDuplicate, onOrder, onRemoveBg, onTouchUp, busy, palette = [] }: {
  palette?: string[]; onTouchUp?: () => void;
  el: DesignElement; onChange: (p: Partial<DesignElement>) => void; onDelete: () => void; onDuplicate: () => void; onOrder: (d: 1 | -1) => void; onRemoveBg: () => void; busy: boolean;
}) {
  const d = elementDef(el.kind), isText = el.kind === "text", isImg = el.kind === "image";
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[13px] font-semibold text-white">{isImg ? "Picture" : isText ? `Text · ${TEXT_STYLES.find((t) => t.id === el.style)?.label}` : d?.label}</p>
        <span className="flex shrink-0 gap-1">
          <button type="button" aria-label="Bring forward" title="Bring forward" onClick={() => onOrder(1)} className={iconBtn}><ChevronUp className="size-4" /></button>
          <button type="button" aria-label="Send back" title="Send back" onClick={() => onOrder(-1)} className={iconBtn}><ChevronDown className="size-4" /></button>
          <button type="button" aria-label="Duplicate element" title="Duplicate" onClick={onDuplicate} className={iconBtn}><Copy className="size-4" /></button>
          <button type="button" aria-label="Delete element" title="Delete" onClick={onDelete} className={`${iconBtn} hover:!bg-[#7a2a2a]`}><Trash2 className="size-4" /></button>
        </span>
      </div>

      {isText && (
        <label className="grid gap-1"><span className={label}>Words (Enter starts a new line)</span>
          <textarea value={el.text} rows={3} maxLength={120} onChange={(e) => onChange({ text: e.target.value })} className="rounded-[3px] border border-[#1a1a1a] !bg-[#1f1f1f] p-2 text-[13px] !text-[#e0e0e0] focus-visible:outline-1 focus-visible:outline-[#4a9eff]" /></label>)}
      {!isImg && !isText && d?.labels?.map((l, i) => l && (
        <label key={i} className="grid gap-1"><span className={label}>{l}</span>
          <input value={i === 0 ? el.text : i === 1 ? el.text2 : el.text3} maxLength={60} onChange={(e) => onChange(i === 0 ? { text: e.target.value } : i === 1 ? { text2: e.target.value } : { text3: e.target.value })} className={field} /></label>))}

      {isText && (
        <Section title="Lettering style">
          <ul className="grid grid-cols-3 gap-1.5">{TEXT_STYLES.map((t) => (
            <li key={t.id}><button type="button" title={t.hint} aria-pressed={el.style === t.id} onClick={() => onChange({ style: t.id, ...(t.id === "flap" ? { color: "#ffffff", color2: "#1b1e26", tracking: 0 } : t.id === "sticker" || t.id === "tiles" ? { color2: "#ffffff", tracking: t.id === "tiles" ? 0 : 0.02 } : {}) })}
              className={`h-8 w-full rounded-[3px] border px-1 text-[11px] ${el.style === t.id ? "border-[#2680eb] bg-[#2680eb]/30 text-white" : "border-[#1a1a1a] bg-[#3c3c3c] hover:bg-[#484848]"}`}>{t.label}</button></li>))}</ul>
          <label className="grid gap-1"><span className={label}>Font</span>
            <select value={el.font} onChange={(e) => onChange({ font: e.target.value as DesignElement["font"] })} className={field}>{FONTS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
          <Slider name="Letter spacing" value={el.tracking} min={-0.05} max={0.5} step={0.01} onChange={(v) => onChange({ tracking: v })} fmt={(v) => `${Math.round(v * 100)}`} />
          <Slider name="Line height" value={el.lineHeight} min={0.7} max={1.8} step={0.05} onChange={(v) => onChange({ lineHeight: v })} fmt={(v) => v.toFixed(2)} />
          <div role="group" aria-label="Text alignment" className="flex gap-1">
            {([["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight]] as const).map(([a, Ic]) => <button key={a} type="button" aria-label={`Align ${a}`} aria-pressed={el.align === a} onClick={() => onChange({ align: a })} className={`${iconBtn} flex-1 ${el.align === a ? "!bg-[#2680eb]/50" : ""}`}><Ic className="size-4" /></button>)}
            <button type="button" aria-label="Italic" aria-pressed={el.italic} onClick={() => onChange({ italic: !el.italic })} className={`${iconBtn} flex-1 ${el.italic ? "!bg-[#2680eb]/50" : ""}`}><Italic className="size-4" /></button>
          </div>
        </Section>)}

      {!isImg && (
        <Section title="Colour">
          <ColorField name={isText ? (el.style === "flap" ? "Letters" : el.style === "tiles" ? "Blocks" : "Main") : "Main"} value={el.color} onChange={(v) => onChange({ color: v })} palette={palette} />
          {(d?.color2 || isText) && <ColorField name={isText ? (el.style === "flap" ? "Tiles" : el.style === "tiles" ? "Letters" : "Second") : "Second"} value={el.color2} onChange={(v) => onChange({ color2: v })} palette={palette} />}
        </Section>)}

      {!isImg && !isText && d?.group === "Shapes" && (
        <Section title="Fill and outline">
          <Check checked={el.grad} onChange={(v) => onChange({ grad: v })}>Blend into the second colour</Check>
          {el.grad && <Slider name="Blend direction" value={el.gradAngle} min={0} max={360} step={5} onChange={(v) => onChange({ gradAngle: v })} fmt={(v) => `${Math.round(v)}°`} />}
          <Slider name="Outline" value={el.stroke} min={0} max={30} step={1} onChange={(v) => onChange({ stroke: v })} fmt={(v) => `${Math.round(v)}`} />
          {el.stroke > 0 && <ColorField name="Outline colour" value={el.strokeColor} onChange={(v) => onChange({ strokeColor: v })} palette={palette} />}
          {el.kind === "rounded" && <Slider name="Corner roundness" value={el.radius} min={0} max={0.5} step={0.01} onChange={(v) => onChange({ radius: v })} fmt={(v) => `${Math.round(v * 200)}%`} />}
        </Section>)}

      <Section title="Size and position">
        <Slider name="Size" value={el.w} min={30} max={1400} step={5} onChange={(v) => onChange({ w: v })} fmt={(v) => `${Math.round(v / 10)}%`} />
        <Slider name="Turn" value={el.rot} min={-180} max={180} step={1} onChange={(v) => onChange({ rot: v })} fmt={(v) => `${Math.round(v)}°`} />
        <div role="group" aria-label="Align" className="flex flex-wrap gap-1">
          {ALIGN.map(([n, f]) => <button key={n} type="button" onClick={() => onChange(f(el))} className="h-7 rounded-[3px] bg-[#4a4a4a] px-2 text-xs hover:bg-[#5a5a5a]">{n}</button>)}
        </div>
      </Section>

      <Section title="Effects">
        <Slider name="See-through" value={el.a} min={0.05} max={1} onChange={(v) => onChange({ a: v })} fmt={pct} />
        <Slider name="Shadow" value={el.shadow} min={0} max={1} onChange={(v) => onChange({ shadow: v })} fmt={pct} />
        <label className="grid gap-1"><span className={label}>Blend with the picture</span>
          <select value={el.blend} onChange={(e) => onChange({ blend: e.target.value as DesignElement["blend"] })} className={field}>{BLENDS.map((b) => <option key={b} value={b}>{b === "normal" ? "Normal" : b === "screen" ? "Screen (glow)" : b === "multiply" ? "Multiply (darken)" : "Overlay (contrast)"}</option>)}</select></label>
        <Check checked={el.behind} onChange={(v) => onChange({ behind: v })}>Put it behind the player</Check>
        <div className="flex gap-2">
          <button type="button" aria-pressed={el.flip} onClick={() => onChange({ flip: !el.flip })} className={`${btn} flex-1 ${el.flip ? "!bg-[#2680eb]/40" : ""}`}><FlipHorizontal2 className="size-4" />Flip</button>
          <button type="button" aria-pressed={el.lock} onClick={() => onChange({ lock: !el.lock })} className={`${btn} flex-1 ${el.lock ? "!bg-[#2680eb]/40" : ""}`}>{el.lock ? <Lock className="size-4" /> : <LockOpen className="size-4" />}{el.lock ? "Locked" : "Lock"}</button>
        </div>
      </Section>

      {isImg && (
        <Section title="Picture">
          <p className={label}>Filter</p>
          <ul className="grid grid-cols-3 gap-1">{PICTURE_FILTERS.map((f) => <li key={f.id}><button type="button" aria-pressed={el.filter === f.id} onClick={() => onChange({ filter: f.id })} className={`h-7 w-full rounded-[3px] border text-[11px] ${el.filter === f.id ? "border-[#2680eb] bg-[#2680eb]/30 text-white" : "border-[#1a1a1a] bg-[#3c3c3c] hover:bg-[#484848]"}`}>{f.label}</button></li>)}</ul>
          <p className={label}>Shape</p>
          <ul className="grid grid-cols-4 gap-1">{PICTURE_MASKS.map((m) => <li key={m.id}><button type="button" aria-pressed={el.mask === m.id} onClick={() => onChange({ mask: m.id })} className={`h-7 w-full rounded-[3px] border text-[11px] ${el.mask === m.id ? "border-[#2680eb] bg-[#2680eb]/30 text-white" : "border-[#1a1a1a] bg-[#3c3c3c] hover:bg-[#484848]"}`}>{m.label}</button></li>)}</ul>
          <p className={label}>Crop</p>
          {([["l", "Left"], ["r", "Right"], ["t", "Top"], ["b", "Bottom"]] as const).map(([k, n]) => <Slider key={k} name={n} value={el.crop[k]} min={0} max={0.8} step={0.01} onChange={(v) => onChange({ crop: { ...el.crop, [k]: v } })} fmt={pct} />)}
          <Slider name="Outline" value={el.stroke} min={0} max={30} step={1} onChange={(v) => onChange({ stroke: v })} fmt={(v) => `${Math.round(v)}`} />
          {el.stroke > 0 && <ColorField name="Outline colour" value={el.strokeColor} onChange={(v) => onChange({ strokeColor: v })} palette={palette} />}
          <Slider name="Brightness" value={el.bright} min={0.3} max={1.8} onChange={(v) => onChange({ bright: v })} fmt={pct} />
          <Slider name="Contrast" value={el.contrast} min={0.5} max={1.6} onChange={(v) => onChange({ contrast: v })} fmt={pct} />
          <Slider name="Colour" value={el.sat} min={0} max={2} onChange={(v) => onChange({ sat: v })} fmt={pct} />
          <Slider name="Blur" value={el.blur} min={0} max={1} onChange={(v) => onChange({ blur: v })} fmt={pct} />
          {onTouchUp && <button type="button" onClick={onTouchUp} disabled={busy} className={btn}><Brush className="size-4" />Erase or restore by hand</button>}
          <button type="button" onClick={onRemoveBg} disabled={busy} className={btn}>{busy ? <Loader2 className="size-4 animate-spin" /> : <Scissors className="size-4" />}Remove the background</button>
        </Section>)}
    </div>
  );
}

type Players = { id: string; name: string; position: string; number: number | null; photoKey: string | null }[];
const samplePic = (key: string, n: number) => `/graphics/samples/player-${key.startsWith("sample-") ? key.slice(7) : n}.webp`;

/** The background remover and everything for the player picture: before and after, engine, edge, light, mirror. */
export function PhotoPanel({ place, slot, two, setSlot, players, busy, hasPhoto, onUpload, onPick, onRedo, onChange, onUseSample, onTouchUp }: {
  onTouchUp: () => void;
  place: PhotoPlacement; slot: 1 | 2; two: boolean; setSlot: (n: 1 | 2) => void; players: Players; busy: boolean; hasPhoto: boolean;
  onUpload: (f: File, q: "best" | "fast") => void; onPick: (id: string, q: "best" | "fast") => void; onRedo: (q: "best" | "fast") => void; onChange: (p: Partial<PhotoPlacement>) => void; onUseSample: () => void;
}) {
  const [quality, setQuality] = useState<"best" | "fast">("best");
  const real = place.key && !place.key.startsWith("sample");
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  return (
    <div className="grid gap-4">
      {two && (
        <div role="group" aria-label="Which player" className="flex gap-1">
          {([1, 2] as const).map((n) => <button key={n} type="button" aria-pressed={slot === n} onClick={() => setSlot(n)} className={`h-7 flex-1 rounded-[3px] text-xs ${slot === n ? "bg-[#2680eb] text-white" : "bg-[#4a4a4a] hover:bg-[#555]"}`}>Player {n}</button>)}
        </div>)}

      <Section title="Background remover">
        <p className="text-[13px] text-[#d4d4d4]">Upload any photo. We cut the player out for you, with hair, fingers and boots kept.</p>
        <div role="group" aria-label="Quality" className="flex gap-1">
          {([["best", "Best (10 to 20 s)"], ["fast", "Fast (about 3 s)"]] as const).map(([q, n]) => <button key={q} type="button" aria-pressed={quality === q} onClick={() => setQuality(q)} className={`h-7 flex-1 rounded-[3px] px-1 text-xs ${quality === q ? "bg-[#2680eb] text-white" : "bg-[#4a4a4a] hover:bg-[#555]"}`}>{n}</button>)}
        </div>
        <label className={`${btn} cursor-pointer !bg-[#2680eb] !text-white hover:!bg-[#1473e6]`}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}{busy ? "Removing the background…" : "Upload a photo and remove the background"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onUpload(f, quality); }} />
        </label>
        {!!players.length && (
          <label className="grid gap-1"><span className={label}>Or use a squad photo</span>
            <select defaultValue="" disabled={busy} onChange={(e) => { if (e.target.value) { onPick(e.target.value, quality); e.target.value = ""; } }} className={field}>
              <option value="">Choose a player…</option>
              {players.map((p) => <option key={p.id} value={p.id}>{p.number != null ? `${p.number} · ` : ""}{p.name}{p.photoKey ? "" : " (no photo)"}</option>)}
            </select></label>)}
      </Section>

      <Section title={real ? "Before and after" : "Current picture"}>
        <div className="grid grid-cols-2 gap-2">
          <figure className="grid gap-1"><div className="aspect-[4/5] overflow-hidden rounded-[3px] bg-[#1f1f1f]">
            {place.src ? <img src={`/media/${place.src}`} alt="Original photo" className="size-full object-contain" /> : <div className="grid size-full place-items-center p-2 text-center text-[11px] text-[#777]">{real ? "Original not kept" : "Sample photo"}</div>}</div><figcaption className="text-center text-[11px] text-[#9a9a9a]">Original</figcaption></figure>
          <figure className="grid gap-1"><div className="aspect-[4/5] overflow-hidden rounded-[3px]" style={checker}>
            <img src={real ? `/media/${place.key}` : samplePic(place.key, slot)} alt="Cut-out result" className="size-full object-contain" /></div><figcaption className="text-center text-[11px] text-[#9a9a9a]">Cut-out</figcaption></figure>
        </div>
        {real && <button type="button" disabled={busy} onClick={onTouchUp} className={btn}><Brush className="size-4" />Erase or restore by hand</button>}
        {place.src && <button type="button" disabled={busy} onClick={() => onRedo(quality === "best" ? "fast" : "best")} className={btn}><Wand2 className="size-4" />Redo with {quality === "best" ? "the fast" : "the best"} engine</button>}
        {real && <button type="button" onClick={onUseSample} className={btn}><Trash2 className="size-4" />Remove this photo</button>}
      </Section>

      {hasPhoto && (
        <>
          <Section title="Clean up the edge">
            <Slider name="Grow or shrink" value={place.edge} min={-1} max={1} step={0.05} onChange={(v) => onChange({ edge: v })} fmt={(v) => (v > 0.04 ? `grow ${Math.round(v * 100)}` : v < -0.04 ? `shrink ${Math.round(-v * 100)}` : "as cut")} />
            <Slider name="Soften" value={place.soft} min={0} max={1} onChange={(v) => onChange({ soft: v })} fmt={pct} />
            <p className="text-xs text-[#9a9a9a]">Shrink removes a leftover halo of the old background. Grow brings back thin hair or a boot tip.</p>
          </Section>
          <Section title="Look">
            <Slider name="Brightness" value={place.bright} min={0.5} max={1.6} onChange={(v) => onChange({ bright: v })} fmt={pct} />
            <Slider name="Contrast" value={place.contrast} min={0.5} max={1.6} onChange={(v) => onChange({ contrast: v })} fmt={pct} />
            <Slider name="Colour" value={place.sat} min={0} max={2} onChange={(v) => onChange({ sat: v })} fmt={pct} />
          </Section>
          <Section title="Position">
            <Slider name="Size" value={place.scale} min={0.3} max={2.6} step={0.01} onChange={(v) => onChange({ scale: v })} fmt={pct} />
            <Slider name="Across" value={place.dx} min={-600} max={600} step={1} onChange={(v) => onChange({ dx: v })} fmt={(v) => `${Math.round(v / 10)}`} />
            <Slider name="Up and down" value={place.dy} min={-600} max={600} step={1} onChange={(v) => onChange({ dy: v })} fmt={(v) => `${Math.round(v / 10)}`} />
            <div className="flex gap-2">
              <button type="button" aria-pressed={place.flip} onClick={() => onChange({ flip: !place.flip })} className={`${btn} flex-1 ${place.flip ? "!bg-[#2680eb]/40" : ""}`}><FlipHorizontal2 className="size-4" />Mirror</button>
              <button type="button" onClick={() => onChange({ dx: 0, dy: 0, scale: 1, edge: 0, soft: 0, bright: 1, contrast: 1, sat: 1, flip: false })} className={`${btn} flex-1`}>Reset</button>
            </div>
          </Section>
        </>)}
    </div>
  );
}
