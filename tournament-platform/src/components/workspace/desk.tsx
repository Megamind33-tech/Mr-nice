import Link from "next/link";
import type { ReactNode } from "react";

/**
 * The opening block of each control panel: one thing that matters most right now,
 * set large, with the actions next to it. Counters live in a quiet row underneath (StatRow).
 */
export function Desk({ heading, children, side, accent = "#14160f" }: { heading: ReactNode; children: ReactNode; side?: ReactNode; accent?: string }) {
  return (
    <section className="overflow-hidden rounded-lg bg-white ring-1 ring-black/10">
      <div aria-hidden className="h-1.5" style={{ background: accent }} />
      <div className={`grid gap-6 p-5 md:p-6 ${side ? "md:grid-cols-[minmax(0,1fr)_auto]" : ""}`}>
        <div className="min-w-0"><h2 className="text-sm font-medium text-black/60">{heading}</h2>{children}</div>
        {side && <div className="flex flex-col justify-between gap-5 md:min-w-[15rem] md:border-l md:border-black/10 md:pl-6">{side}</div>}
      </div>
    </section>
  );
}

export function StatRow({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 border-y border-black/10 py-3 text-sm">
      {items.map(([k, v]) => <div key={k} className="flex items-baseline gap-2"><dd className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums">{v}</dd><dt className="text-black/55">{k}</dt></div>)}
    </dl>
  );
}

/** Stages of a pipeline left to right, each a big number with a link; the stage needing action is marked. */
export function Pipeline({ stages }: { stages: { label: string; n: number; href?: string; hot?: boolean; note?: string }[] }) {
  return (
    <ol className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-md bg-black/10 sm:grid-flow-col sm:auto-cols-fr sm:grid-cols-none">
      {stages.map((s) => {
        const body = (
          <span className={`flex h-full flex-col gap-1 p-4 ${s.hot && s.n ? "bg-[#c9f53b]/25" : "bg-white"} ${s.href ? "hover:bg-black/[0.03]" : ""}`}>
            <span className="text-sm text-black/60">{s.label}</span>
            <span className="font-[family-name:var(--font-display)] text-5xl font-bold leading-none tabular-nums">{s.n}</span>
            {s.note && <span className="text-xs text-black/50">{s.note}</span>}
          </span>);
        return <li key={s.label}>{s.href ? <Link href={s.href} className="block h-full">{body}</Link> : body}</li>;
      })}
    </ol>
  );
}

/** A thin progress bar with its numbers, for "matches played" and similar. */
export function Progress({ done, total, label }: { done: number; total: number; label: string }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/[0.07]" role="img" aria-label={label}><div className="h-full rounded-full bg-[#14160f]" style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
      <span className="font-[family-name:var(--font-display)] text-lg font-bold tabular-nums">{done}<span className="text-black/40">/{total}</span></span>
    </div>
  );
}
