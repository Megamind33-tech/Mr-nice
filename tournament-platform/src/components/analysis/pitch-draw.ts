import { PITCH } from "@/lib/analysis";

/** Draws the markings of a 120 x 70 m pitch into the rectangle (x, y, w, h). Shared by the radar and the calibration diagram. */
export function drawPitch(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, opts: { grass?: string; line?: string } = {}) {
  const sx = w / PITCH.length, sy = h / PITCH.width;
  const X = (m: number) => x + m * sx, Y = (m: number) => y + m * sy;
  ctx.save();
  if (opts.grass) { ctx.fillStyle = opts.grass; ctx.fillRect(x, y, w, h); }
  else {
    // Mown stripes, like the broadcast graphics: ten bands in two close greens.
    for (let i = 0; i < 10; i++) { ctx.fillStyle = i % 2 ? "#0e3a22" : "#114529"; ctx.fillRect(x + (w / 10) * i, y, w / 10 + 1, h); }
  }
  ctx.strokeStyle = opts.line ?? "rgba(255,255,255,.55)";
  ctx.lineWidth = Math.max(1, w / 400);
  ctx.strokeRect(X(0), Y(0), w, h);
  ctx.beginPath(); ctx.moveTo(X(60), Y(0)); ctx.lineTo(X(60), Y(70)); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(X(60), Y(35), 9.15 * sx, 9.15 * sy, 0, 0, Math.PI * 2); ctx.stroke();
  for (const [x0, dir] of [[0, 1], [120, -1]] as const) {
    ctx.strokeRect(dir > 0 ? X(0) : X(120 - 20.15), Y(35 - 20.5), 20.15 * sx, 41 * sy);
    ctx.strokeRect(dir > 0 ? X(0) : X(120 - 5.5), Y(35 - 9.16), 5.5 * sx, 18.32 * sy);
    ctx.beginPath(); ctx.arc(X(x0 + dir * 11), Y(35), Math.max(1.5, w / 300), 0, Math.PI * 2); ctx.fillStyle = ctx.strokeStyle; ctx.fill();
  }
  ctx.restore();
}
