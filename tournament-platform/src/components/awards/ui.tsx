import Link from "next/link";
import { STAGES, STAGE_LABEL, type Stage } from "@/lib/awards";

/**
 * GSN Awards: a ceremony, not a dashboard. Night-green ground under a spotlight, gold foil on a high-contrast serif,
 * ivory text. The one loud element is the foil title; everything around it stays quiet.
 */
export const AW = { ground: "#06130e", panel: "#0b2119", raise: "#102c22", gold: "#d8b25a", goldDeep: "#8a6420", ivory: "#f6f0e1", mist: "#a9bdb2", line: "rgba(216,178,90,.28)", hair: "rgba(246,240,225,.12)" } as const;
export const serif = { fontFamily: "var(--font-serif), serif" } as const;
export const cond = { fontFamily: "var(--font-display), sans-serif", fontWeight: 600, letterSpacing: "0.02em" } as const;
export const head = { ...serif, fontWeight: 700, letterSpacing: "-0.01em", lineHeight: 1 } as const;
/** Gold foil on text. */
export const foil = { backgroundImage: "linear-gradient(100deg,#8a6420 0%,#f3d98b 30%,#c8963a 52%,#fbe9ae 68%,#9c7228 100%)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" } as const;

/** A laurel wreath, drawn: the emblem of the awards. */
export function Laurel({ className = "", title }: { className?: string; title?: string }) {
  const leaves = Array.from({ length: 7 }, (_, i) => i);
  return (
    <svg viewBox="0 0 120 120" className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <defs><linearGradient id="lg" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#f3d98b" /><stop offset=".5" stopColor="#c8963a" /><stop offset="1" stopColor="#8a6420" /></linearGradient></defs>
      {[1, -1].map((side) => (
        <g key={side} transform={side === -1 ? "translate(120 0) scale(-1 1)" : undefined} fill="url(#lg)">
          <path d="M60 108 C30 100 14 76 16 46" fill="none" stroke="url(#lg)" strokeWidth="2.4" strokeLinecap="round" />
          {leaves.map((i) => { const t = i / 6; const x = 60 - 44 * Math.sin(t * 1.45) ; const y = 106 - 62 * t; const a = -20 - t * 55;
            return <ellipse key={i} cx={x} cy={y} rx="8.5" ry="3.6" transform={`rotate(${a} ${x} ${y})`} />; })}
        </g>))}
    </svg>
  );
}

/** Where the edition stands: a timeline with the current step lit. */
export function StageRibbon({ stage }: { stage: Stage }) {
  const steps = STAGES.slice(1);
  const at = STAGES.indexOf(stage) - 1;
  const SHORT: Record<string, string> = { nominations: "Nominations", shortlisting: "Shortlist", voting: "Voting", counting: "Counting", results: "Winners" };
  return (
    <ol className="relative grid grid-cols-5" aria-label={`Stage: ${STAGE_LABEL[stage]}`}>
      <span className="absolute left-[10%] right-[10%] top-[7px] h-px" style={{ background: AW.hair }} aria-hidden />
      <span className="absolute left-[10%] top-[7px] h-px" style={{ width: `${Math.max(0, at) * 20}%`, background: AW.gold }} aria-hidden />
      {steps.map((s, i) => { const now = i === at, done = i < at; return (
        <li key={s} aria-current={now ? "step" : undefined} className="relative flex flex-col items-center gap-2 text-center">
          <span className="size-[15px] rounded-full" style={{ background: now || done ? AW.gold : AW.ground, border: `1px solid ${now || done ? AW.gold : AW.mist}`, boxShadow: now ? "0 0 0 5px rgba(216,178,90,.22)" : undefined }} />
          <span className="text-xs sm:text-sm" style={{ ...cond, color: now ? AW.ivory : done ? AW.gold : AW.mist }}>{SHORT[s]}</span>
        </li>); })}
    </ol>
  );
}

export function AwCta({ href, children, quiet }: { href: string; children: React.ReactNode; quiet?: boolean }) {
  return <Link href={href} className="aw-btn inline-flex min-h-12 items-center gap-2 rounded-full px-7 text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-4"
    style={quiet ? { border: `1px solid ${AW.line}`, color: AW.ivory, outlineColor: AW.gold } : { background: "linear-gradient(180deg,#f0d384,#c8963a)", color: "#1a1206", outlineColor: AW.gold }}>{children}</Link>;
}

/** A nominee's portrait: their GSN photo inside a gold ring, or their initials engraved in gold. */
export function Medallion({ name, src, size = 72 }: { name: string; src?: string | null; size?: number }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full" style={{ width: size, height: size, padding: 2, background: "linear-gradient(135deg,#f3d98b,#8a6420)" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" className="size-full rounded-full object-cover" />
        : <span className="flex size-full items-center justify-center rounded-full" style={{ background: AW.panel }}><span style={{ ...head, ...foil, fontSize: size * 0.38 }}>{initials}</span></span>}
    </span>
  );
}

/** Spotlight hero ground: a photo far back, a cone of light, the night green underneath. */
export function Spotlight({ children, image = "/img/crowd-10463656.jpg", tall }: { children: React.ReactNode; image?: string; tall?: boolean }) {
  return (
    <section className={`relative isolate overflow-hidden ${tall ? "min-h-[88vh]" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt="" className="absolute inset-0 -z-30 h-full w-full object-cover opacity-25 grayscale" />
      <div className="absolute inset-0 -z-20" style={{ background: `linear-gradient(180deg, rgba(6,19,14,.55) 0%, ${AW.ground} 92%)` }} />
      <div className="absolute inset-x-0 top-0 -z-10 mx-auto h-[70%] max-w-4xl" style={{ background: "radial-gradient(ellipse 50% 60% at 50% 0%, rgba(255,226,150,.22), rgba(255,226,150,0) 70%)" }} />
      {children}
    </section>
  );
}
