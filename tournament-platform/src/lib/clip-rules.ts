/** Rules for clips, shared by actions, pages and tests. Pure. */
export const CLIP_MIN_SEC = 5;
export const CLIP_MAX_SEC = 60;

/** "1:05", "65" or "0:01:05" to seconds; null when it is not a time. */
export function parseTime(v: string): number | null {
  const t = v.trim();
  if (!/^\d+(:\d{1,2}){0,2}$/.test(t)) return null;
  const parts = t.split(":").map(Number);
  if (parts.slice(1).some((p) => p > 59)) return null;
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}

export const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Returns a problem with a clip range, or null. `duration` is the video length when known. */
export function clipRangeProblem(start: number | null, end: number | null, duration: number | null): string | null {
  if (start === null || end === null) return "Enter the start and end as minutes:seconds, for example 12:30.";
  const len = end - start;
  if (len < CLIP_MIN_SEC) return `A clip must be at least ${CLIP_MIN_SEC} seconds long.`;
  if (len > CLIP_MAX_SEC) return `A clip can be at most ${CLIP_MAX_SEC} seconds long.`;
  if (duration && end > duration) return `The video is only ${formatTime(duration)} long.`;
  return null;
}

/**
 * Feed ranking: engagement per hour of age, with a lift for clips from players or clubs the viewer follows.
 * Kept in step with the SQL in src/lib/feed.ts.
 */
export function feedScore(c: { likes: number; completions: number; views: number; ageHours: number; followed: boolean }) {
  const engagement = c.likes * 3 + c.completions * 2 + c.views * 0.3 + 1 + (c.followed ? 20 : 0);
  return engagement / Math.pow(c.ageHours + 2, 1.5);
}
