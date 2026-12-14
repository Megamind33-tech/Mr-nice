/** Small pixel helpers shared by the compositor and the cut-out engine. Pure. */

/** Box blur of a single channel (radius in pixels), edge-clamped, in two passes. */
export function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  r = Math.max(1, Math.round(r));
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h), k = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    let acc = 0; const row = y * w;
    for (let i = -r; i <= r; i++) acc += src[row + Math.min(w - 1, Math.max(0, i))];
    for (let xx = 0; xx < w; xx++) { tmp[row + xx] = acc / k; acc += src[row + Math.min(w - 1, xx + r + 1)] - src[row + Math.max(0, xx - r)]; }
  }
  for (let xx = 0; xx < w; xx++) {
    let acc = 0;
    for (let i = -r; i <= r; i++) acc += tmp[Math.min(h - 1, Math.max(0, i)) * w + xx];
    for (let y = 0; y < h; y++) { out[y * w + xx] = acc / k; acc += tmp[Math.min(h - 1, y + r + 1) * w + xx] - tmp[Math.max(0, y - r) * w + xx]; }
  }
  return out;
}
