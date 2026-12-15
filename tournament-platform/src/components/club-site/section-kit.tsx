/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SectionTitle, href } from "./blocks";
import { skinOf } from "./site-theme";
import type { SiteClub } from "./types";
import { resolveLink, type Theme } from "@/lib/site/spec";
import type { SiteData } from "./sections";

/** Shared pieces for every section renderer. */
export type Ctx = { club: SiteClub; theme: Theme; d: SiteData; edit: boolean };
export type P = Record<string, unknown>;
export const s = (v: unknown) => (typeof v === "string" ? v : "");
export const n = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
export const ed = (c: Ctx, key: string) => (c.edit ? { "data-prop": key } : {});
export const H: React.CSSProperties = { fontFamily: "var(--h-font)", textTransform: "var(--h-case)" as "none", fontWeight: "var(--h-weight)" as unknown as number, lineHeight: 1.04, letterSpacing: "var(--h-track, 0)" };
export const kind = (c: Ctx) => skinOf(c.theme);

export const Paras = ({ text, c, k = "body", className = "" }: { text: string; c: Ctx; k?: string; className?: string }) => (
  <div {...ed(c, k)} className={`space-y-4 ${className}`} style={{ color: "var(--muted)" }}>{text.split(/\n\s*\n/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}</div>);

export function Btn({ to, label, c, tone = "solid", edit }: { to: string; label: string; c: Ctx; tone?: "solid" | "outline" | "light"; edit?: string }) {
  if (!label) return null;
  const pill = c.theme.button === "pill", outline = c.theme.button === "outline" || tone === "outline";
  const style: React.CSSProperties = { borderRadius: pill ? 9999 : "var(--r)", fontFamily: "var(--h-font)", textTransform: "var(--h-case)" as "none", fontWeight: 700,
    ...(tone === "light" ? { background: "#fff", color: "#0b0b0f" } : outline ? { border: "2px solid currentColor", background: "transparent" } : { background: "var(--accent)", color: "var(--on-accent)" }) };
  const cls = "inline-flex items-center gap-2 px-7 py-3.5 text-lg transition hover:opacity-85";
  const url = to ? resolveLink(c.club.slug, to) : href(c.club);
  const inner = <><span {...(edit && c.edit ? { "data-prop": edit } : {})}>{label}</span><ArrowRight className="size-5" aria-hidden /></>;
  return /^https?:|^mailto:|^tel:/.test(url) ? <a href={url} target={url.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className={cls} style={style}>{inner}</a> : <Link href={url} className={cls} style={style}>{inner}</Link>;
}

export function Title({ p, c, more, center }: { p: P; c: Ctx; more?: string; center?: boolean }) {
  const t = s(p.title); if (!t && !c.edit) return null;
  return <SectionTitle skin={kind(c)} href={more ? resolveLink(c.club.slug, more) : undefined} center={center}><span {...ed(c, "title")}>{t || "Heading"}</span></SectionTitle>;
}
export const Empty = ({ children }: { children: React.ReactNode }) => <p className="border border-dashed p-8 text-center" style={{ borderColor: "var(--line)", color: "var(--muted)", borderRadius: "var(--r)" }}>{children}</p>;
export const Round = "[&>*]:overflow-hidden [&>*]:rounded-[var(--r)]";

