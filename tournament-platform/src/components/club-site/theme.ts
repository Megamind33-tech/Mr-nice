import { darken, inkOn, luminance } from "@/lib/color";

export const SKINS = {
  stadium: { label: "Stadium", blurb: "Black ground, tall condensed type, full-bleed hero. Inspired by big African and European clubs." },
  broadcast: { label: "Broadcast", blurb: "Club-colour ground, white nav and a story mosaic with a results panel." },
  pitch: { label: "Pitch", blurb: "The platform look: black bar, white page, rounded cards and a highlighter accent in your colour." },
  clean: { label: "Editorial", blurb: "White, large wide type, big photography and a docked next-match bar." },
} as const;
export type SkinId = keyof typeof SKINS;
export const SKIN_IDS = Object.keys(SKINS) as SkinId[];
export const asSkin = (v: string): SkinId => (v in SKINS ? (v as SkinId) : "stadium");

/** CSS variables every club-site component reads, so pages restyle by skin and club colour with no per-skin branches. */
export function themeVars(skin: SkinId, accent: string): React.CSSProperties {
  const on = inkOn(accent);
  const base = { "--accent": accent, "--on-accent": on } as Record<string, string>;
  if (skin === "stadium") Object.assign(base, { "--ground": "#000", "--ink": "#fff", "--muted": "rgba(255,255,255,.68)", "--line": "rgba(255,255,255,.14)", "--card": "#111", "--card-ink": "#fff", "--hi": luminance(accent) < 0.08 ? "#fff" : accent });
  if (skin === "broadcast") {
    const ground = luminance(accent) < 0.2 ? accent : darken(accent, 0.55);
    Object.assign(base, { "--ground": ground, "--ink": "#fff", "--muted": "rgba(255,255,255,.75)", "--line": "rgba(255,255,255,.2)", "--card": "#fff", "--card-ink": "#0b0b0f", "--hi": luminance(ground) < 0.08 && luminance(accent) < 0.2 ? "#fff" : accent === ground ? "#fff" : accent });
  }
  if (skin === "clean") Object.assign(base, { "--ground": "#fff", "--ink": "#0b0b0f", "--muted": "rgba(11,11,15,.62)", "--line": "rgba(11,11,15,.12)", "--card": "#f3f3f5", "--card-ink": "#0b0b0f", "--hi": luminance(accent) > 0.6 ? "#0b0b0f" : accent });
  if (skin === "pitch") Object.assign(base, { "--ground": "#fff", "--ink": "#0b0b0b", "--muted": "rgba(11,11,11,.55)", "--line": "rgba(11,11,11,.1)", "--card": "#f4f5ef", "--card-ink": "#0b0b0b", "--hi": luminance(accent) > 0.6 ? "#0b0b0b" : accent });
  return base as React.CSSProperties;
}
