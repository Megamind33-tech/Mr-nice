/**
 * The maths behind the viewer's lenses. Pure functions over the worker's output (analysis-worker/), so they are
 * tested here and the viewer only draws. Pitch coordinates are metres: x along the length, y across.
 */
export type TrackRow = [id: number, cls: number, x1: number, y1: number, x2: number, y2: number, conf: number];
export type PitchFrame = { p: [id: number, x: number, y: number, kmh: number][]; b: [number, number] | null; c: number | null; pr: number; sp: number | null };
export type TrackInfo = { role: "player" | "goalkeeper" | "referee"; team: number | null; frames: number };
export type PlayerStats = { distance_m: number; top_speed_kmh: number; sprints: number; seconds: number; avg: [number, number]; heat: number[][] };
export type AnalysisEvent = { t: number; kind: "recovery" | "press"; team: number; track: number; x: number; y: number; n?: number };
export type AnalysisDoc = {
  schema: number;
  video: { fps: number; width: number; height: number; frames: number; stride: number };
  tracks: Record<string, TrackInfo>;
  frames: { f: number; t: number; tracks: TrackRow[]; ball: [number, number, number] | null }[];
  pitch?: {
    length: number; width: number; grid: [number, number]; teams: Record<string, number>;
    frames: PitchFrame[]; stats: Record<string, PlayerStats>; events: AnalysisEvent[]; possession: [number, number]; keyframes: number;
    physical?: { players: Record<string, { bands_m: Record<string, number>; high_intensity_m: number; accelerations: number; decelerations: number; avg_power_wkg: number }>; teams: Record<string, { cx: (number | null)[]; cy: (number | null)[]; area: (number | null)[] }> };
  };
};

export const TEAM_COLOR = ["#38bdf8", "#fb923c"] as const;
export const NEUTRAL = "#e5e7eb";

type P = { id: number; x: number; y: number; team: number };

/** Which team owns each cell of the pitch: the team of the nearest player (the classic "space control" map). */
export function controlGrid(players: readonly P[], grid: readonly [number, number], length: number, width: number): Int8Array {
  const [gx, gy] = grid;
  const out = new Int8Array(gx * gy).fill(-1);
  if (players.length < 2 || new Set(players.map((p) => p.team)).size < 2) return out;
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) {
    const cx = ((i + 0.5) / gx) * length, cy = ((j + 0.5) / gy) * width;
    let best = Infinity, team = -1;
    for (const p of players) { const d = (p.x - cx) ** 2 + (p.y - cy) ** 2; if (d < best) { best = d; team = p.team; } }
    out[j * gx + i] = team;
  }
  return out;
}

/** Convex hull (Andrew's monotone chain): the outline of a team's shape. */
export function convexHull(pts: readonly [number, number][]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  const upper: [number, number][] = [];
  for (const q of [...p].reverse()) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/**
 * Which way a team attacks: +1 toward x = length, -1 toward 0. A side defends the goal its players mostly stay near,
 * so it attacks the other end. Uses average positions over the whole video.
 */
export function attackDirection(doc: AnalysisDoc, team: number): 1 | -1 {
  const st = doc.pitch?.stats ?? {};
  const xs: Record<number, number[]> = { 0: [], 1: [] };
  for (const [id, tm] of Object.entries(doc.pitch?.teams ?? {})) if (st[id] && doc.tracks[id]?.role === "player") xs[tm]?.push(st[id].avg[0]);
  const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : (doc.pitch?.length ?? 120) / 2);
  return mean(xs[team]) <= mean(xs[1 - team]) ? 1 : -1;
}

/** Shape numbers for one team in one frame: where its defensive line is, how long and wide it is. */
export function teamShape(players: readonly P[], team: number, dir: 1 | -1) {
  const mine = players.filter((p) => p.team === team);
  if (mine.length < 4) return null;
  // Outfield only: drop the deepest player (the goalkeeper) when measuring the line.
  const sorted = [...mine].sort((a, b) => dir * (a.x - b.x));
  const field = sorted.slice(1);
  const xs = field.map((p) => p.x), ys = field.map((p) => p.y);
  const line = field.slice(0, 4).reduce((s, p) => s + p.x, 0) / Math.min(4, field.length); // back four
  return { line, depth: Math.max(...xs) - Math.min(...xs), width: Math.max(...ys) - Math.min(...ys), hull: convexHull(field.map((p) => [p.x, p.y] as [number, number])) };
}

/** Opponents closing down the ball carrier: the pressing lens draws a line to each. */
export function pressers(players: readonly P[], carrier: number | null, radius = 6) {
  const c = players.find((p) => p.id === carrier);
  if (!c) return [];
  return players.filter((p) => p.team !== c.team && Math.hypot(p.x - c.x, p.y - c.y) <= radius).map((p) => ({ id: p.id, from: [p.x, p.y] as [number, number], to: [c.x, c.y] as [number, number], dist: Math.hypot(p.x - c.x, p.y - c.y) }));
}

/** A track's recent path ending at frame `idx`, looking back `seconds` (frames are `dt` seconds apart). */
export function trail(frames: readonly { p?: PitchFrame["p"] }[], id: number, idx: number, seconds: number, dt: number): [number, number][] {
  const n = Math.max(1, Math.round(seconds / dt));
  const out: [number, number][] = [];
  for (let i = Math.max(0, idx - n); i <= idx; i++) {
    const r = frames[i]?.p?.find((q) => q[0] === id);
    if (r) out.push([r[1], r[2]]);
  }
  return out;
}

/** Speed colour: cool for walking, hot for sprinting (km/h). */
export function speedColor(kmh: number): string {
  const t = Math.min(1, Math.max(0, kmh / 32));
  return `hsl(${Math.round(210 - 210 * t)} 90% ${55 - 8 * t}%)`;
}

/** Share of the pitch each team controls, as shown by the worker's per-frame figure for team 0. */
export const spaceShare = (sp: number | null): [number, number] | null => (sp === null ? null : [sp, 1 - sp]);
