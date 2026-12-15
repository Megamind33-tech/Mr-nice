import { z } from "zod";

/**
 * Match analysis: shared types and rules for the video-analysis feature (the worker lives in analysis-worker/).
 * Pure, so the pitch model and the calibration checks are tested without a database.
 */

/** Order the worker moves a job through. "tracked" is usable already (pixel overlays); "ready" adds metres. */
export const STATUS = ["queued", "tracking", "tracked", "project_queued", "projecting", "ready", "failed"] as const;
export type Status = (typeof STATUS)[number];

export const STATUS_LABEL: Record<Status, string> = {
  queued: "Waiting for the analysis worker",
  tracking: "Analysing the video",
  tracked: "Tracked. Mark the pitch to unlock speed, distance and space",
  project_queued: "Measuring in metres",
  projecting: "Measuring in metres",
  ready: "Ready",
  failed: "Failed",
};
export const isStatus = (s: string): s is Status => (STATUS as readonly string[]).includes(s);
/** Whether the viewer has tracking data to show. */
export const hasTracking = (s: string) => ["tracked", "project_queued", "projecting", "ready"].includes(s);

/**
 * The 32 pitch landmarks of roboflow/sports' SoccerPitchConfiguration (same numbering as the worker), in metres on a
 * nominal 120 x 70 m pitch. x runs along the length, y across the width.
 */
const L = 120, W = 70, PB_W = 41, PB_L = 20.15, GB_W = 18.32, GB_L = 5.5, CC = 9.15, PS = 11;
const mid = W / 2;
export const PITCH = { length: L, width: W } as const;
export const PITCH_POINTS: readonly { v: number; x: number; y: number; label: string }[] = [
  [0, 0, "Corner, top-left"], [0, mid - PB_W / 2, "Penalty box edge on the goal line, top"], [0, mid - GB_W / 2, "Six-yard box edge on the goal line, top"],
  [0, mid + GB_W / 2, "Six-yard box edge on the goal line, bottom"], [0, mid + PB_W / 2, "Penalty box edge on the goal line, bottom"], [0, W, "Corner, bottom-left"],
  [GB_L, mid - GB_W / 2, "Six-yard box corner, top"], [GB_L, mid + GB_W / 2, "Six-yard box corner, bottom"], [PS, mid, "Penalty spot, left"],
  [PB_L, mid - PB_W / 2, "Penalty box corner, top"], [PB_L, mid - GB_W / 2, "Penalty box meets D, top"], [PB_L, mid + GB_W / 2, "Penalty box meets D, bottom"], [PB_L, mid + PB_W / 2, "Penalty box corner, bottom"],
  [L / 2, 0, "Halfway line, top touchline"], [L / 2, mid - CC, "Centre circle, top"], [L / 2, mid + CC, "Centre circle, bottom"], [L / 2, W, "Halfway line, bottom touchline"],
  [L - PB_L, mid - PB_W / 2, "Penalty box corner, top (right end)"], [L - PB_L, mid - GB_W / 2, "Penalty box meets D, top (right end)"], [L - PB_L, mid + GB_W / 2, "Penalty box meets D, bottom (right end)"], [L - PB_L, mid + PB_W / 2, "Penalty box corner, bottom (right end)"],
  [L - PS, mid, "Penalty spot, right"], [L - GB_L, mid - GB_W / 2, "Six-yard box corner, top (right end)"], [L - GB_L, mid + GB_W / 2, "Six-yard box corner, bottom (right end)"],
  [L, 0, "Corner, top-right"], [L, mid - PB_W / 2, "Penalty box edge on the goal line, top (right end)"], [L, mid - GB_W / 2, "Six-yard box edge on the goal line, top (right end)"],
  [L, mid + GB_W / 2, "Six-yard box edge on the goal line, bottom (right end)"], [L, mid + PB_W / 2, "Penalty box edge on the goal line, bottom (right end)"], [L, W, "Corner, bottom-right"],
  [L / 2 - CC, mid, "Centre circle, left"], [L / 2 + CC, mid, "Centre circle, right"],
].map(([x, y, label], i) => ({ v: i + 1, x: x as number, y: y as number, label: label as string }));

/** Landmarks a coach can actually see and click on a broadcast-style frame: the most useful first. */
export const EASY_POINTS = [1, 6, 14, 17, 25, 30, 9, 22, 31, 32, 15, 16, 10, 13, 18, 21] as const;

export const calibrationSchema = z.object({
  keyframes: z.array(z.object({
    frame: z.number().int().min(0).max(10_000_000),
    points: z.array(z.object({ v: z.number().int().min(1).max(32), x: z.number().min(0).max(20000), y: z.number().min(0).max(20000) })).min(4).max(32),
  })).min(1).max(120),
});
export type Calibration = z.infer<typeof calibrationSchema>;

/** Validates a calibration: points must be distinct landmarks, and no three of the first four may lie in a line. */
export function checkCalibration(input: unknown): { ok: true; value: Calibration } | { ok: false; error: string } {
  const parsed = calibrationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Each keyframe needs at least 4 pitch points." };
  for (const kf of parsed.data.keyframes) {
    const ids = kf.points.map((p) => p.v);
    if (new Set(ids).size !== ids.length) return { ok: false, error: "A pitch point was marked twice." };
    if (isDegenerate(kf.points.map((p) => [PITCH_POINTS[p.v - 1].x, PITCH_POINTS[p.v - 1].y]))) return { ok: false, error: "Those points lie in a straight line on the pitch. Add a point off that line." };
  }
  const frames = parsed.data.keyframes.map((k) => k.frame);
  if (new Set(frames).size !== frames.length) return { ok: false, error: "Two keyframes share a frame." };
  return { ok: true, value: { keyframes: [...parsed.data.keyframes].sort((a, b) => a.frame - b.frame) } };
}

/** True when every pitch point is collinear (a homography cannot be solved from those). */
function isDegenerate(pts: number[][]): boolean {
  if (pts.length < 3) return true;
  const [a, b] = pts;
  for (let i = 2; i < pts.length; i++) {
    const c = pts[i];
    if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) > 1e-6) return false;
  }
  return true;
}

/** Moments a coach tags most often. Free text is allowed too. */
export const TAG_PRESETS = ["Goal chance", "Press won", "Turnover", "Set piece", "Good shape", "Gap in defence", "Fast break", "Mistake"] as const;

export const tagSchema = z.object({
  startSec: z.number().min(0).max(6 * 3600),
  endSec: z.number().min(0).max(6 * 3600),
  label: z.string().trim().min(1).max(60),
  note: z.string().trim().max(600).default(""),
  trackId: z.number().int().min(0).max(100000).nullable().default(null),
}).refine((t) => t.endSec >= t.startSec, "The clip must end after it starts.").refine((t) => t.endSec - t.startSec <= 300, "A clip can be up to 5 minutes.");

/** Frame-aligned lookup into the worker's `frames` array for a time in seconds (frames are sorted by time). */
export function frameAt(times: ArrayLike<number>, t: number): number {
  let lo = 0, hi = times.length - 1;
  if (hi < 0) return -1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (times[m] <= t) lo = m; else hi = m - 1;
  }
  return lo;
}

export const fmtClock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
