/**
 * Fonts bundled locally through @fontsource (imported by canvas-fonts.ts in the browser and registered with
 * node-canvas by the server renderer). Adapted from Lumio: the platform adds the sports display faces used on
 * match tickets, and records which package and weights back each family.
 */
export const FONTS = [
  { family: "Inter", category: "Sans serif", pkg: "inter", bold: true, italic: true },
  { family: "Poppins", category: "Sans serif", pkg: "poppins", bold: true, italic: true },
  { family: "Montserrat", category: "Sans serif", pkg: "montserrat", bold: true, italic: true },
  { family: "Space Grotesk", category: "Sans serif", pkg: "space-grotesk", bold: true, italic: false },
  { family: "Saira Condensed", category: "Sports", pkg: "saira-condensed", bold: true, italic: false },
  { family: "Oswald", category: "Sports", pkg: "oswald", bold: true, italic: false },
  { family: "Teko", category: "Sports", pkg: "teko", bold: true, italic: false },
  { family: "Bebas Neue", category: "Sports", pkg: "bebas-neue", bold: false, italic: false },
  { family: "Anton", category: "Sports", pkg: "anton", bold: false, italic: false },
  { family: "Archivo Black", category: "Sports", pkg: "archivo-black", bold: false, italic: false },
  { family: "Russo One", category: "Sports", pkg: "russo-one", bold: false, italic: false },
  { family: "Black Ops One", category: "Sports", pkg: "black-ops-one", bold: false, italic: false },
  { family: "Playfair Display", category: "Serif", pkg: "playfair-display", bold: true, italic: true },
  { family: "Roboto Slab", category: "Serif", pkg: "roboto-slab", bold: true, italic: false },
  { family: "Lobster", category: "Script", pkg: "lobster", bold: false, italic: false },
  { family: "Dancing Script", category: "Script", pkg: "dancing-script", bold: true, italic: false },
] as const;

export type FontFamily = (typeof FONTS)[number]["family"];

export const DEFAULT_FONT: FontFamily = "Inter";

export const FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 36, 42, 48, 56, 64, 72, 88, 96, 120, 144, 180, 220];

/** Waits for the given families to be usable by canvas text rendering. */
export async function loadFonts(families: Iterable<string>): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  const loads: Promise<unknown>[] = [];
  for (const family of new Set(families)) {
    for (const weight of ["400", "700"]) loads.push(document.fonts.load(`${weight} 32px "${family}"`).catch(() => undefined));
  }
  await Promise.all(loads);
}
