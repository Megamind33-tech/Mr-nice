/**
 * Turns a design sheet into what the garment shows and what the printer prints. Browser only.
 * Everything outside a panel's outline is cut away, and the trimmed edges (neckline, armholes, cuffs)
 * get the trim colour, exactly as on the 3D preview.
 */
import { PANELS, panelShapes, SHEET, type Garment, type Neck, type PanelId } from "./garments";

export type StudioMeta = { garment: string; neck: Neck; trim: string };
export const TRIM_WIDTH = 26;

/** Cut and trim whatever is drawn on ctx. ctx's sheet area starts at (ox, oy) sheet units and has s pixels per unit. */
function cut(ctx: CanvasRenderingContext2D, g: Garment, neck: Neck, trim: string, s: number, ox = 0, oy = 0) {
  ctx.save(); ctx.setTransform(s, 0, 0, s, -ox * s, -oy * s);
  const shapes = panelShapes(g, neck);
  const mask = new Path2D(); for (const p of shapes) mask.addPath(new Path2D(p.outline));
  ctx.globalCompositeOperation = "destination-in"; ctx.fill(mask);
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = trim; ctx.lineWidth = TRIM_WIDTH; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.clip(mask); for (const p of shapes) ctx.stroke(new Path2D(p.trim));
  ctx.restore();
}

/** Draw the whole sheet (any size) into `out`, cut to the panels and trimmed: the 3D texture. */
export function cutSheet(src: CanvasImageSource, out: HTMLCanvasElement, g: Garment, neck: Neck, trim: string) {
  const ctx = out.getContext("2d")!;
  ctx.clearRect(0, 0, out.width, out.height); ctx.drawImage(src, 0, 0, out.width, out.height);
  cut(ctx, g, neck, trim, out.width / SHEET);
}

/** One panel for print: `src` is that panel's area rendered at `scale` pixels per sheet unit. */
export function panelCanvas(src: HTMLCanvasElement, scale: number, id: PanelId, g: Garment, neck: Neck, trim: string) {
  const r = PANELS[id], c = document.createElement("canvas");
  c.width = Math.round(r.w * scale); c.height = Math.round(r.h * scale);
  const ctx = c.getContext("2d")!; ctx.drawImage(src, 0, 0, c.width, c.height);
  cut(ctx, g, neck, trim, scale, r.x, r.y);
  return c;
}

/** PNG bytes with a pHYs chunk, so print software reads the intended resolution (dots per inch). */
export async function pngWithDpi(c: HTMLCanvasElement, dpi: number): Promise<Uint8Array> {
  const blob: Blob = await new Promise((res) => c.toBlob((b) => res(b!), "image/png"));
  const png = new Uint8Array(await blob.arrayBuffer());
  const ppm = Math.round(dpi / 0.0254), chunk = new Uint8Array(21), dv = new DataView(chunk.buffer);
  dv.setUint32(0, 9); chunk.set([0x70, 0x48, 0x59, 0x73], 4); dv.setUint32(8, ppm); dv.setUint32(12, ppm); chunk[16] = 1;
  let crc = 0xffffffff; for (const b of chunk.subarray(4, 17)) { crc ^= b; for (let k = 0; k < 8; k++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1; }
  dv.setUint32(17, (crc ^ 0xffffffff) >>> 0);
  const at = 33; // after the 8-byte signature and the IHDR chunk
  const out = new Uint8Array(png.length + 21); out.set(png.subarray(0, at)); out.set(chunk, at); out.set(png.subarray(at), at + 21);
  return out;
}
