"use client";
import { ArrowUpRight, Circle, Link2, Minus, Pencil, Pentagon, Sparkles, Trash2, Type, Undo2, UserRound, Wand2, X, Lightbulb } from "lucide-react";
import { COLORS, type Kind, type Suggestion } from "@/lib/analysis-draw";

export type Tool = Extract<Kind, "arrow" | "line" | "circle" | "zone" | "free" | "text" | "spot" | "ring" | "link">;
const TOOLS: { id: Tool; label: string; icon: typeof Circle; hint: string }[] = [
  { id: "ring", label: "Ring a player", icon: UserRound, hint: "Click a player. The ring follows them" },
  { id: "link", label: "Link two players", icon: Link2, hint: "Click one player, then another" },
  { id: "arrow", label: "Arrow", icon: ArrowUpRight, hint: "Drag from where to where" },
  { id: "line", label: "Line", icon: Minus, hint: "Drag a straight line" },
  { id: "circle", label: "Circle", icon: Circle, hint: "Drag out from the centre" },
  { id: "zone", label: "Zone", icon: Pentagon, hint: "Click the corners. Double-click to finish" },
  { id: "free", label: "Pencil", icon: Pencil, hint: "Draw freely" },
  { id: "spot", label: "Spotlight", icon: Lightbulb, hint: "Click where to shine a spotlight" },
  { id: "text", label: "Text", icon: Type, hint: "Click, then type" },
];
const btn = "inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] px-3 text-[12px] font-bold uppercase tracking-wider transition focus-visible:outline-2 focus-visible:outline-[#c9f53b]";

/** The drawing toolbar. Plain labels on every tool, and the assistant coach's one-tap suggestions underneath. */
export function DrawBar({ tool, setTool, color, setColor, dur, setDur, onUndo, onClear, count, live, suggestions, onSuggest, onAuto, onClose }: {
  tool: Tool; setTool: (t: Tool) => void; color: string; setColor: (c: string) => void; dur: number; setDur: (n: number) => void;
  onUndo: () => void; onClear: () => void; count: number; live: number; suggestions: Suggestion[]; onSuggest: (s: Suggestion) => void; onAuto: () => void; onClose: () => void;
}) {
  const cur = TOOLS.find((t) => t.id === tool)!;
  return (
    <div className="border border-white/[.08] bg-[#0a0e14] p-3 shadow-[inset_0_2px_0_rgba(201,245,59,.5)]" role="toolbar" aria-label="Drawing tools">
      <div className="flex flex-wrap items-center gap-1.5">
        {TOOLS.map((t) => { const Icon = t.icon; return <button key={t.id} type="button" aria-pressed={tool === t.id} title={t.hint} onClick={() => setTool(t.id)} className={`${btn} ${tool === t.id ? "bg-[#c9f53b] text-black" : "bg-white/[.07] text-white/85 hover:bg-white/15"}`}><Icon className="size-4" />{t.label}</button>; })}
        <span className="mx-1 h-6 w-px bg-white/15" />
        {COLORS.map((c) => <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={color === c} onClick={() => setColor(c)} className={`size-7 border-2 transition ${color === c ? "scale-110 border-white" : "border-transparent"}`} style={{ background: c }} />)}
        <select aria-label="How long it stays on screen" value={dur} onChange={(e) => setDur(Number(e.target.value))} className="ml-1 h-9 rounded-[2px] border !border-white/15 !bg-[#10141b] px-2 text-sm font-semibold !text-white [color-scheme:dark]">{[3, 5, 8, 12, 20].map((n) => <option key={n} value={n}>Stays {n} s</option>)}</select>
        <button type="button" className={`${btn} bg-white/[.07] text-white/85 hover:bg-white/15`} onClick={onUndo} disabled={!count}><Undo2 className="size-4" />Undo</button>
        <button type="button" className={`${btn} bg-white/[.07] text-white/85 hover:bg-white/15`} onClick={onClear} disabled={!count}><Trash2 className="size-4" />Clear all</button>
        <button type="button" className={`${btn} ml-auto bg-white/[.07] text-white/85 hover:bg-white/15`} onClick={onClose}><X className="size-4" />Done drawing</button>
      </div>
      <p className="mt-2 text-[13px] text-white/60"><b className="text-white">{cur.label}.</b> {cur.hint}. {live ? `${live} drawing${live === 1 ? "" : "s"} showing now.` : "Nothing drawn at this moment yet."} {count} in total, saved automatically.</p>
      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-3">
        <span className="mr-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.16em] text-[#c9f53b]"><Sparkles className="size-3.5" />Assistant coach</span>
        <button type="button" className={`${btn} bg-[#c9f53b] text-black hover:bg-[#d8ff55]`} onClick={onAuto} title="Draws the ball carrier, passing options and their back line for this moment"><Wand2 className="size-4" />Draw this moment for me</button>
        {suggestions.map((s) => <button key={s.id} type="button" title={s.hint} onClick={() => onSuggest(s)} className={`${btn} border border-white/15 bg-white/[.05] normal-case tracking-normal text-white/85 hover:bg-white/12`}>{s.label}</button>)}
      </div>
    </div>
  );
}
