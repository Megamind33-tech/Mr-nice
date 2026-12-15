/** Building blocks for workspace pages: compact, dense and calm, unlike the public marketing pages. */
import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export function PageHead({ title, sub, actions, crumbs }: { title: string; sub?: React.ReactNode; actions?: React.ReactNode; crumbs?: [string, string?][] }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {crumbs && <nav aria-label="Breadcrumb" className="mb-1 flex flex-wrap gap-1.5 text-xs text-black/50">{crumbs.map(([label, href], i) => (
          <span key={i} className="flex gap-1.5">{href ? <Link href={href} className="hover:text-black hover:underline">{label}</Link> : <span>{label}</span>}{i < crumbs.length - 1 && <span aria-hidden>/</span>}</span>))}</nav>}
        <h1 className="text-2xl font-bold tracking-tight md:text-[28px]">{title}</h1>
        {sub && <p className="mt-1 text-sm text-black/60">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ id, title, action, children, className = "", pad = true }: { id?: string; title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string; pad?: boolean }) {
  return (
    <section id={id} className={`rounded-lg border border-black/10 bg-white ${className}`}>
      {title && <div className="flex items-center justify-between gap-3 border-b border-black/10 px-4 py-3"><h2 className="text-sm font-semibold">{title}</h2>{action}</div>}
      <div className={pad ? "p-4" : ""}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, hint, icon: Icon }: { label: string; value: React.ReactNode; hint?: React.ReactNode; icon?: LucideIcon }) {
  return (
    <div className="rounded-lg border border-black/10 bg-white p-4">
      <div className="flex items-center justify-between text-xs font-medium text-black/55">{label}{Icon && <Icon className="size-4 text-black/35" />}</div>
      <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-black/50">{hint}</p>}
    </div>
  );
}

export const btn = "inline-flex h-9 items-center justify-center gap-1.5 rounded-md px-3.5 text-sm font-semibold transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7aa300]";
export const btnPrimary = `${btn} bg-[#14160f] text-white hover:bg-black`;
export const btnLime = `${btn} bg-[#c9f53b] text-black hover:bg-[#b8e62a]`;
export const btnGhost = `${btn} border border-black/15 bg-white text-black/80 hover:border-black/40 hover:text-black`;

export function Empty({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-black/20 bg-white/60 px-6 py-10 text-center">
      <p className="font-semibold">{title}</p>{body && <p className="mx-auto mt-1 max-w-md text-sm text-black/60">{body}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

const PILL: Record<string, string> = {
  sent: "bg-amber-100 text-amber-900", accepted: "bg-emerald-100 text-emerald-900", completed: "bg-sky-100 text-sky-900",
  declined: "bg-black/5 text-black/60", withdrawn: "bg-black/5 text-black/60", cancelled: "bg-black/5 text-black/60",
};
const PILL_NAME: Record<string, string> = { sent: "Awaiting reply", accepted: "Live", completed: "Completed", declined: "Declined", withdrawn: "Withdrawn", cancelled: "Cancelled" };
export function OfferPill({ status }: { status: string }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${PILL[status] ?? "bg-black/5"}`}>{PILL_NAME[status] ?? status}</span>;
}

export function Tabs({ items }: { items: { href: string; label: string; on: boolean; count?: number }[] }) {
  return (
    <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-black/10" aria-label="Filter">{items.map((t) => (
      <Link key={t.href} href={t.href} aria-current={t.on ? "page" : undefined}
        className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm ${t.on ? "border-[#14160f] font-semibold text-black" : "border-transparent text-black/55 hover:text-black"}`}>
        {t.label}{t.count !== undefined && <span className="rounded-full bg-black/5 px-1.5 text-xs tabular-nums">{t.count}</span>}
      </Link>))}</nav>
  );
}

export function Avatar({ name, src, round }: { name: string; src?: string | null; round?: boolean }) {
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const shape = round ? "rounded-full" : "rounded-md";
  return src
    // eslint-disable-next-line @next/next/no-img-element -- small user-uploaded avatars served from /media
    ? <img src={src} alt="" className={`size-9 shrink-0 object-cover ${shape}`} />
    : <span aria-hidden className={`flex size-9 shrink-0 items-center justify-center bg-[#e8ebdf] text-xs font-bold text-black/60 ${shape}`}>{initials}</span>;
}

