/**
 * Print files for a studio design, made in the browser from the saved design: the front and sleeves once,
 * and one back per shirt with that player's name and number. Returned as a zip.
 */
import { StaticCanvas, type FabricObject } from "fabric";
import { garmentById, PANELS, SHEET, type PanelId } from "./garments";
import { panelCanvas, pngWithDpi, type StudioMeta } from "./studio-render";
import { zipStore } from "./zip";
import { loadKitFonts } from "./fonts";

/** 2.5 sheet pixels per unit: a front panel is 2560 px wide, about 100 dpi across a 65 cm panel. */
export const PRINT_SCALE = 2.5;
export const PRINT_DPI = 100;
type Shirt = { name: string | null; number: number | null; size: string; quantity: number };

export async function printZip(json: object, meta: StudioMeta, shirts: Shirt[], base: string, onStep?: (done: number, total: number) => void) {
  const g = garmentById(meta.garment);
  await loadKitFonts();
  const el = document.createElement("canvas");
  const c = new StaticCanvas(el, { width: SHEET, height: SHEET, enableRetinaScaling: false });
  await c.loadFromJSON(json);
  const roles = (r: string) => c.getObjects().filter((o) => (o as FabricObject & { role?: string }).role === r) as (FabricObject & { text?: string; set: FabricObject["set"] })[];
  const area = (p: PanelId) => { const r = PANELS[p]; c.renderAll(); return c.toCanvasElement(PRINT_SCALE, { left: r.x, top: r.y, width: r.w, height: r.h }); };
  const files: { name: string; data: Uint8Array }[] = [];
  const panels = (Object.keys(PANELS) as PanelId[]).filter((p) => g.sleeves !== "none" || !p.startsWith("sleeve"));
  const total = panels.length - 1 + shirts.length; let done = 0;
  const showPlayer = (on: boolean) => { for (const o of [...roles("player-name"), ...roles("player-number")]) o.set({ visible: on }); };
  // Front and sleeves: no player text.
  showPlayer(false);
  for (const p of panels.filter((p) => p !== "back")) {
    files.push({ name: `${base}-${p}.png`, data: await pngWithDpi(panelCanvas(area(p), PRINT_SCALE, p, g, meta.neck, meta.trim), PRINT_DPI) });
    onStep?.(++done, total);
  }
  showPlayer(true);
  for (const [i, s] of shirts.entries()) {
    for (const o of roles("player-name")) o.set({ text: s.name ?? "", visible: Boolean(s.name) });
    for (const o of roles("player-number")) o.set({ text: s.number === null ? "" : String(s.number), visible: s.number !== null });
    const tag = `${String(i + 1).padStart(2, "0")}-${s.number ?? "x"}-${(s.name ?? "blank").replace(/[^A-Z0-9]+/gi, "_")}-${s.size}${s.quantity > 1 ? `-x${s.quantity}` : ""}`;
    files.push({ name: `${base}-back-${tag}.png`, data: await pngWithDpi(panelCanvas(area("back"), PRINT_SCALE, "back", g, meta.neck, meta.trim), PRINT_DPI) });
    onStep?.(++done, total);
  }
  c.dispose();
  return new Blob([zipStore(files)], { type: "application/zip" });
}
