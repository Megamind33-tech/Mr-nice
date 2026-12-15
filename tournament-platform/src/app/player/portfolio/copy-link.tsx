"use client";
import { useState } from "react";
export function CopyLink({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="mt-2 flex min-w-0 gap-2"><input readOnly value={value} aria-label="Link" className="h-11 min-w-0 flex-1 border border-black/20 bg-white px-3 text-sm" onFocus={(e) => e.currentTarget.select()} />
      <button type="button" className="h-11 shrink-0 bg-[#14160f] px-4 text-sm font-semibold text-white" onClick={async () => { try { await navigator.clipboard.writeText(value); setDone(true); } catch { /* the field is selectable */ } }}>{done ? "Copied" : "Copy"}</button></div>
  );
}
