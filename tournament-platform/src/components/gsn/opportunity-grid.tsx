import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export type Opportunity = { title: string; icon: LucideIcon; href?: string; count?: number; unit?: string; body: string; soon?: boolean; hot?: boolean };

/**
 * What a club can gain on GSN today. Live tiles carry a real count and a link; categories GSN does not offer yet are
 * shown plainly as not available, never with invented listings.
 */
export function OpportunityGrid({ items }: { items: Opportunity[] }) {
  return (
    <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-black/10 lg:grid-cols-3 xl:grid-cols-5">
      {items.map((o) => {
        const I = o.icon;
        const inner = (
          <span className={`flex h-full flex-col gap-2 p-4 ${o.soon ? "bg-[#f4f5ef] text-black/50" : o.hot ? "bg-[#c9f53b]/25" : "bg-white"} ${o.href && !o.soon ? "hover:bg-[#f9faf5]" : ""}`}>
            <span className="flex items-center justify-between gap-2">
              <I className="size-5" aria-hidden />
              {o.soon ? <span className="text-[11px] font-medium">Not on GSN yet</span>
                : o.count != null && <span className="font-[family-name:var(--font-display)] text-2xl font-bold leading-none tabular-nums text-black">{o.count}<span className="ml-1 font-sans text-[11px] font-medium text-black/50">{o.unit}</span></span>}
            </span>
            <span className={`font-semibold ${o.soon ? "" : "text-black"}`}>{o.title}</span>
            <span className="text-xs leading-snug text-black/60">{o.body}</span>
          </span>);
        return <li key={o.title}>{o.href && !o.soon ? <Link href={o.href} className="block h-full">{inner}</Link> : inner}</li>;
      })}
    </ul>
  );
}
