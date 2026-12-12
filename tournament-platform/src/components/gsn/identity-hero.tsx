import Link from "next/link";
import type { ReactNode } from "react";
import { Crest } from "@/components/scoreboard";
import { sceneFor } from "@/lib/scenes";

/**
 * Who this workspace is: the club's (or organisation's) own cover photo when uploaded, otherwise its colour,
 * with crest, name and place. Without an upload, a stock scene sits behind the club colour as atmosphere.
 */
export function IdentityHero({ name, accent, logoKey, coverKey, lines, actions, children }: {
  name: string; accent: string; logoKey?: string | null; coverKey?: string | null; lines: ReactNode[]; actions?: ReactNode; children?: ReactNode;
}) {
  const photo = coverKey ? `/media/${coverKey}` : sceneFor(name);
  const ink = "#fff";
  return (
    <section className="relative isolate overflow-hidden rounded-lg" style={{ background: accent, color: ink }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-black/90 via-black/60 to-black/10" />
      {!coverKey && <div aria-hidden className="absolute inset-y-0 left-0 -z-10 w-2" style={{ background: accent }} />}
      <div className="flex flex-wrap items-end gap-4 px-5 pb-5 pt-10 sm:px-7 sm:pt-16">
        <span className="rounded-full p-1" style={{ background: "rgba(255,255,255,.9)" }}><Crest side={{ name, accent, logoKey }} size={72} /></span>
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
