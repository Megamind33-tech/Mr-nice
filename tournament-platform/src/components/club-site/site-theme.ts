import { inkOn } from "@/lib/color";
import { fontCss, type SectionStyle, type Theme } from "@/lib/site/spec";
import { themeVars, type SkinId } from "./theme";

/** A builder theme's look, as the existing skin that matches it (cards and headers reuse the skin's colours). */
export const skinOf = (t: Theme): SkinId => (t.mode === "light" ? "clean" : t.mode === "accent" ? "broadcast" : "stadium");

/** The CSS variables for a whole site: the skin's colours, then the theme's own fonts, ground, corner radius and spacing. */
export function siteVars(t: Theme): React.CSSProperties {
  const v = themeVars(skinOf(t), t.accent) as Record<string, string>;
  if (t.ground) {
    const on = inkOn(t.ground), dark = on === "#ffffff";
    Object.assign(v, { "--ground": t.ground, "--ink": on, "--muted": dark ? "rgba(255,255,255,.68)" : "rgba(11,11,15,.62)", "--line": dark ? "rgba(255,255,255,.14)" : "rgba(11,11,15,.12)", "--card": dark ? "#16161c" : "#f3f3f5", "--card-ink": dark ? "#fff" : "#0b0b0f" });
  }
  Object.assign(v, {
    "--h-font": fontCss(t.heading), "--b-font": fontCss(t.body), "--h-case": t.headingCase === "upper" ? "uppercase" : "none",
    "--h-weight": t.headingCase === "upper" ? "800" : "700", "--r": t.radius === "sharp" ? "0px" : t.radius === "soft" ? "10px" : "22px",
    "--accent2": t.accent2 || `color-mix(in oklab, ${t.accent} 35%, #7c3aed)`, "--h-track": t.track === "tight" ? "-0.02em" : t.track === "wide" ? "0.05em" : "0",
    "--space": t.spacing === "tight" ? "0.7" : t.spacing === "airy" ? "1.4" : "1", fontFamily: "var(--b-font)",
  });
  return v as React.CSSProperties;
}

const PAD = { s: 2.5, m: 4, l: 6, xl: 8 } as const;
export const padOf = (p: SectionStyle["pad"]) => `calc(${PAD[p]}rem * var(--space, 1))`;

/** Background and the matching text colours for one section, so text stays readable on any background. */
/** The gradient or glowing mesh a section asks for, drawn in its own colours or the theme's. */
export function gradCss(s: SectionStyle): string {
  const a = s.g1 || "var(--accent)", b = s.g2 || "var(--accent2)", soft = (c: string, n: number) => `color-mix(in srgb, ${c} ${n}%, transparent)`;
  if (s.grad === "linear") return `linear-gradient(${s.gAngle}deg, ${a}, ${b})`;
  if (s.grad === "radial") return `radial-gradient(ellipse 90% 80% at 50% 0%, ${soft(a, 80)}, ${soft(b, 35)} 55%, transparent 80%)`;
  return `radial-gradient(at 12% 18%, ${soft(a, 60)} 0, transparent 45%), radial-gradient(at 88% 8%, ${soft(b, 55)} 0, transparent 45%), radial-gradient(at 75% 92%, ${soft(a, 45)} 0, transparent 50%), radial-gradient(at 8% 90%, ${soft(b, 50)} 0, transparent 45%)`;
}

const ON_PHOTO: React.CSSProperties = { color: "#fff", ["--ink" as string]: "#fff", ["--muted" as string]: "rgba(255,255,255,.75)", ["--line" as string]: "rgba(255,255,255,.18)", ["--card" as string]: "rgba(255,255,255,.1)", ["--card-ink" as string]: "#fff", ["--hi" as string]: "var(--accent)" };
export function sectionVars(s: SectionStyle): React.CSSProperties {
  if (s.bgImage) return ON_PHOTO;
  switch (s.bg) {
    case "alt": return { background: "color-mix(in srgb, var(--ground) 90%, var(--ink))" };
    case "accent": return { background: "var(--accent)", color: "var(--on-accent)", ["--ink" as string]: "var(--on-accent)", ["--muted" as string]: "color-mix(in srgb, var(--on-accent) 78%, transparent)", ["--line" as string]: "color-mix(in srgb, var(--on-accent) 28%, transparent)", ["--card" as string]: "var(--on-accent)", ["--card-ink" as string]: "var(--accent)", ["--hi" as string]: "var(--on-accent)" };
    case "dark": return { background: "#0b0b0f", color: "#fff", ["--ink" as string]: "#fff", ["--muted" as string]: "rgba(255,255,255,.68)", ["--line" as string]: "rgba(255,255,255,.14)", ["--card" as string]: "#17171d", ["--card-ink" as string]: "#fff", ["--hi" as string]: "var(--accent)" };
    case "light": return { background: "#fff", color: "#0b0b0f", ["--ink" as string]: "#0b0b0f", ["--muted" as string]: "rgba(11,11,15,.62)", ["--line" as string]: "rgba(11,11,15,.12)", ["--card" as string]: "#f3f3f5", ["--card-ink" as string]: "#0b0b0f", ["--hi" as string]: "var(--accent)" };
    case "custom": { const on = inkOn(s.color), dark = on === "#ffffff"; return { background: s.color, color: on, ["--ink" as string]: on, ["--muted" as string]: dark ? "rgba(255,255,255,.7)" : "rgba(11,11,15,.62)", ["--line" as string]: dark ? "rgba(255,255,255,.16)" : "rgba(11,11,15,.14)", ["--card" as string]: dark ? "rgba(255,255,255,.1)" : "rgba(0,0,0,.06)", ["--card-ink" as string]: on }; }
    default: return {};
  }
}