/** Shown while a workspace loads: the frame's outline, so the page does not flash empty. */
export function ShellSkeleton() {
  return (
    <div className="min-h-screen bg-[#f5f6f1]" aria-busy="true" aria-label="Loading">
      <div className="fixed inset-y-0 left-0 hidden w-64 bg-[#0e100c] lg:block">
        <div className="m-4 h-6 w-24 rounded bg-white/10" /><div className="mx-3 mt-4 h-12 rounded-md bg-white/[0.06]" />
        <div className="mx-3 mt-6 grid gap-3">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-5 rounded bg-white/[0.05]" style={{ width: `${55 + ((i * 37) % 35)}%` }} />)}</div>
      </div>
      <div className="lg:pl-64">
        <div className="h-14 border-b border-black/10 bg-white" />
        <div className="animate-pulse px-4 py-8 md:px-8">
          <div className="h-7 w-64 rounded bg-black/[0.07]" /><div className="mt-2 h-4 w-96 max-w-full rounded bg-black/[0.05]" />
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-24 rounded-lg border border-black/5 bg-white" />)}</div>
          <div className="mt-6 h-72 rounded-lg border border-black/5 bg-white" />
        </div>
      </div>
    </div>
  );
}

/** A small bar chart with a text alternative. Values are counts; labels sit under the bars. */
export function Bars({ data, label, height = 120 }: { data: { label: string; value: number; title?: string }[]; label: string; height?: number }) {
  const top = Math.max(1, ...data.map((d) => d.value));
  return (
    <div role="img" aria-label={`${label}: ${data.map((d) => `${d.title ?? d.label} ${d.value}`).join(", ")}`} className="flex w-full min-w-0 items-end gap-1.5" style={{ height: height + 36 }}>
      {data.map((d, i) => (
        <div key={i} className="flex min-w-0 flex-1 flex-col overflow-hidden items-center gap-1" title={`${d.title ?? d.label}: ${d.value}`}>
          <span className="text-[11px] tabular-nums text-black/55">{d.value || ""}</span>
          <div className="w-full max-w-10 rounded-t bg-[#14160f]" style={{ height: Math.max(d.value ? 3 : 1, (d.value / top) * height), opacity: d.value ? 1 : 0.12 }} />
          <span className="truncate text-[11px] text-black/50">{d.label}</span>
        </div>))}
    </div>
  );
}

/**
 * One measure over time as a line: 2px line, 8px markers with a hover title, a recessive baseline and the first,
 * best and latest values labelled. lowerIsBetter flips which value counts as best (sprint times).
 */
export function Trend({ points, label, unit = "", lowerIsBetter, height = 140 }: { points: { x: string; y: number }[]; label: string; unit?: string; lowerIsBetter?: boolean; height?: number }) {
  if (!points.length) return null;
  const W = 560, H = height, P = 28;
  const ys = points.map((p) => p.y), lo = Math.min(...ys), hi = Math.max(...ys), pad = (hi - lo || Math.abs(hi) * 0.1 || 1) * 0.15;
  const y0 = lo - pad, y1 = hi + pad;
  const sx = (i: number) => (points.length === 1 ? W / 2 : P + (i / (points.length - 1)) * (W - 2 * P));
  const sy = (v: number) => H - 20 - ((v - y0) / (y1 - y0)) * (H - 40);
  const best = ys.indexOf(lowerIsBetter ? lo : hi), last = ys.length - 1;
  const fmt = (v: number) => `${Number(v.toFixed(2))}${unit ? ` ${unit}` : ""}`;
  const labelled = new Set([0, best, last]);
  return (
    <figure className="min-w-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${label}: ${points.map((p) => `${p.x} ${fmt(p.y)}`).join(", ")}`}>
        <line x1={P} x2={W - P} y1={H - 20} y2={H - 20} stroke="currentColor" strokeOpacity={0.12} />
        {points.length > 1 && <polyline fill="none" stroke="#14160f" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" points={points.map((p, i) => `${sx(i)},${sy(p.y)}`).join(" ")} />}
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={sx(i)} cy={sy(p.y)} r={12} fill="transparent"><title>{`${p.x}: ${fmt(p.y)}`}</title></circle>
            <circle cx={sx(i)} cy={sy(p.y)} r={4} fill={i === best ? "#c9f53b" : "#14160f"} stroke="#fff" strokeWidth={2} pointerEvents="none" />
            {labelled.has(i) && <text x={sx(i)} y={sy(p.y) - 10} textAnchor="middle" fontSize={11} fill="currentColor" fillOpacity={0.7}>{fmt(p.y)}</text>}
            {(i === 0 || i === last) && <text x={sx(i)} y={H - 5} textAnchor={i === 0 && points.length > 1 ? "start" : i === last && points.length > 1 ? "end" : "middle"} fontSize={10} fill="currentColor" fillOpacity={0.5}>{p.x}</text>}
          </g>))}
      </svg>
    </figure>
  );
}
