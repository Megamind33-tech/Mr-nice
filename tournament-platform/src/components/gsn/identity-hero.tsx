import Link from "next/link";
import type { ReactNode } from "react";
import { Crest } from "@/components/scoreboard";
import { inkFor } from "@/lib/form-guide";

/**
 * Who this workspace is: the club's (or organisation's) own cover photo when uploaded, otherwise its colour,
 * with crest, name and place. Never a stock image standing in for a real club.
 */
export function IdentityHero({ name, accent, logoKey, coverKey, lines, actions, children }: {
  name: string; accent: string; logoKey?: string | null; coverKey?: string | null; lines: ReactNode[]; actions?: ReactNode; children?: ReactNode;
}) {
  const ink = coverKey ? "#fff" : inkFor(accent);
  return (
    <section className="relative isolate overflow-hidden rounded-lg" style={{ background: accent, color: ink }}>
      {coverKey && <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/media/${coverKey}`} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/45 to-black/10" />
      </>}
      {!coverKey && <div aria-hidden className="absolute -right-16 -top-24 -z-10 size-80 rounded-full opacity-[0.12]" style={{ background: ink }} />}
      <div className="flex flex-wrap items-end gap-4 px-5 pb-5 pt-10 sm:px-7 sm:pt-16">
        <span className="rounded-full p-1" style={{ background: coverKey ? "rgba(255,255,255,.9)" : "rgba(255,255,255,.35)" }}><Crest side={{ name, accent, logoKey }} size={72} /></span>
        <div className="min-w-0 flex-1">
          <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold leading-none sm:text-5xl">{name}</h1>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm" style={{ opacity: 0.85 }}>{lines.filter(Boolean).map((l, i) => <span key={i}>{l}</span>)}</p>
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function HeroLink({ href, children, solid }: { href: string; children: ReactNode; solid?: boolean }) {
  return <Link href={href} className={`inline-flex h-10 items-center gap-2 rounded-md px-4 text-sm font-semibold ${solid ? "bg-[#c9f53b] text-black" : "bg-white/90 text-black hover:bg-white"}`}>{children}</Link>;
}
