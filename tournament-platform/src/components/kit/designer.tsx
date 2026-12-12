"use client";
import { useState } from "react";
import { saveDesign } from "@/app/actions/kit";
import { WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { COLLARS, contrast, PATTERNS, type Design } from "@/lib/kit/rules";
import { Jersey } from "./jersey";

type Init = Design & { name: string };
const COLOURS: [keyof Design & ("primary" | "secondary" | "trim" | "textColor"), string][] = [["primary", "Main colour"], ["secondary", "Pattern colour"], ["trim", "Collar and cuffs"], ["textColor", "Names, numbers and sponsor"]];
const PRESETS: [string, string, string, string][] = [["#0a7a3b", "#ffffff", "#111111", "#ffffff"], ["#c8102e", "#ffffff", "#ffffff", "#ffffff"], ["#003da5", "#ffd100", "#ffd100", "#ffffff"], ["#111111", "#f5a623", "#f5a623", "#f5a623"], ["#ffffff", "#0a2342", "#0a2342", "#0a2342"], ["#f47b20", "#111111", "#111111", "#111111"]];

export function Designer({ id, init, crest, previewName, previewNumber }: { id: string | null; init: Init; crest: string | null; previewName: string; previewNumber: number }) {
  const [d, setD] = useState<Init>(init);
  const set = <K extends keyof Init>(k: K, v: Init[K]) => setD((x) => ({ ...x, [k]: v }));
  const low = contrast(d.textColor, d.primary) < 2.5;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="min-w-0 rounded-lg border border-black/10 bg-white p-4 lg:sticky lg:top-4 lg:self-start">
        <div className="grid grid-cols-2 gap-3">
          <figure><Jersey design={d} side="front" crest={crest} label={`${d.name} front`} className="aspect-[400/440]" /><figcaption className="mt-1 text-center text-xs text-black/55">Front</figcaption></figure>
          <figure><Jersey design={d} side="back" name={previewName} number={previewNumber} label={`${d.name} back`} className="aspect-[400/440]" /><figcaption className="mt-1 text-center text-xs text-black/55">Back (example)</figcaption></figure>
        </div>
        {low && <p role="status" className="mt-3 rounded-md bg-amber-50 p-2 text-xs text-amber-900">Names and numbers may be hard to read on this main colour. Try a lighter or darker text colour.</p>}
      </div>
      <WsForm action={saveDesign.bind(null, id)} submit={id ? "Save design" : "Create design"} saved="Design saved.">
        <WsField label="Design name" name="name" required maxLength={60} value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="Home 2027" />
        <fieldset><legend className="mb-2 text-[13px] font-semibold text-black/75">Pattern</legend>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">{(Object.keys(PATTERNS) as Design["pattern"][]).map((p) => (
            <label key={p} className={`cursor-pointer rounded-md border p-1 text-center text-[11px] ${d.pattern === p ? "border-black ring-2 ring-[#c9f53b]" : "border-black/15"}`}>
              <input type="radio" name="pattern" value={p} checked={d.pattern === p} onChange={() => set("pattern", p)} className="sr-only" />
              <Jersey design={{ ...d, pattern: p, sponsorText: null, showCrest: false }} label="" className="aspect-[400/440]" />{PATTERNS[p]}</label>))}</div>
        </fieldset>
        <fieldset><legend className="mb-2 text-[13px] font-semibold text-black/75">Colours</legend>
          <div className="mb-3 flex flex-wrap gap-2">{PRESETS.map((c) => (
            <button key={c.join()} type="button" aria-label={`Use colours ${c[0]} and ${c[1]}`} onClick={() => setD((x) => ({ ...x, primary: c[0], secondary: c[1], trim: c[2], textColor: c[3] }))}
              className="flex h-8 w-12 overflow-hidden rounded-md border border-black/15"><span className="flex-1" style={{ background: c[0] }} /><span className="flex-1" style={{ background: c[1] }} /></button>))}</div>
          <div className="grid gap-3 sm:grid-cols-2">{COLOURS.map(([k, label]) => (
            <label key={k} className="flex items-center gap-3 rounded-md border border-black/15 bg-white p-2 text-sm">
              <input type="color" name={k} value={d[k]} onChange={(e) => set(k, e.target.value)} className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0" />
              <span className="min-w-0 flex-1">{label}<span className="block font-mono text-xs text-black/50">{d[k]}</span></span></label>))}</div>
        </fieldset>
        <WsSelect label="Collar" name="collar" value={d.collar} onChange={(e) => set("collar", e.target.value as Design["collar"])} options={Object.entries(COLLARS)} />
        <WsField label="Sponsor on the front (optional)" name="sponsorText" maxLength={24} value={d.sponsorText ?? ""} onChange={(e) => set("sponsorText", e.target.value.toUpperCase() || null)} hint="Up to 24 characters. Only print a sponsor's name if you have their agreement." />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="showCrest" checked={d.showCrest} onChange={(e) => set("showCrest", e.target.checked)} className="size-4 accent-black" />Club crest on the chest{!crest && <span className="text-xs text-black/50">(add a logo in Website and branding)</span>}</label>
      </WsForm>
    </div>
  );
}
