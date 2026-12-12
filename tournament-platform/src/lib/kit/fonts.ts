/**
 * Open-source sports fonts (SIL Open Font License, bundled with the site through Fontsource), so the
 * studio, the 3D preview and the print files all use the same letters on every computer.
 */
import "@fontsource/anton/latin-400.css";
import "@fontsource/archivo-black/latin-400.css";
import "@fontsource/bebas-neue/latin-400.css";
import "@fontsource/black-ops-one/latin-400.css";
import "@fontsource/oswald/latin-700.css";
import "@fontsource/russo-one/latin-400.css";
import "@fontsource/saira-condensed/latin-800.css";
import "@fontsource/teko/latin-600.css";

export const KIT_FONTS: Record<string, string> = {
  "Anton": "400", "Archivo Black": "400", "Bebas Neue": "400", "Black Ops One": "400",
  "Oswald": "700", "Russo One": "400", "Saira Condensed": "800", "Teko": "600",
};
export const NAME_FONT = "Archivo Black", NUMBER_FONT = "Saira Condensed";

/** Wait until every kit font can draw, before any text is measured on the canvas. */
export async function loadKitFonts() {
  if (typeof document === "undefined" || !document.fonts) return;
  await Promise.all(Object.entries(KIT_FONTS).map(([f, w]) => document.fonts.load(`${w} 64px "${f}"`, "AZ09").catch(() => null)));
}
