/** How closely a video is analysed. Fewer frames means a faster, cheaper run on an ordinary CPU. Pure: safe in the browser and in tests. */
export const SPEEDS = {
  draft: { stride: 10, label: "Quick look", note: "Every 10th frame. Fastest and cheapest; the ball and fast breaks are rougher." },
  standard: { stride: 5, label: "Standard", note: "Every 5th frame. The default for a full match." },
  detailed: { stride: 2, label: "Detailed", note: "Every 2nd frame. Slowest; best for key moments or when a GPU worker is available." },
} as const;
export type Speed = keyof typeof SPEEDS;
export const DEFAULT_SPEED: Speed = "standard";

export function normaliseSpeed(v: unknown): Speed {
  return typeof v === "string" && v in SPEEDS ? (v as Speed) : DEFAULT_SPEED;
}

/** Measured detector time on a 4-core CPU was 0.13 to 0.29 s per frame depending on model size, before tracking and team split.
 *  0.4 s is a deliberately cautious all-in figure for our current checkpoint. It is an estimate, not a promise. */
export const CPU_SECONDS_PER_FRAME = 0.4;

export function estimateSeconds(durationSec: number, speed: Speed, fps = 25, secPerFrame = CPU_SECONDS_PER_FRAME): number {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 0;
  return Math.round((durationSec * fps) / SPEEDS[speed].stride * secPerFrame);
}

export function formatEstimate(sec: number): string {
  if (sec <= 0) return "";
  const m = Math.max(1, Math.round(sec / 60));
  if (m < 90) return `about ${m} minutes`;
  const h = Math.round(sec / 360) / 10;
  return `about ${h} hours`;
}
