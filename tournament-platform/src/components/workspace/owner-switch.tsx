import Link from "next/link";
import type { Sponsorable } from "@/lib/sponsorship-data";

/** When someone acts for more than one club or player, chips to choose which one. */
export function OwnerSwitch({ list, current, base }: { list: Sponsorable[]; current: Sponsorable; base: string }) {
  if (list.length < 2) return null;
  return (
    <nav aria-label="Acting for" className="mb-5 flex flex-wrap items-center gap-2 text-sm">
      <span className="text-black/55">Acting for</span>
      {list.map((o) => { const on = o.kind === current.kind && o.id === current.id; return (
        <Link key={`${o.kind}-${o.id}`} href={`${base}${base.includes("?") ? "&" : "?"}as=${o.kind}-${o.id}`} aria-current={on ? "true" : undefined}
          className={`rounded-full px-3 py-1 ring-1 ${on ? "bg-[#14160f] text-white ring-[#14160f]" : "ring-black/15 hover:ring-black/40"}`}>
          {o.name}<span className={on ? "text-white/60" : "text-black/45"}> · {o.kind === "competition" ? "competition" : o.kind}</span></Link>); })}
    </nav>
  );
}
