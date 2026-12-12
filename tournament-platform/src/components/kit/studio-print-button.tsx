"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import type { Neck } from "@/lib/kit/garments";

type Shirt = { name: string | null; number: number | null; size: string; quantity: number };

/** Builds the print files in this browser from the frozen studio design: front, sleeves, and one back per shirt. */
export function StudioPrintButton({ sheet, garment, neck, trim, shirts, base }: { sheet: object; garment: string; neck: string; trim: string; shirts: Shirt[]; base: string }) {
  const [state, setState] = useState<string | null>(null);
  const go = async () => {
    setState("Preparing...");
    try {
      const { printZip } = await import("@/lib/kit/studio-print");
      const blob = await printZip(sheet, { garment, neck: neck as Neck, trim }, shirts, base, (d, t) => setState(`Making file ${d} of ${t}...`));
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${base}-print-files.zip`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000); setState(null);
    } catch (e) { setState(`Could not make the files: ${(e as Error).message}`); }
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => void go()} disabled={Boolean(state && !state.startsWith("Could"))} className="inline-flex items-center gap-1 underline disabled:no-underline disabled:opacity-60"><Download className="size-3.5" aria-hidden />All panels and backs (PNG, zip)</button>
      {state && <span role="status" className="text-xs text-black/60">{state}</span>}
    </span>
  );
}
