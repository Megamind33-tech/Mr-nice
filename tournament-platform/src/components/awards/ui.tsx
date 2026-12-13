import Link from "next/link";
import { STAGES, STAGE_LABEL, type Stage } from "@/lib/awards";

/** GSN Awards look: night-pitch emerald, brass, ivory. Condensed headlines, serif names (engraved-plaque feel). */
export const AW = { ground: "#0b3a2c", deep: "#072a20", brass: "#d9ad4a", ivory: "#f4efe2", sage: "#9dbfae", line: "rgba(244,239,226,.16)" } as const;
export const head = { fontFamily: "var(--font-display), sans-serif", fontWeight: 800, letterSpacing: "-0.01em", lineHeight: 0.95 } as const;
export const serif = { fontFamily: "var(--font-serif), serif" } as const;

const PUBLIC: Stage[] = ["nominations", "shortlisting", "voting", "counting", "results"];
const SHORT: Record<Stage, string> = { draft: "Soon", nominations: "Nominate", shortlisting: "Shortlist", voting: "Vote", counting: "Count", results: "Winners" };

/** The one bold element: where the edition stands, as a ribbon of stages. */
export function StageRibbon({ stage }: { stage: Stage }) {
  const at = STAGES.indexOf(stage);
  return (
    <ol className="grid grid-cols-5 gap-1" aria-label={`Stage: ${STAGE_LABEL[stage]}`}>
      {PUBLIC.map((s) => { const i = STAGES.indexOf(s); const now = i === at, done = i < at; return (
        <li key={s} aria-current={now ? "step" : undefined} className="px-2 py-3 text-center text-sm font-semibold sm:text-base"
          style={{ background: now ? AW.brass : done ? "rgba(217,173,74,.22)" : "rgba(244,239,226,.06)", color: now ? AW.deep : done ? AW.ivory : AW.sage }}>
          {SHORT[s]}</li>); })}
    </ol>
  );
}

export function AwCta({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="inline-flex min-h-12 items-center px-6 text-lg font-bold focus-visible:outline-2 focus-visible:outline-offset-2" style={{ background: AW.brass, color: AW.deep, outlineColor: AW.ivory }}>{children}</Link>;
}

/** Forms on the awards site sit on an ivory card so the shared workspace form controls read well. */
export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`p-5 text-black ${className}`} style={{ background: AW.ivory }}>{children}</div>;
}
