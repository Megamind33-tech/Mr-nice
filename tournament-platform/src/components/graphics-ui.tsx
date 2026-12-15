"use client";
import type { ReactNode } from "react";
import { useState } from "react";

/** Shared look for the graphics studio: a dark, Photoshop-style workspace with one blue for selection. */
export const field = "h-8 w-full rounded-[3px] border border-[#1a1a1a] !bg-[#1f1f1f] px-2 text-[13px] !text-[#e0e0e0] placeholder:text-[#777] focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-[#4a9eff]";
export const btn = "inline-flex h-8 items-center justify-center gap-1.5 rounded-[3px] border border-[#1a1a1a] bg-[#4a4a4a] px-3 text-[13px] text-[#e8e8e8] hover:bg-[#555] disabled:opacity-50 focus-visible:outline-1 focus-visible:outline-[#4a9eff]";
export const btnBlue = "inline-flex h-8 items-center justify-center gap-1.5 rounded-[3px] bg-[#2680eb] px-3 text-[13px] font-semibold text-white hover:bg-[#1473e6] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white";
export const iconBtn = "grid size-7 place-items-center rounded-[3px] bg-[#4a4a4a] text-[#e8e8e8] hover:bg-[#5a5a5a] disabled:opacity-40 focus-visible:outline-1 focus-visible:outline-[#4a9eff]";
export const label = "text-[11px] uppercase tracking-wide text-[#9a9a9a]";
/** The transparency checkerboard shown behind cut-outs. */
export const checker = { backgroundImage: "conic-gradient(#5a5a5a 25%, #3f3f3f 0 50%, #5a5a5a 0 75%, #3f3f3f 0)", backgroundSize: "14px 14px" } as const;

export function Slider({ name, value, min, max, step = 0.05, onChange, fmt }: { name: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; fmt?: (v: number) => string }) {
  return (
    <label className="grid gap-0.5 text-[13px] text-[#d4d4d4]">
      <span className="flex justify-between"><span>{name}</span><span className="tabular-nums text-[#9a9a9a]">{fmt ? fmt(value) : value.toFixed(2)}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-5 w-full accent-[#4a9eff]" />
    </label>
  );
}
export function Panel({ title, children, grow, hideOnMobile, cap }: { title: string; children: ReactNode; grow?: boolean; hideOnMobile?: boolean; cap?: boolean }) {
  return (
    <section className={`min-h-0 flex-col border-b border-[#1a1a1a] bg-[#323232] ${hideOnMobile ? "hidden lg:flex" : "flex"} ${grow ? "flex-1" : ""} ${cap ? "lg:max-h-[30%] lg:min-h-[8rem]" : ""}`}>
      <header className="flex h-7 shrink-0 items-center border-b border-[#1a1a1a] bg-[#2b2b2b] px-3 text-[11px] font-semibold uppercase tracking-wider text-[#b8b8b8]">{title}</header>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
    </section>
  );
}
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return <div className="grid gap-2.5 border-t border-[#1a1a1a] pt-3 first:border-t-0 first:pt-0"><p className={label}>{title}</p>{children}</div>;
}
export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return <label className="flex items-center gap-2 text-[13px] text-[#d4d4d4]"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[#4a9eff]" />{children}</label>;
}

const BASIC = ["#ffffff", "#000000", "#ff2d2d", "#ff8a00", "#ffd23c", "#32d296", "#2d8cff", "#aa5aff", "#ff50b4"];
/** A colour picker with a hex box, the design's own colours, and common colours: faster than the browser's bare colour well. */
export function ColorField({ name, value, onChange, palette = [] }: { name: string; value: string; onChange: (v: string) => void; palette?: string[] }) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? value.toUpperCase();
  const swatches = [...new Set([...palette, ...BASIC].map((c) => c.toLowerCase()))];
  return (
    <div className="grid gap-1.5">
      <span className={label}>{name}</span>
      <div className="flex items-center gap-1.5">
        <input type="color" aria-label={`${name} picker`} value={value} onChange={(e) => onChange(e.target.value)} className="h-8 w-9 shrink-0 rounded-[3px] border border-[#1a1a1a] bg-[#1f1f1f] p-0.5" />
        <input aria-label={`${name} hex`} value={shown} maxLength={7} onChange={(e) => { setText(e.target.value); if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onChange(e.target.value.toLowerCase()); }} onBlur={() => setText(null)} className={`${field} font-mono uppercase`} />
      </div>
      <div className="flex flex-wrap gap-1">{swatches.map((c) => <button key={c} type="button" aria-label={`Use ${c}`} onClick={() => { onChange(c); setText(null); }} style={{ background: c }} className={`size-5 rounded-[3px] border ${c === value.toLowerCase() ? "border-white" : "border-[#1a1a1a]"}`} />)}</div>
    </div>
  );
}
