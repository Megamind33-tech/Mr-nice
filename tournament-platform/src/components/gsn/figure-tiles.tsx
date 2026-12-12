import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export type Figure = { label: string; value: ReactNode; icon: LucideIcon; note?: ReactNode };

/** The row of headline figures under a hero: icon, big number, label, one line of context. Real counts only. */
export function FigureTiles({ items }: { items: Figure[] }) {
  return (
    <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{items.map(({ label, value, icon: I, note }) => (
      <li key={label} className="rounded-lg border border-black/10 bg-white p-4">
        <I className="size-6 text-[#5c8a00]" aria-hidden />
        <p className="mt-3 font-[family-name:var(--font-display)] text-3xl font-bold leading-none tabular-nums">{value}</p>
        <p className="mt-1.5 text-sm font-semibold">{label}</p>
        {note && <p className="text-xs text-black/55">{note}</p>}
      </li>))}</ul>
  );
}
